import test from 'node:test';
import assert from 'node:assert/strict';
import { validateProductionConfig } from './production-config.mjs';
const valid = () => ({
  ...Object.fromEntries(['APP_IMAGE','MIGRATION_IMAGE','SPEECH_IMAGE','TTS_IMAGE','OLLAMA_IMAGE','MYSQL_IMAGE'].map(key => [key, `registry.local/image@sha256:${'a'.repeat(64)}`])),
  NODE_ENV: 'production', DEMO_MODE: 'true', APP_REPLICA_COUNT: '1',
  OLLAMA_BASE_URL: 'http://ollama:11434', WHISPER_SERVER_URL: 'http://speech:8001', TTS_SERVER_URL: 'http://tts:8002',
  TLS_DIRECTORY: '/opt/localvoice/tls', HTTPS_PFX_PASSWORD: 'fixture-certificate-password',
  MYSQL_PASSWORD: 'fixture-database-password', MYSQL_ROOT_PASSWORD: 'fixture-root-password',
  DATABASE_URL: 'mysql://localvoice:fixture-database-password@mysql:3306/localvoice',
});
test('accepts private single-instance configuration with immutable images', () => assert.deepEqual(validateProductionConfig(valid()), []));
test('rejects mutable images, exposed AI endpoints and multiple replicas', () => {
  const errors = validateProductionConfig({ ...valid(), APP_IMAGE: 'app:latest', OLLAMA_BASE_URL: 'http://public.example:11434', APP_REPLICA_COUNT: '2' });
  assert.equal(errors.length, 3);
});
test('rejects mismatched database secrets without disclosing values', () => {
  const errors = validateProductionConfig({ ...valid(), MYSQL_PASSWORD: 'different-private-password' });
  assert.ok(errors.some(error => error.startsWith('DATABASE_URL')));
  assert.ok(!JSON.stringify(errors).includes('different-private-password'));
});
test('rejects empty configuration and unconfigured TLS', () => {
  assert.ok(validateProductionConfig({}).length > 10);
  assert.ok(validateProductionConfig({ ...valid(), HTTPS_PFX_PASSWORD: 'REPLACE_PASSWORD' }).some(error => error.startsWith('HTTPS_PFX_PASSWORD')));
});
