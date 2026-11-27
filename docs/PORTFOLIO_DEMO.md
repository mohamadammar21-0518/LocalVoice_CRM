# Portfolio demo release

This release is a single-instance, authenticated local CRM demonstration with synthetic data. `DEMO_MODE=true` blocks Salesforce, HubSpot and Twenty procedures, provider calls, OAuth callbacks and external live-call sessions. Their navigation and voice-source choices are hidden. Existing external workspace records are not silently converted into local records.

## Local setup

1. Use the generated, ignored `.env.demo`, or copy `.env.demo.example` and replace every secret. Never commit or share `.env.demo`. Usernames accept lowercase letters, digits and underscores. The example uses `portfolio_admin`.
2. Install the model named by `OLLAMA_MODEL` in local Ollama. The Docker Desktop example reaches it through `host.docker.internal`. This hostname is not an AWS inference deployment; configure an actual private model service when moving to EC2.
3. Keep the Piper English voice and Vosk English model in `models/`. Whisper downloads its baseline model on first start and caches it in the demo volume. The trained candidate is not promoted.
4. Start a separate Compose project with fresh demo volumes:

   ```powershell
   docker compose --env-file .env.demo -p localvoice-demo -f docker-compose.yml -f docker-compose.demo.yml up -d --build
   ```

5. After the app starts, seed the three synthetic contacts, notes and follow-ups:

   ```powershell
   $env:DOTENV_CONFIG_PATH='.env.demo'
   node scripts/seed-demo.mjs
   ```

6. Open `http://localhost:3000`, using the username/password stored in `.env.demo`. Seeding requires an authenticated administrator and server-enforced demo mode; it does not replace existing contacts. Use only dedicated demo volumes. The demo flag prevents integration use, but cannot determine whether manually entered data is synthetic.

Stop without deleting data:

```powershell
docker compose --env-file .env.demo -p localvoice-demo -f docker-compose.yml -f docker-compose.demo.yml down
```

## Voice acceptance

Use accurate Whisper mode initially. Say “Add a note for Maya Chen that the demo budget is approved.” Check the transcript and contact, prepare the proposal, confirm, and verify the note in Maya's contact drawer. Test cancel/discard, wrong-name disambiguation, microphone denial and logout as well. English instant dictation is available for faster live text; Malay still needs accuracy improvement.

`e2e/voice-demo.spec.ts` exercises Chromium's synthetic microphone, actual MediaRecorder, the real speech service, proposal review and persisted CRM note. Set `E2E_AUDIO_FILE` to an absolute WAV path, `E2E_DISPOSABLE=true`, a loopback `E2E_BASE_URL`, and disposable administrator credentials. `scripts/make-demo-audio.py` creates the command with the isolated TTS service. This automated fixture does not replace a physical microphone/accent/noise check. Without the audio environment variable, that browser test explicitly skips.

## Efficiency and scope

External integration polling is disabled in demo mode. Concurrent readiness checks share one set of probes. Explicit lookup/note/reminder commands use deterministic planning and still require review before writes; ambiguous compound commands retain the model path. Model residency, bounded inference queues, int8 Whisper and persistent speech services avoid avoidable startup/work duplication.

Measured local planner regression: 11/11 passed; p95 changed from 32,560 ms to 26 ms after eliminating model inference for the supported compound grammar. All 11 optimized cases use deterministic planning. This is not a general LLM speedup or an end-to-end microphone latency measurement. Shared-host load and hardware affect measurements.

The demo is not a public deployment. Trusted HTTPS, AWS sizing, backups, account security and physical microphone acceptance remain deployment steps. Run one app replica. Do not claim horizontal scaling or production-grade Malay accuracy.
