# Portfolio release status — 4 November 2026

Status: local source checks pass; final deployment acceptance is incomplete.

## Completed

| Check | Result |
|---|---|
| Pinned pnpm 10.18.0 frozen/offline installation | Passed in this existing checkout; not a fresh-runner installation |
| TypeScript | Passed |
| Server regression | 187 passed; optional live-provider and real-model checks skipped by default |
| Client regression | 58 passed |
| Python dataset/evaluation regression | 18 passed |
| Real local model check | Separately passed imperfect create/update/delete phrasing and negation/amount preservation; storage mocked |
| Production client and server builds | Passed |
| Production dependency audit | No known advisories at scan time |
| Base and demo Compose syntax | Passed |
| Gitleaks source snapshot and Git history | Passed with one exact example-placeholder exemption |

`pnpm release:verify` (or `node scripts/verify-release.mjs`) repeats the independent source checks without starting containers or writing CRM records. It writes `training/reports/release-source-check.json`, including the Git commit, source fingerprint, stage exit codes and outstanding gates. Its successful exit means source checks passed, not that deployment is approved. Run a frozen installation first. Reports and private artifacts remain ignored by Git.

The saved source report was produced before the subsequent documentation and scanner-configuration changes. Application source was not changed afterward in this release-preparation pass. Re-run verification for the eventual release commit; do not relabel the existing report as evidence for another source fingerprint.

The secret scanner is Gitleaks 8.30.1 from its official GitHub release, verified against its published SHA-256. `.gitleaks.toml` extends default rules and exempts only the exact nonfunctional administrator-password placeholder in `.env.docker.example`. It does not exempt other passwords, files or entire commits. Redacted evidence is in `training/reports/release-secret-history.json` and `release-secret-working-tree.json`.

## Still required

1. **Docker-backed browser acceptance.** Docker Desktop processes are running but its engine did not answer commands. The user requested that it be left running, so it was not restarted. The new template CRUD browser test is prepared but not certified. Earlier browser results predate this new path.
2. **Fresh immutable images and scans.** Build app, speech and TTS from the final release source; refresh the advisory database and scan those exact images. Older image scans do not cover the new release.
3. **Physical microphone acceptance.** Follow `MICROPHONE_ACCEPTANCE.md`. Synthetic audio and text tests cannot establish performance on the user's microphone, accent or room noise. Keep Malay marked experimental.
4. **Clean CI run and release snapshot.** Review intended source, exclude private artifacts, run the existing release gates, then record the commit and image digests. No commit, push, tag or deployment was performed in this pass.
5. **Hosting acceptance when a target is chosen.** No AWS account, region, budget or domain has been chosen. Configure trusted HTTPS, secrets, private service networking, off-host backups with a restore drill, monitoring and host-level capacity tests before public exposure. See `DEPLOYMENT_HANDOFF.md`.

## Resume the browser gate when Docker is healthy

Use only the dedicated disposable demo database and synthetic records. Set administrator credentials in the process environment without placing them in command arguments or Git.

```powershell
$env:E2E_DISPOSABLE='true'
$env:E2E_BASE_URL='http://127.0.0.1:3304' # existing isolated test app; adjust if rebuilt elsewhere
$env:E2E_MODEL='true'
$env:E2E_AUDIO_FILE=(Resolve-Path training/reports/demo-command.wav).Path
pnpm test:e2e
```

All three browser tests must execute, including `studio-voice.spec.ts` with real model planning and `voice-demo.spec.ts` with real transcription. Check that no operation is saved before confirmation, duplicate confirmations do not duplicate writes, and deletion needs explicit confirmation. The template test creates a dedicated synthetic workspace and removes its fixture record; the empty workspace may remain in the disposable database.

For the first portfolio deployment use one application instance, login, synthetic data, local CRM and disabled external integrations. Training is a separate improvement track: no new model was trained or promoted during this release preparation.
