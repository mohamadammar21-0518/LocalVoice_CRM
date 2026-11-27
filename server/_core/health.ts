import { ENV } from "./env";
import { checkDatabase } from "../db";
import { llmPool } from "./llm";
import { ttsPool } from "./tts";
import { sttPool } from "../voiceRecording";

type Readiness = { checkedAt: number; ready: boolean; services: Record<string, boolean>; englishDictation: boolean };
let cached: Readiness | null = null;
let inFlight: Promise<Readiness> | null = null;
export async function checkReadiness(force = false) {
  if (!force && cached && Date.now() - cached.checkedAt < 5000) return cached;
  if (inFlight) return inFlight;
  inFlight = probeReadiness();
  try { return await inFlight; } finally { inFlight = null; }
}
async function probeReadiness() {
  const probe = async (url: string) => {
    const response = await fetch(url, { signal: AbortSignal.timeout(3000), headers: { "X-Service-Token": process.env.VOICE_SERVICE_TOKEN ?? "" } });
    if (!response.ok) throw new Error("Not ready");
    const body = await response.json();
    if (body.ok === false) throw new Error("Not ready");
    return true;
  };
  let englishDictation = false;
  const checks = await Promise.allSettled([
    checkDatabase(),
    fetch(`${ENV.ollamaBaseUrl.replace(/\/$/, "")}/api/tags`, { signal: AbortSignal.timeout(3000) }).then(async response => {
      if (!response.ok) throw new Error("Not ready");
      const value = await response.json() as { models: { name: string }[] };
      if (!value.models.some(model => model.name === ENV.ollamaModel || model.name === `${ENV.ollamaModel}:latest`)) throw new Error("Configured model is not installed");
      return true;
    }),
    ENV.whisperMode === "fastapi"
      ? (async () => {
          const response = await fetch(`${ENV.whisperServerUrl}/health`, { signal: AbortSignal.timeout(3000), headers: { "X-Service-Token": process.env.VOICE_SERVICE_TOKEN ?? "" } });
          if (!response.ok) throw new Error("Not ready");
          const body = await response.json() as { ok?: boolean; english_dictation?: boolean };
          if (body.ok === false) throw new Error("Not ready");
          // Surface Vosk availability additively; do not fold into `ready` so
          // Malay/fallback workflows still report ready when Vosk is absent.
          englishDictation = body.english_dictation === true;
          return true;
        })()
      : fetch(ENV.whisperBaseUrl, { signal: AbortSignal.timeout(3000) }).then(response => { if (response.status >= 500) throw new Error("Not ready"); return true; }),
    ENV.ttsMode === "server" ? probe(`${ENV.ttsServerUrl}/health`) : import("node:fs/promises").then(async fs => { await Promise.all([fs.access(ENV.piperPath), fs.access(ENV.piperVoice)]); return true; }),
  ]);
  const services = Object.fromEntries(["database", "llm", "stt", "tts"].map((name, index) => [name, checks[index].status === "fulfilled"]));
  cached = { checkedAt: Date.now(), ready: Object.values(services).every(Boolean), services, englishDictation };
  return cached;
}
export function poolStatus() { return { llm: llmPool.status, stt: sttPool.status, tts: ttsPool.status }; }
