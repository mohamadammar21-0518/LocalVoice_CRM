import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { spawn } from 'node:child_process';
import dotenv from 'dotenv';
const root = resolve(import.meta.dirname, '..');
const folder = resolve(root, 'training/reports/voice-acceptance');
const env = dotenv.parse(await readFile(resolve(folder, '.env')));
if (env.DEMO_MODE !== 'true' || env.APP_ORIGIN !== 'http://127.0.0.1:3304') throw new Error('Expected isolated demo environment');
const child = spawn(process.execPath, ['node_modules/@playwright/test/cli.js', 'test', ...process.argv.slice(2)], {
  cwd:root, stdio:'inherit', windowsHide:true,
  env:{...process.env,...env,E2E_DISPOSABLE:'true',E2E_BASE_URL:env.APP_ORIGIN,E2E_MODEL:'true',E2E_AUDIO_FILE:resolve(folder,'demo-command.wav')},
});
child.on('error', () => { console.error('Browser acceptance failed to start'); process.exitCode=1; });
child.on('exit', code => { process.exitCode=code ?? 1; });
