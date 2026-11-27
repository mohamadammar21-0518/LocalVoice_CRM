# Portfolio release plan — 26 November 2026

## Current evidence

The latest source check passed TypeScript, 58 client tests, 18 Python tests and the server bundle. Server tests passed 178 initially; the nine HTTP tests blocked by sandbox localhost permissions passed separately with network access. This is not a single clean successful release run. The client production build failed with an out-of-memory error. New transcript correction and capacity checks were added afterward and require verification.

The existing staging app, speech, TTS and MySQL containers were healthy on the last inspection. Their images predate the latest source. Do not label that running image as the new release. Physical microphone acceptance, fresh image scans and a clean CI run remain outstanding.

## Ordered release gates

1. Recover workstation capacity. `node scripts/check-build-capacity.mjs` checks workspace disk space and available memory. At least 5 GiB free is required for local source verification; reserve considerably more for Docker builds. Do not delete datasets, credentials, database volumes or models to meet this gate.
2. Run frozen installation and `pnpm release:verify` with localhost access. Keep the report and fingerprint for the exact source. Repeat after source changes.
3. Run disposable database/browser acceptance with real STT and model planning. Use `MICROPHONE_ACCEPTANCE.md` for user-recorded speech. Record actual accuracy and p50/p95 timing; do not substitute text-planner speed for microphone latency.
4. Build and scan app runtime, migration, speech and TTS images in CI. Record their registry digests. Review source changes, then create the release commit and tag. User pushes the reviewed release.
5. Provision the host only after region, spending limit and domain are chosen. Complete HTTPS, backups, restore acceptance and monitoring before public access.

## First hosted scope

One instance, authenticated local CRM, synthetic records, English-first voice and explicit confirmation of writes. External CRM adapters remain disabled through server-enforced demo mode. Malay is experimental. No newly trained model has been promoted.

`docker-compose.production.yml` overlays the base Compose configuration. It uses prebuilt images, bounded logs, a private Ollama service and direct application TLS. Copy `.env.production.example` to a private `.env.production` on the host and replace every placeholder. Keep the trusted certificate and private key material outside Git. The app user must be able to read `site.pfx` in `TLS_DIRECTORY`.

Before startup, run `DOTENV_CONFIG_PATH=.env.production pnpm deployment:preflight --compose` on a host with the source/tooling installed (PowerShell: set `$env:DOTENV_CONFIG_PATH='.env.production'` first). The Compose-specific preflight rejects mutable images, mismatched database configuration, public AI endpoints, missing TLS settings and extra replicas. It prints failure descriptions without secret values. It does not establish certificate trust or prove image scans passed. Four focused preflight tests are enforced by CI and `release:verify`.

Pull models after starting Ollama and before accepting traffic:

```sh
docker compose --env-file .env.production -f docker-compose.yml -f docker-compose.production.yml up -d --no-build ollama
docker compose --env-file .env.production -f docker-compose.yml -f docker-compose.production.yml exec ollama ollama pull qwen2.5-coder:1.5b
docker compose --env-file .env.production -f docker-compose.yml -f docker-compose.production.yml exec ollama ollama pull nomic-embed-text
```

Provision the Vosk/Piper files under `models/` before starting speech services. Apply migrations through the migration service, then start the stack with the same Compose command and `up -d --no-build`. Validate authenticated readiness, login, microphone, review and saved records. Never expose MySQL, Ollama, speech or TTS ports through host mappings or the host firewall.

## AWS account handoff

User reports an AWS account with $100 credit; credit coverage and expiration have not been verified. No resources have been provisioned. Before creating resources: choose region/domain, set a spending limit and billing alerts, review the account's actual credit terms, and estimate compute plus storage, snapshots, registry and network charges. Alerts are notifications, not a spending cap. Keep resource creation separate from source preparation.

Use `DEPLOYMENT_HANDOFF.md` for secret provisioning, scheduled encrypted off-host backups, restore drills, retention, monitoring and rollback. A Compose file alone does not implement those provider operations. Keep the previous image digests and database backup before each upgrade.

## Portfolio evidence

Record a short demo showing a misheard name corrected without redictation, an ambiguous contact resolved, a reviewed change saved, and a rejected change leaving data untouched. Include the architecture, exact model names, source commit, machine configuration, dataset consent and cohort sizes with any published measurements. Document known limits alongside results.
