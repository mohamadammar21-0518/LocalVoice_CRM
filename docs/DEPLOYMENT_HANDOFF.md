# Deployment handoff

Latest verification and remaining gates: [26 November release plan](RELEASE_PLAN_2026-11-26.md). Historical evidence: [4 November release status](RELEASE_STATUS_2026-11-04.md). Repeat independent checks with `pnpm release:verify`; use [the microphone checklist](MICROPHONE_ACCEPTANCE.md) for physical acceptance.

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
