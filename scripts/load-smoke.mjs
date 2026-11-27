import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
assert.equal(process.env.E2E_DISPOSABLE, "true", "Use only a disposable test deployment");
const origin = process.env.E2E_BASE_URL;
assert.ok(origin && ["127.0.0.1", "localhost"].includes(new URL(origin).hostname));
const login = await fetch(`${origin}/api/auth/login`, { method: "POST", headers: { Origin: origin, "Content-Type": "application/json" }, body: JSON.stringify({ username: process.env.LOCAL_ADMIN_USERNAME, password: process.env.LOCAL_ADMIN_PASSWORD }), signal: AbortSignal.timeout(10_000) });
assert.equal(login.status, 200);
const cookie = login.headers.get("set-cookie")?.split(";")[0];
assert.ok(cookie);
const samples = [], errors = [];
const started = performance.now();
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let i = 0; i < 15; i++) {
    const start = performance.now();
    try {
      const response = await fetch(`${origin}/api/trpc/contacts.list`, { headers: { Cookie: cookie }, signal: AbortSignal.timeout(10_000) });
      assert.equal(response.status, 200);
      const data = await response.json();
      assert.ok(data.result?.data);
      samples.push(performance.now() - start);
    } catch (error) { errors.push(error.name); }
    await delay(2000);
  }
}));
samples.sort((a,b) => a-b);
const percentile = fraction => samples.length ? Math.round(samples[Math.ceil(samples.length*fraction)-1]) : null;
console.log(JSON.stringify({ scope: "authenticated read smoke; not voice/model capacity", concurrency: 4, requests: 60, errors: errors.length, elapsedMs: Math.round(performance.now()-started), p50Ms: percentile(.5), p95Ms: percentile(.95) }));
assert.equal(errors.length, 0, "All scheduled authenticated reads must succeed");
