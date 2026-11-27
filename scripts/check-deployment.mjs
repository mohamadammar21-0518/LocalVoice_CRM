import assert from 'node:assert/strict';

const { APP_ORIGIN, LOCAL_ADMIN_USERNAME, LOCAL_ADMIN_PASSWORD } = process.env;
const origin = new URL(APP_ORIGIN);
assert.equal(origin.protocol, 'https:', 'The deployment check requires HTTPS');
assert.equal(origin.href, origin.origin + '/', 'Set APP_ORIGIN to the site origin only');
assert.ok(LOCAL_ADMIN_USERNAME && LOCAL_ADMIN_PASSWORD, 'Provide the deployment login');

// Refuse redirects, including for login, so credentials stay on the selected origin.
const request = (path, options = {}) => fetch(new URL(path, origin), {
  ...options, redirect: 'error', signal: AbortSignal.timeout(15_000),
});
const home = await request('/');
assert.equal(home.status, 200, 'Homepage unavailable');
assert.match(home.headers.get('content-security-policy') ?? '', /default-src 'self'/);
assert.equal((await request('/api/health/ready')).status, 200, 'A required service is unavailable');
assert.equal((await request('/api/health/details')).status, 401, 'Detailed health must require login');
const login = await request('/api/auth/login', {
  method: 'POST', headers: { Origin: origin.origin, 'Content-Type': 'application/json' },
  body: JSON.stringify({ username: LOCAL_ADMIN_USERNAME, password: LOCAL_ADMIN_PASSWORD }),
});
assert.equal(login.status, 200, 'Deployment login failed');
const cookie = login.headers.get('set-cookie') ?? '';
for (const flag of ['Secure', 'HttpOnly', 'SameSite=Lax']) {
  assert.ok(cookie.split(';').some(part => part.trim().toLowerCase() === flag.toLowerCase()), `Missing session protection: ${flag}`);
}
const headers = { Cookie: cookie.split(';')[0] };
const details = await request('/api/health/details', { headers });
assert.equal(details.status, 200, 'Authenticated health unavailable');
const health = await details.json();
for (const service of ['database', 'llm', 'stt', 'tts']) {
  assert.equal(health.services?.[service], true, `${service} is unavailable`);
}
assert.equal(health.englishDictation, true, 'Install the English live dictation model');
const workspaces = await request('/api/trpc/studio.list', { headers });
assert.equal(workspaces.status, 200, 'Cannot read workspaces');
assert.ok(Array.isArray((await workspaces.json()).result?.data?.json), 'Invalid workspace response');
console.log('Passed HTTPS, readiness, protected login cookie, private health, English dictation availability and authenticated workspace read.');
