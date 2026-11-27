import { randomBytes } from 'node:crypto';
import { access, mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

// Dedicated synthetic stack only. Secrets/artifacts are already git-ignored.
const root = resolve(import.meta.dirname, '..');
const folder = resolve(root, 'training/reports/voice-acceptance');
try { await access(resolve(folder, '.env')); throw new Error('Acceptance environment already exists. Reuse it; do not regenerate credentials for existing volumes.'); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
await mkdir(folder, { recursive: true });
const secret = () => randomBytes(24).toString('hex');
const password = secret(), token = secret();
const env = { NODE_ENV:'production', DEMO_MODE:'true', APP_REPLICA_COUNT:'1', HOST:'0.0.0.0', PORT:'3000',
  APP_ORIGIN:'http://127.0.0.1:3304', DATABASE_URL:`mysql://localvoice:${password}@mysql:3306/localvoice`,
  JWT_SECRET:secret(), LOCAL_ADMIN_USERNAME:'voice_acceptance', LOCAL_ADMIN_PASSWORD:secret(),
  VOICE_SERVICE_TOKEN:token, WHISPER_SERVER_URL:'http://speech:8001', TTS_SERVER_URL:'http://tts:8002',
  WHISPER_MODE:'fastapi', TTS_MODE:'server', OLLAMA_BASE_URL:'http://host.docker.internal:11434',
  OLLAMA_MODEL:'qwen2.5-coder:1.5b', APP_TIMEZONE:'Asia/Kuala_Lumpur', AUDIO_RETENTION_DAYS:'1' };
const envFile = resolve(folder, '.env');
await writeFile(envFile, Object.entries(env).map(([key,value]) => `${key}=${value}`).join('\n')+'\n', { mode:0o600 });
const models = `${resolve(root,'models').replaceAll('\\','/')}:/models:ro`;
const app = { image:'localvoice-staging-app:security-fix', env_file:[envFile], networks:['private'], volumes:['recordings:/app/uploads'],
  depends_on:{mysql:{condition:'service_healthy'}, migrate:{condition:'service_completed_successfully'},speech:{condition:'service_healthy'},tts:{condition:'service_healthy'}} };
const services = {
  mysql:{image:'mysql:8.4',environment:{MYSQL_DATABASE:'localvoice',MYSQL_USER:'localvoice',MYSQL_PASSWORD:password,MYSQL_ROOT_PASSWORD:secret()},volumes:['database:/var/lib/mysql'],networks:['private'],healthcheck:{test:['CMD-SHELL','MYSQL_PWD=$$MYSQL_ROOT_PASSWORD mysqladmin ping -h 127.0.0.1 -u root --silent'],interval:'5s',timeout:'5s',retries:30}},
  migrate:{image:app.image,env_file:[envFile],networks:['private'],depends_on:{mysql:{condition:'service_healthy'}},command:['node','dist/migrate.js','--apply']},
  speech:{image:'localvoice-speech:security-fix',environment:{VOICE_SERVICE_HOST:'0.0.0.0',VOICE_SERVICE_TOKEN:token,WHISPER_MODEL_SIZE:'tiny',WHISPER_DEVICE:'cpu',WHISPER_COMPUTE_TYPE:'int8',WHISPER_BEAM_SIZE:'1',VOSK_MODEL_PATH:'/models/vosk-model-small-en-us-0.15'},volumes:[models,'speech_cache:/speech/cache'],networks:['private']},
  tts:{image:'localvoice-tts:security-fix',environment:{VOICE_SERVICE_HOST:'0.0.0.0',VOICE_SERVICE_TOKEN:token,PIPER_VOICE:'/models/en_US-lessac-medium.onnx'},volumes:[models],networks:['private']},
  app:{...app,ports:['127.0.0.1:3304:3000']},
};
await writeFile(resolve(folder,'compose.json'),JSON.stringify({name:'localvoice-acceptance',services,networks:{private:{}},volumes:{database:{},recordings:{},speech_cache:{}}},null,2),{mode:0o600});
console.log('Prepared ignored disposable voice acceptance stack. Do not share its environment or Compose file.');
