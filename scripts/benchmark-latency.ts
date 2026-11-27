import "dotenv/config";
import { performance } from "node:perf_hooks";
import { promises as fs } from "node:fs";
import { checkDatabase, closeDb } from "../server/db";
import { checkReadiness } from "../server/_core/health";
import { answerGeneralCallQuestion } from "../server/voiceCallGeneral";
import { synthesize } from "../server/_core/tts";
import { transcribeAudio } from "../server/_core/voiceTranscription";
import { ENV } from "../server/_core/env";
import { execFileSync } from "node:child_process";

async function run() {
  const results: Record<string, unknown>[] = [];
  const sampleCount = Number(process.env.BENCHMARK_SAMPLES ?? 10);
  if (!Number.isInteger(sampleCount) || sampleCount < 3 || sampleCount > 100) throw new Error("BENCHMARK_SAMPLES must be an integer from 3 to 100");
  async function measure(stage: string, work: () => Promise<unknown>) {
    for (let sample = 0; sample < sampleCount; sample++) {
      const start = performance.now();
      try {
        const result = await work();
        if (result && typeof result === "object" && "error" in result) throw new Error("Service failed");
        results.push({ stage, sample, ok: true, ms: Math.round(performance.now() - start),
          ...(result && typeof result === "object" && "timingMs" in result ? { serviceTiming: result.timingMs } : {}) });
      } catch { results.push({ stage, sample, ok: false, ms: Math.round(performance.now() - start) }); }
    }
  }
  await measure("database-ping", checkDatabase);
  await measure("service-readiness", () => checkReadiness(true).then(r => { if (!r.ready) throw new Error("Not ready"); }));
  await measure("general-call-answer", () => answerGeneralCallQuestion("Why is the sky blue?", "en"));
  await measure("tts-short", () => synthesize("Your contacts are ready. What would you like to do next?"));
  if (process.env.BENCHMARK_AUDIO) {
    const audioBuffer = await fs.readFile(process.env.BENCHMARK_AUDIO);
    await measure("stt-fixture", () => transcribeAudio({ audioBuffer, mimeType: "audio/wav", language: "en" }));
  }
  const summaries = [...new Set(results.map(result => String(result.stage)))].map(stage => {
    const rows = results.filter(result => result.stage === stage);
    const values = rows.filter(result => result.ok).map(result => Number(result.ms)).sort((a, b) => a - b);
    const percentile = (p: number) => values.length ? values[Math.max(0, Math.ceil(values.length * p) - 1)] : null;
    const later = rows.slice(1).filter(result => result.ok).map(result => Number(result.ms)).sort((a, b) => a - b);
    return { stage, samples: rows.length, failures: rows.filter(result => !result.ok).length,
      firstRequestMs: rows[0]?.ok ? rows[0].ms : null, laterRequestMedianMs: later.length ? later[Math.ceil(later.length / 2) - 1] : null,
      p50Ms: percentile(0.5), p95Ms: percentile(0.95) };
  });
  console.log(JSON.stringify({ recordedAt: new Date().toISOString(), commit: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
    sourceDirty: !!execFileSync('git', ['status', '--porcelain'], { encoding: 'utf8' }).trim(), model: ENV.ollamaModel, sampleCount,
    scope: "Sequential component probes; synthetic text, no CRM writes. First request is not guaranteed cold. Percentiles cover successful requests only; inspect failure counts. Small samples are exploratory, not capacity or microphone end-to-end measurements.",
    skipped: process.env.BENCHMARK_AUDIO ? [] : ['stt-fixture: BENCHMARK_AUDIO not supplied'], summaries, results }, null, 2));
  if (results.some(r => !r.ok)) process.exitCode = 1;
}
void run().finally(closeDb);
