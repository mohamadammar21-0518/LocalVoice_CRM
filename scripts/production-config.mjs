/** Pure checks: never prints values or contacts external services. */
export function validateProductionConfig(env) {
  const failures = [];
  for (const key of ['APP_IMAGE', 'MIGRATION_IMAGE', 'SPEECH_IMAGE', 'TTS_IMAGE', 'OLLAMA_IMAGE', 'MYSQL_IMAGE']) {
    if (!/^\S+@sha256:[a-f0-9]{64}$/.test(env[key] ?? '')) failures.push(`${key} must reference a verified sha256 image digest`);
  }
  if (env.DEMO_MODE !== 'true') failures.push('This portfolio deployment requires DEMO_MODE=true');
  if (env.APP_REPLICA_COUNT !== '1') failures.push('APP_REPLICA_COUNT must explicitly equal 1');
  if (env.NODE_ENV !== 'production') failures.push('NODE_ENV must equal production');
  if (env.OLLAMA_BASE_URL !== 'http://ollama:11434') failures.push('OLLAMA_BASE_URL must use the private Ollama service');
  if (env.WHISPER_SERVER_URL !== 'http://speech:8001') failures.push('WHISPER_SERVER_URL must use the private speech service');
  if (env.TTS_SERVER_URL !== 'http://tts:8002') failures.push('TTS_SERVER_URL must use the private TTS service');
  if (!env.TLS_DIRECTORY || /replace|example/i.test(env.TLS_DIRECTORY)) failures.push('TLS_DIRECTORY must identify the trusted certificate directory');
  if (!env.HTTPS_PFX_PASSWORD || /^(replace|change|example)/i.test(env.HTTPS_PFX_PASSWORD)) failures.push('HTTPS_PFX_PASSWORD must be provisioned');
  for (const key of ['MYSQL_PASSWORD', 'MYSQL_ROOT_PASSWORD']) {
    if ((env[key]?.length ?? 0) < 16 || /^(replace|change|example)/i.test(env[key])) failures.push(`${key} requires a non-placeholder password of at least 16 characters`);
  }
  try {
    const db = new URL(env.DATABASE_URL);
    if (db.protocol !== 'mysql:' || db.hostname !== 'mysql' || db.pathname !== '/localvoice' || db.username !== 'localvoice' || decodeURIComponent(db.password) !== env.MYSQL_PASSWORD) failures.push('DATABASE_URL must match the private Compose database and MYSQL_PASSWORD');
  } catch { failures.push('DATABASE_URL must be a valid MySQL URL'); }
  return failures;
}
