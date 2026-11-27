import { afterEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const workletPath = resolve(import.meta.dirname, "../../public/live-pcm-worklet.js");

// Regression test for the PCM worklet resampler sub-sample carryover loss.
// Feeding 48 kHz audio in 128-sample render quanta and resampling to 16 kHz must
// emit exactly 16000 samples per second; the buggy slice/consume math over-produced
// (~16125/s) by discarding the carryover tail and zeroing the sub-sample offset.
describe("live-pcm worklet resampler", () => {
  const saved: Record<string, { existed: boolean; value: unknown }> = {};
  const g = globalThis as Record<string, unknown>;

  afterEach(() => {
    for (const [key, entry] of Object.entries(saved)) {
      if (entry.existed) g[key] = entry.value;
      else delete g[key];
    }
  });

  it.each([48000, 44100])("resamples %i Hz without drift and flushes a partial frame once", (rate) => {
    saved.AudioWorkletProcessor = { existed: "AudioWorkletProcessor" in g, value: g.AudioWorkletProcessor };
    saved.sampleRate = { existed: "sampleRate" in g, value: g.sampleRate };
    saved.registerProcessor = { existed: "registerProcessor" in g, value: g.registerProcessor };
    // Stub the AudioWorkletGlobalScope globals the worklet relies on.
    g.AudioWorkletProcessor = class {
      constructor() { this.port = { onmessage: null, postMessage: () => {} }; }
      port: { onmessage: ((event: { data: unknown }) => void) | null; postMessage: (data: unknown) => void };
    };
    g.sampleRate = rate;
    let captured: (new (options: { processorOptions: { targetSampleRate: number; frameMs: number } }) => unknown) | undefined;
    g.registerProcessor = (_name: string, cls: typeof captured) => { captured = cls; };

    const code = readFileSync(workletPath, "utf8");
    new Function(code)();
    if (!captured) throw new Error("registerProcessor did not capture the LivePcm class");
    const proc = new captured({ processorOptions: { targetSampleRate: 16000, frameMs: 250 } }) as {
      port: { onmessage: ((event: { data: unknown }) => void) | null; postMessage: (data: unknown) => void };
      process: (inputs: { 0?: Float32Array }[]) => boolean;
    };
    const out: Array<{ audio?: Float32Array }> = [];
    proc.port.postMessage = (data: unknown) => { out.push(data as { audio?: Float32Array }); };
    // One second of 48 kHz audio, fed as 128-sample render quanta (the Web Audio quantum size).
    const inputLength = rate + 997;
    for (let i = 0; i < inputLength; i += 128) {
      const chunk = new Float32Array(Math.min(128, inputLength - i));
      for (let j = 0; j < chunk.length; j++) chunk[j] = Math.sin((i + j) * 2 * Math.PI * 440 / rate);
      proc.process([{ 0: chunk }]);
    }
    proc.port.onmessage?.({ data: "flush" });

    const total = out.reduce((sum, message) => sum + (message.audio ? message.audio.length : 0), 0);
    expect(Math.abs(total - inputLength * 16000 / rate)).toBeLessThanOrEqual(1);
    const before = total;
    proc.port.onmessage?.({ data: "flush" });
    expect(out.reduce((sum, message) => sum + (message.audio?.length ?? 0), 0)).toBe(before);
    expect(proc.process([{ 0: new Float32Array(128) }])).toBe(false);
  });
});
