import { afterEach, expect, it, vi } from "vitest";
import { startLiveTranscription, startRecordingPreview } from "./liveTranscription";

afterEach(() => vi.unstubAllGlobals());
it("buffers opening English audio while the server session starts", async () => {
  const env = setup();
  let resolveStart!: (value: any) => void;
  env.fetcher.mockImplementationOnce(() => new Promise(resolve => { resolveStart = resolve; }));
  const started = vi.fn();
  const pending = startLiveTranscription({} as MediaStream, "en", vi.fn(), vi.fn(), started);
  await vi.waitFor(() => expect(started).toHaveBeenCalledTimes(1));
  env.node().port.onmessage({ data: new Float32Array(4000).fill(0.1) });
  expect(env.fetcher).toHaveBeenCalledTimes(1);
  resolveStart({ ok: true, json: async () => ({ id: "test-session" }) });
  const capture = await pending;
  await vi.waitFor(() => expect(env.fetcher).toHaveBeenCalledTimes(3));
  const sent = env.fetcher.mock.calls[2][1]!;
  expect((sent.body as Blob).size).toBe(8044);
  expect(sent.headers).toMatchObject({ "X-Live-Sequence": "1" });
  capture.cancel();
});
function setup(failModule = false) {
  let node: any;
  const disconnect = vi.fn();
  vi.stubGlobal("AudioContext", class {
    sampleRate = 48000;
    destination = {};
    audioWorklet = { addModule: async () => { if (failModule) throw new Error("module failed"); } };
    resume = async () => {};
    close = async () => {};
    createMediaStreamSource = () => ({ connect() {}, disconnect });
  });
  vi.stubGlobal("AudioWorkletNode", class {
    port = { onmessage: null as any, postMessage: () => {} };
    connect() {} disconnect = disconnect;
    constructor() { node = this; }
  });
  const fetcher = vi.fn(async (_url: string, init?: RequestInit) => ({ ok: true, json: async () => ({ id: "test-session", text: "" }) }));
  vi.stubGlobal("fetch", fetcher);
  return { fetcher, disconnect, node: () => node };
}
it("batches queued English frames without losing samples or adding serial requests", async () => {
  const env = setup();
  const capture = await startLiveTranscription({} as MediaStream, "en", vi.fn(), vi.fn());
  let release!: (value: any) => void;
  env.fetcher.mockImplementationOnce(() => new Promise(resolve => { release = resolve; }));
  const frame = new Float32Array(4000).fill(0.25);
  env.node().port.onmessage({ data: frame });
  await vi.waitFor(() => expect(release).toBeTypeOf("function"));
  env.node().port.onmessage({ data: frame });
  env.node().port.onmessage({ data: frame });
  env.node().port.onmessage({ data: frame });
  const before = env.fetcher.mock.calls.length;
  release({ ok: true, json: async () => ({ text: "hello" }) });
  await vi.waitFor(() => expect(env.fetcher.mock.calls.length).toBe(before + 1));
  const body = env.fetcher.mock.calls.at(-1)![1]!.body as Blob;
  expect(body.size).toBe(44 + 3 * 4000 * 2);
  capture.cancel();
});
it("cleans up a Malay server session when initialization fails", async () => {
  const { fetcher } = setup(true);
  await expect(startLiveTranscription({} as MediaStream, "ms", vi.fn(), vi.fn())).rejects.toThrow("module failed");
  expect(fetcher).toHaveBeenCalledWith("/api/voice/live/test-session", expect.objectContaining({ method: "DELETE" }));
});
it("cancels Malay preview once and does not reuse its transcript", async () => {
  const { fetcher, disconnect } = setup();
  const capture = await startLiveTranscription({} as MediaStream, "ms", vi.fn(), vi.fn());
  capture.cancel(); capture.cancel();
  expect(fetcher.mock.calls.filter(([, init]) => init?.method === "DELETE")).toHaveLength(1);
  expect(disconnect).toHaveBeenCalled();
  expect(await capture.finish()).toBeUndefined();
});
it("falls back and releases the English decoder when a frame request fails", async () => {
  const env = setup();
  const unavailable = vi.fn();
  const capture = await startLiveTranscription({} as MediaStream, "en", vi.fn(), unavailable);
  env.fetcher.mockRejectedValueOnce(new Error("offline"));
  env.node().port.onmessage({ data: new Float32Array(4000) });
  await vi.waitFor(() => expect(unavailable).toHaveBeenCalledTimes(1));
  expect(await capture.finish()).toBeUndefined();
  expect(env.fetcher).toHaveBeenCalledWith("/api/voice/live/test-session", expect.objectContaining({ method: "DELETE" }));
});
it("releases a late initialization result after the recording stops", async () => {
  const env = setup();
  let resolveStart!: (value: any) => void;
  env.fetcher.mockImplementationOnce(() => new Promise(resolve => { resolveStart = resolve; }));
  let recording = true;
  const ready = vi.fn(), unavailable = vi.fn();
  const pending = startRecordingPreview({} as MediaStream, "ms", () => recording, vi.fn(), ready, unavailable);
  recording = false;
  resolveStart({ ok: true, json: async () => ({ id: "test-session" }) });
  await pending;
  expect(ready).not.toHaveBeenCalled();
  expect(unavailable).not.toHaveBeenCalled();
  expect(env.fetcher).toHaveBeenCalledWith("/api/voice/live/test-session", expect.objectContaining({ method: "DELETE" }));
});
