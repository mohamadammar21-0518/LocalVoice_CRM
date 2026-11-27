import { defineConfig } from "@playwright/test";

const baseURL = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3000";
if (!["127.0.0.1", "localhost"].includes(new URL(baseURL).hostname) || process.env.E2E_DISPOSABLE !== "true") {
  throw new Error("Browser acceptance requires E2E_DISPOSABLE=true and a loopback app backed by a disposable database");
}
export default defineConfig({
  testDir: "./e2e", workers: 1, retries: 0, timeout: 60_000,
  use: { baseURL, browserName: "chromium", actionTimeout: 15000, navigationTimeout: 30000, trace: "retain-on-failure", screenshot: "only-on-failure",
    ...(process.env.E2E_AUDIO_FILE ? { permissions: ["microphone"], launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", `--use-file-for-fake-audio-capture=${process.env.E2E_AUDIO_FILE}`] } } : {}),
  },
  reporter: [["list"], ["html", { open: "never" }]],
});
