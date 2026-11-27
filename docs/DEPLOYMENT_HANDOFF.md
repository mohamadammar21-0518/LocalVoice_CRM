# Deployment handoff

## Portfolio candidate verified 28 November 2026

Run one authenticated app instance with Local CRM, English-first dictation, live call, editable transcripts and reviewed changes. Use synthetic contacts. Production Compose enforces demo mode, which disables the external CRM adapters. English live recognition uses Vosk. Accurate dictation uses CPU int8 Whisper tiny. The experimental fine-tuned models have separate evaluation results and are outside this release.

Seven browser scenarios passed together against the isolated database with real local speech, synthesis and planning services. Coverage includes login, editing and deletion, mobile layouts, templates, Connections, a synthetic live call, transcript correction and a confirmed note, and ambiguous names with discard and selection. The staging HTTPS check passed for login, secure cookies, authenticated workspace reads and all four dependencies. See [live call acceptance](LIVE_CALL_ACCEPTANCE_2026-11-28.md) and the [physical microphone checklist](MICROPHONE_ACCEPTANCE.md).

| Local image | Tested local repository SHA-256 digest |
| --- | --- |
| App and migration | `887a7950666a325366cd2e7aefa1c22db0ef53e6cf05af9e190e82804516e5b1` |
| Speech | `0baed99af1056cef0114e852c464d1d7e098c66943c569a802521a608ac8c70e` |
| TTS | `b75867b6ab0f9dc9a1c527e220c0b7453d6cd43ff657ee591ded349ec6b4c772` |
| MySQL | `6ea90827b1100f8f2ae306a539f86d2c264a26ed435a2a9f75551dd5c3aeb242` |

The app/migration image passed the 28 November scan for fixable high and critical vulnerabilities. The unchanged speech and TTS digests passed the [previous scans](RELEASE_RC_FINAL_2026-11-27.md). The production dependency audit reported zero known vulnerabilities. MySQL is listed for identity only. Local acceptance used the host Ollama service. Verify the containerized Ollama image and MySQL on the target. These local digest records do not establish registry availability.

## First launch on a Linux host

1. Push the reviewed commit and obtain a passing clean release-gates run. Build, scan and publish the approved images to your chosen registry, record the resulting registry digests and keep the previous release references. Use the same runtime digest for app and migration if using the same image. Choose a host architecture supported by those images.
2. Provision the public HTTPS origin, trusted certificate, private secrets, storage and budget alerts. From the release checkout, prepare a private `.env.production` from `.env.production.example`. Set all six image references, database credentials and backup key. Put the readable PFX at `TLS_DIRECTORY/site.pfx`. Keep an off-host copy of the backup key with restricted access.
3. Copy the tested Piper ONNX and JSON files plus the Vosk English model directory to `models/`, preserving paths. Run `sha256sum -c docs/portfolio-models.sha256` from the checkout. This manifest covers the mounted English voice assets. Whisper downloads its baseline to a persistent cache on first speech startup. The host needs outbound model access for first startup.
4. Use Node 22 and the pinned pnpm with development tools installed for the source preflight. Run the following from the checkout. The config check runs before containers start. The Ollama commands populate its persistent model volume.

```sh
set -e
DOTENV_CONFIG_PATH=.env.production corepack pnpm deployment:preflight --compose
dc() { docker compose --env-file .env.production -f docker-compose.yml -f docker-compose.production.yml "$@"; }
dc config --quiet
dc pull
dc up -d --no-build ollama
dc exec -T ollama ollama pull qwen2.5-coder:1.5b
dc exec -T ollama ollama pull nomic-embed-text
dc up -d --no-build --wait --wait-timeout 600
node --env-file=.env.production scripts/check-deployment.mjs
```

5. Exercise the [microphone checklist](MICROPHONE_ACCEPTANCE.md) at the actual domain using synthetic contacts. Record a correction, a confirmed save, a cancellation and a live-call turn. Complete an off-host backup and restore drill, confirm monitoring and billing alerts, and record the target's response times before opening access.

This checkout is prepared for a **single-instance pilot**, subject to the remaining checks below. Passing local tests is not permission to describe an unprovisioned public service as deployed or production-ready.

## Before provisioning

Choose the hosting account, CPU/RAM/storage capacity and domain. Keep the app, database, model server, speech and TTS services on private networking. Only the authenticated app HTTPS endpoint should be reachable publicly. The default Compose app port binds to loopback; MySQL is on an internal network. Speech/TTS receive only their required environment settings. The model server must not be exposed publicly.

Provision secrets through the hosting provider's secret store. Do not commit `.env.docker`, OAuth credentials, JWT keys, service tokens or encryption keys. Keep backup keys separate from backups. Configure the exact HTTPS callback URLs in provider dashboards. The app currently terminates TLS itself using a PFX certificate; do not assume arbitrary proxy termination is supported without validating origin, secure-cookie and TLS settings.

Run `corepack pnpm deployment:preflight` with the intended environment. It deliberately fails for local origins and placeholders. It checks configuration only: verify trusted certificate renewal, access permissions and secret rotation separately. For Compose interpolation, use `docker compose --env-file .env.docker ...`.

## Release acceptance

- Frozen installation, types, server/client/Python tests, browser test, build and all image scans must pass for the exact release commit.
- Run `scripts/backup-drill.mjs` with `BACKUP_DRILL_DISPOSABLE=true` and a separate `BACKUP_DRILL_ADMIN_URL`. It creates and drops only uniquely named fixture databases. MySQL command-line clients must be installed. The drill verifies encrypted database/audio recovery and expired-recording cleanup.
- Schedule encrypted backups, backup authentication verification and retention with the hosting provider. Confirm an off-host backup and recovery-time/recovery-point objectives. The local drill does not verify provider storage or scheduling.
- Monitor `/api/health/live` and `/api/health/ready`; alert on failed readiness, sustained 5xx/429 responses, storage growth and backup failures. Keep detailed health endpoints authenticated and avoid logging audio, transcripts, credentials or OAuth codes.
- Run sustained workload tests on the chosen hardware. Local single-request timings are not capacity guarantees. Preserve review/confirmation even when optimizing latency.
- Validate CRM writes against dedicated provider sandbox records. Current lack of sandbox accounts leaves this incomplete.
- Validate real microphone recordings across intended languages, accents and noise conditions. The trained candidate is not promoted; Malay recognition remains below an acceptable baseline for unsupervised reliance.

## Browser and speech quality gates

Run browser acceptance only against a disposable loopback app/database:

```text
E2E_DISPOSABLE=true
E2E_BASE_URL=http://127.0.0.1:3000
corepack pnpm test:e2e
```

Set the local administrator credentials in that process environment. The browser test creates/deletes fixture contacts, checks cancellation and confirmation, simulates microphone denial and signs out; do not use a real connected account. CI supplies a disposable database.

`scripts/evaluate_speech.py` accepts `--max-wer` (per language) and `--max-p95-ms`. Set thresholds based on agreed product acceptance criteria and a held-out manifest. Failed requests fail the run and remain in cohort denominators. Missing measurements report null. Public FLEURS evaluation requires explicit `--public-fleurs`; use `--normalize-punctuation` to match the Colab experiment.

## Promotion and rollback

Keep the previous image digest, database backup and speech model available. Apply migrations once before starting the app. Test login, owner isolation and a reviewed fixture operation after deployment. Roll back the app/model independently; do not blindly reverse schema changes. Stop writes and restore only into a separate empty database if recovery is necessary. Rehearse the switch before relying on it.

Do not increase replicas. In-memory sessions, locks and rate limits remain single-process; `APP_REPLICA_COUNT=1` is a declaration, not distributed coordination.
