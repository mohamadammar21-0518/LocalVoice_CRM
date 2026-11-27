import { afterEach, expect, it, vi } from "vitest";
vi.mock("./db", () => ({ getDb: vi.fn(async () => null), contacts: {}, searchContacts: vi.fn() }));
import { semanticSearchContacts, invalidateContactCache } from "./_core/embeddings";
import { getDb } from "./db";

afterEach(() => vi.unstubAllGlobals());

it("shares contact refreshes and does not restore invalidated contact data", async () => {
  const limit = vi.fn(async () => [{ id: 50, userId: 50, firstName: "Maya" }]);
  vi.mocked(getDb).mockResolvedValue({ select: () => ({ from: () => ({ where: () => ({ limit }) }) }) } as never);
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  let contactRequests = 0;
  vi.stubGlobal("fetch", vi.fn(async (_url: string, init: RequestInit) => {
    if (JSON.parse(String(init.body)).prompt === "Maya") { contactRequests++; await held; }
    return Response.json({ embedding: [1, 0] });
  }));
  const first = semanticSearchContacts(50, "director");
  const second = semanticSearchContacts(50, "manager");
  const results = Promise.allSettled([first, second]);
  await vi.waitFor(() => expect(contactRequests).toBe(1));
  invalidateContactCache(50);
  release();
  expect((await results).every(result => result.status === "rejected")).toBe(true);
  limit.mockResolvedValue([]);
  expect(await semanticSearchContacts(50, "director")).toEqual([]);
  expect(limit).toHaveBeenCalledTimes(2);
  invalidateContactCache(50);
  vi.mocked(getDb).mockResolvedValue(null);
});

it("sets a deadline on embedding requests so callers can fall back", async () => {
  const fetch = vi.fn(async (_url: string, init: RequestInit) => {
    expect(init.signal).toBeInstanceOf(AbortSignal);
    throw new Error("service unavailable");
  });
  vi.stubGlobal("fetch", fetch);
  await expect(semanticSearchContacts(1, "creative director")).rejects.toThrow("service unavailable");
});

it("resumes an incomplete refresh without returning partial results or re-embedding completed contacts", async () => {
  const rows = [{ id: 61, userId: 60, firstName: "Maya" }, { id: 62, userId: 60, firstName: "Jonas" }];
  vi.mocked(getDb).mockResolvedValue({ select: () => ({ from: () => ({ where: () => ({ limit: async () => rows }) }) }) } as never);
  let fail = true, mayaCalls = 0;
  vi.stubGlobal("fetch", vi.fn(async (_url: string, init: RequestInit) => {
    const prompt = JSON.parse(String(init.body)).prompt;
    if (prompt === "Maya") mayaCalls++;
    if (prompt === "Jonas" && fail) throw new Error("temporary failure");
    return Response.json({ embedding: [1, 0] });
  }));
  await expect(semanticSearchContacts(60, "director")).rejects.toThrow("temporary failure");
  fail = false;
  expect(await semanticSearchContacts(60, "director")).toHaveLength(2);
  expect(mayaCalls).toBe(1);
  invalidateContactCache(60);
  vi.mocked(getDb).mockResolvedValue(null);
});

it("rejects malformed vectors rather than returning invalid similarity scores", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ embedding: [1, "invalid"] })));
  await expect(semanticSearchContacts(2, "Maya")).rejects.toThrow("Invalid embedding response");
});
