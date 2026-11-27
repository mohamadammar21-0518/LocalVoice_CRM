# Image security verification — 27 November 2026

Rebuilt images passed Trivy scanning with a refreshed vulnerability database. Policy: vulnerability scanner, HIGH/CRITICAL severity, ignore unfixed advisories, nonzero exit on findings. All three scans exited zero. This does not claim absence of moderate/low advisories, unfixed vulnerabilities or runtime configuration risks.

| Image | Image ID | Fixable HIGH / CRITICAL |
|---|---|---|
| App and compiled migration compatibility target | `sha256:bcc383338ce07a3a4fd39717df2be7fa28f530ca79d7675c9760fcd888a8c28d` | 0 / 0 |
| TTS | `sha256:7b51241ee12934185f37d43c18737a530312711daf317cdb138b2f44ed1435cd` | 0 / 0 |
| Speech | `sha256:61f7cde34f4c1c9df554caaaa57726ad8d473b1f7f42a3e69dce07e10d37741f` | 0 / 0 |

Local tags are `localvoice-staging-app:security-fix`, `localvoice-tts:security-fix`, and `localvoice-speech:security-fix`. These local image IDs are not registry manifest digests; obtain registry digests when publishing the release. Rebuilding mutable base tags can produce different IDs and requires rescanning.

Changes: update OS packages at build time; remove unused Yarn from Node runtime; compile `scripts/migrate.ts` into `dist/migrate.js`; make the staging compatibility target inherit the lean runtime without the complete development dependency tree. Base/staging Compose migrations now run `node dist/migrate.js --apply`. The production migration image should be built from that same staging target. Source checkout development tooling remains available for local tests and CI.

Validation: app image TypeScript and production build passed; compiled migration module loaded without a database connection and its SQL splitter check passed; Vite/Vitest/esbuild/tsx directories were absent from the final app image. Both Python images passed `pip check`. Base and staging Compose configurations validated. Full database migration acceptance and voice/browser acceptance must still be performed against the final release.

Evidence is ignored under `training/reports/security-{app,tts,speech}-scan.json`, corresponding build logs, and `security-image-summary.json`. Scans used a fixed local scanner image ID and read-only exported image archives, with dropped capabilities and no Docker control socket. Existing live containers were not replaced during this security-fix pass.
