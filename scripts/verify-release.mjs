/** Local source checks only. Does not start containers, modify CRM data or deploy. */
import { spawn, execFileSync } from 'node:child_process';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { checkBuildCapacity } from './check-build-capacity.mjs';

const root = resolve(import.meta.dirname, '..');
process.chdir(root);
const capacity = await checkBuildCapacity(root);
if (!capacity.passed) {
  console.error(JSON.stringify({ scope: 'Build capacity preflight', ...capacity }, null, 2));
  process.exit(1);
}
async function sourceFingerprint() {
  const files = [...new Set(execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' }).split('\0').filter(Boolean))].sort();
  const hash = createHash('sha256');
  for (const file of files) {
    hash.update(file + '\0');
    try { hash.update(await readFile(file)); } catch (error) { if (error.code !== 'ENOENT') throw error; hash.update('<deleted>'); }
  }
  return hash.digest('hex');
}
const startedAt = new Date().toISOString();
const sourceBefore = await sourceFingerprint();
const report = { startedAt, commit: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(), sourceFingerprint: sourceBefore,
  scope: 'Local source verification only; not deployment approval', checks: [],
  pending: ['Clean-runner frozen installation/CI', 'Database-backed browser test including E2E_MODEL=true', 'Fresh release images and refreshed scans', 'Physical microphone acceptance', 'Target-host TLS, secrets, backup/restore and monitoring acceptance'] };
const python = process.env.PYTHON ?? (process.platform === 'win32' ? 'python' : 'python3');
const steps = [
  ['Production configuration tests', process.execPath, ['--test', 'scripts/production-config.test.mjs']],
  ['TypeScript', process.execPath, ['node_modules/typescript/bin/tsc', '--noEmit']],
  ['Server tests', process.execPath, ['node_modules/vitest/vitest.mjs', 'run', '--maxWorkers=1', '--minWorkers=1']],
  ['Client tests', process.execPath, ['node_modules/vitest/vitest.mjs', 'run', '--config', 'vitest.client.config.ts', '--maxWorkers=1', '--minWorkers=1']],
  ['Dataset tests', python, ['-m', 'unittest', 'discover', '-s', 'training', '-p', 'test_*.py']],
  ['Speech evaluation tests', python, ['-m', 'unittest', 'discover', '-s', 'scripts', '-p', 'test_*.py']],
  ['Client production build', process.execPath, ['node_modules/vite/bin/vite.js', 'build'], { NODE_ENV: 'production' }],
  ['Server production build', process.execPath, ['--input-type=module', '-e', "import {build} from 'esbuild'; await build({entryPoints:['server/_core/index.ts'],platform:'node',packages:'external',external:['./vite'],bundle:true,format:'esm',outdir:'dist'});"], { NODE_ENV: 'production' }],
];
for (const [name, command, args, env] of steps) {
  console.log(`\nRunning: ${name}`);
  const start = Date.now();
  const result = await new Promise(resolve => {
    const child = spawn(command, args, { cwd: root, env: { ...process.env, ...env }, stdio: 'inherit', windowsHide: true });
    child.on('error', error => resolve({ exitCode: null, error: error.code ?? 'SPAWN_FAILED' }));
    child.on('exit', (exitCode, signal) => resolve({ exitCode, ...(signal ? { signal } : {}) }));
  });
  report.checks.push({ name, ...result, passed: result.exitCode === 0, durationMs: Date.now() - start });
}
report.sourceUnchanged = sourceBefore === await sourceFingerprint();
report.passed = report.sourceUnchanged && report.checks.every(c => c.passed);
report.finishedAt = new Date().toISOString();
await mkdir('training/reports', { recursive: true });
await writeFile('training/reports/release-source-check.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
process.exitCode = report.passed ? 0 : 1;
