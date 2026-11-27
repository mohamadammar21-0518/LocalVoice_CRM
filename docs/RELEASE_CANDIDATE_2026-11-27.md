# Release candidate record — 27 November 2026

Status: verified local image set recorded; current source is not a finalized release commit. No new commit, tag, registry publication or AWS deployment was performed.

## Source evidence

Base HEAD: `363f1a39a961195d761c60a73598ce2af1e5aebe` on `codex/release-2026-11-02`. This is the base commit, **not a commit containing all tested changes**. There are 125 changed/untracked paths at recording time.

The successful unchanged-source verification recorded fingerprint `0be252fe55296b7d680a00e3fe241a742173b7a151325cce5e2ca7fe86fa5575`, starting `2026-11-27T14:17:51.942Z`. It passed TypeScript, 187 server tests (two optional skipped), 62 client tests, 18 Python tests, four deployment configuration tests and both builds. Subsequent image hardening, acceptance-harness changes and the WAV optimization are not covered by that same fingerprint. Their narrower validation is documented separately.

## Verified images

These are local repository digests reported by Docker, not evidence that images were uploaded to a registry. Migration uses the same hardened app image through the compatible staging target.

| Service | Local repository digest |
|---|---|
| App / migration | `localvoice-staging-app@sha256:0024e9e34c60aa05331e5f1101e6c25e068b37fc0e9c737616cfc3fab409008b` |
| Speech | `localvoice-speech@sha256:c552ba4bbe2aa1793548bacfea4dd781553c941f1e664a9fdab2d34ccc9991dc` |
| TTS | `localvoice-tts@sha256:b75867b6ab0f9dc9a1c527e220c0b7453d6cd43ff657ee591ded349ec6b4c772` |

Scan reports identify image configuration digests; the table above identifies repository manifests/indexes. These are different digest types. Archive hashes and scan evidence should be retained together; do not substitute one digest type for another.

All three images passed refreshed Trivy scans for fixable HIGH/CRITICAL vulnerabilities. This policy excludes unfixed and lower-severity findings. See [image security evidence](IMAGE_SECURITY_2026-11-27.md). The production package audit reported no known advisories at the time of its run.

The verified images passed all four browser cases in one disposable run, 38.0 seconds: basic CRM/authentication, template voice CRUD through the real planner, synthetic microphone with real transcription/correction/review/save, and ambiguous-contact cancellation/confirmation. See [workflow acceptance](VOICE_WORKFLOW_ACCEPTANCE_2026-11-27.md).

## Optimization boundary

The later in-process WAV resampling change exists in source and was measured only in the disposable container. It reduced transcription p95 from 722 to 551 ms on 30 repeated requests of one clip with identical transcripts. It is **not in the verified speech image above**. Its 25% WER/name-recognition gap remains. See [latency evidence](LATENCY_ACCURACY_2026-11-27.md).

## Rollback procedure

1. Before replacing a verified set, retain these images by digest plus an off-host export or registry copy, and record the running Compose configuration privately. Preserve database, recordings, model/cache volumes, encryption keys and TLS material. Do not publish private environment files.
2. Take and verify an encrypted backup before schema changes. Record its location and the applicable schema state. A successful image rollback does not reverse migrations.
3. To roll back application services, put the three digest references above into a private Compose override for `app`, `speech`, `tts`, and the app digest for `migrate`. Use the same project name, base configuration, networks and existing volumes.
4. Stop incoming writes. Use `docker compose --env-file .env.staging -f docker-compose.staging.yml -f <private-rollback-override> up -d --no-build --no-deps app speech tts`. Do not run `down -v`, prune volumes, or invoke the migration service during an application-only rollback.
5. Confirm health, authenticated readiness, login, owner isolation and one reviewed synthetic operation. Reopen writes only after acceptance. Never bypass certificate validation to make smoke checks pass.
6. If schema/data recovery is required, restore into a separate empty database, verify table/record counts and recording access, then switch the app configuration deliberately. Keep the original database until recovery is accepted. Rehearse this on disposable data before public deployment.

## Remaining final-release gates

- Review intended changes and secrets, create a release commit, and run complete CI against that exact commit. The old base HEAD must not be labeled the tested release.
- Either exclude the new WAV optimization from the release, or rebuild/rescan speech and repeat audio/browser regression with it before promotion.
- Record published immutable registry digests and retain the matching scan reports.
- Complete physical microphone/accent/noise acceptance, live-call acceptance, target-host backup restore and monitoring checks.
- Tag the accepted commit only after all required gates pass. Public deployment remains a separate action.
