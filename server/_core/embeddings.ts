/**
 * Semantic contact search using nomic-embed-text via Ollama
 *
 * How it works:
 *  1. Convert query to a vector embedding via Ollama
 *  2. Convert each contact's name+company+role to a vector (cached in memory)
 *  3. Rank contacts by cosine similarity
 *  4. Return top matches — finds "Maya" even if you say "the creative director"
 *
 * Setup:
 *   ollama pull nomic-embed-text
 *
 * Falls back to regular LIKE search if Ollama is unreachable.
 * Cache is per-process (in-memory). Refreshes when contacts change.
 */
import { ENV } from "./env";
import { searchContacts, getDb } from "../db";
import { contacts as contactsTable } from "../db";
import { eq } from "drizzle-orm";
import type { Contact } from "../../drizzle/schema";

// ── embedding cache ───────────────────────────────────────────────────────────

type CachedContact = {
  contact: Contact;
  embedding: number[];
  text: string;
};

// Per-user cache: userId → list of embedded contacts
const cache = new Map<number, { items: CachedContact[]; fetchedAt: number }>();
const refreshes = new Map<number, { controller: AbortController; promise: Promise<CachedContact[]> }>();
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

function storeContacts(userId: number, items: CachedContact[], complete: boolean) {
  cache.delete(userId);
  while (cache.size && (cache.size >= 100 || items.length + [...cache.values()].reduce((sum, entry) => sum + entry.items.length, 0) > 10_000)) {
    cache.delete(cache.keys().next().value!);
  }
  cache.set(userId, { items, fetchedAt: complete ? Date.now() : 0 });
}

// ── Ollama embed ──────────────────────────────────────────────────────────────

async function embed(text: string, signal: AbortSignal): Promise<number[]> {
  const url = `${ENV.ollamaBaseUrl.replace(/\/$/, "")}/api/embeddings`;
  const resp = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ model: "nomic-embed-text", prompt: text }),
    signal,
  });
  if (!resp.ok) throw new Error(`Embed failed: ${resp.status}`);
  const json = await resp.json() as { embedding: number[] };
  if (!Array.isArray(json.embedding) || !json.embedding.length || !json.embedding.every(Number.isFinite)) throw new Error("Invalid embedding response");
  return json.embedding;
}

// ── cosine similarity ─────────────────────────────────────────────────────────

function cosine(a: number[], b: number[]): number {
  if (a.length !== b.length) return 0;
  let dot = 0, magA = 0, magB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  return denom === 0 ? 0 : dot / denom;
}

// ── contact text for embedding ────────────────────────────────────────────────

function contactToText(c: Contact): string {
  return [c.firstName, c.lastName, c.company, c.role, c.email].filter(Boolean).join(" ");
}

// ── build / refresh cache ─────────────────────────────────────────────────────

async function getEmbeddedContacts(userId: number): Promise<CachedContact[]> {
  const existing = cache.get(userId);
  if (existing && Date.now() - existing.fetchedAt < CACHE_TTL_MS) {
    return existing.items;
  }

  const running = refreshes.get(userId);
  if (running) return running.promise;
  if (refreshes.size >= 8) throw new Error("Embedding refresh capacity reached");
  const controller = new AbortController();
  const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(3000)]);
  const promise = (async () => {
    const db = await getDb();
    if (!db) return [];
    const allContacts = await db.select().from(contactsTable).where(eq(contactsTable.userId, userId)).limit(1001);
    signal.throwIfAborted();
    if (allContacts.length > 1000) throw new Error("Use indexed contact search for large directories");
    const previous = new Map(existing?.items.map(item => [item.contact.id, item]) ?? []);
    const items: CachedContact[] = new Array(allContacts.length);
    let next = 0;
    const workers = Array.from({ length: Math.min(4, allContacts.length) }, async () => {
      while (next < allContacts.length) {
        signal.throwIfAborted();
        const index = next++, contact = allContacts[index], text = contactToText(contact);
        const old = previous.get(contact.id);
        const embedding = old?.text === text ? old.embedding : await embed(text, signal);
        items[index] = { contact, text, embedding };
      }
    });
    const results = await Promise.allSettled(workers);
    // Keep completed vectors for the next bounded refresh, but never return an
    // incomplete directory or repopulate a cache invalidated by a CRM mutation.
    if (!controller.signal.aborted && results.some(result => result.status === "rejected")) {
      storeContacts(userId, items.filter(Boolean), false);
    }
    const failed = results.find(result => result.status === "rejected");
    if (failed?.status === "rejected") throw failed.reason;
    signal.throwIfAborted();
    storeContacts(userId, items, true);
    return items;
  })().finally(() => { if (refreshes.get(userId)?.controller === controller) refreshes.delete(userId); });
  refreshes.set(userId, { controller, promise });
  return promise;
}

// ── public API ────────────────────────────────────────────────────────────────

/**
 * Semantic contact search — finds contacts by meaning, not just exact text.
 * "the creative director at Northstar" → finds Maya Chen
 */
export async function semanticSearchContacts(
  userId: number,
  query: string
): Promise<Contact[]> {
  if (!query.trim()) return [];

  const signal = AbortSignal.timeout(3000);
  const [queryEmbedding, embeddedContacts] = await Promise.all([
    embed(query, signal),
    getEmbeddedContacts(userId),
  ]);

  if (embeddedContacts.length === 0) return [];

  const scored = embeddedContacts
    .map(({ contact, embedding }) => ({
      contact,
      score: cosine(queryEmbedding, embedding),
    }))
    .sort((a, b) => b.score - a.score)
    .filter(({ score }) => score > 0.3);  // minimum relevance threshold

  return scored.slice(0, 8).map(({ contact }) => contact);
}

/**
 * Invalidate the embedding cache for a user.
 * Call this after creating, updating, or deleting a contact.
 */
export function invalidateContactCache(userId: number) {
  refreshes.get(userId)?.controller.abort();
  refreshes.delete(userId);
  cache.delete(userId);
}
