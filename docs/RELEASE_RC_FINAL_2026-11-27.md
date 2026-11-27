# Local release candidate — 27 November 2026

This record accompanies the local release-candidate commit. Resolve its exact commit with `git log -1 --format=%H -- docs/RELEASE_RC_FINAL_2026-11-27.md`. It supersedes the earlier uncommitted candidate record; historical reports retain their original scopes.

## Verification

- Current source: TypeScript passed; 187 server tests passed with two optional tests skipped; 62 client, 18 Python and four production-configuration tests passed.
- App image: TypeScript, production build, compiled migration loading and development-tooling exclusion checks passed. Base/staging Compose validation passed.
- Optimized speech image rebuilt, then passed refreshed Trivy scanning under the existing fixable HIGH/CRITICAL policy. App/migration and TTS passed the same policy previously; no runtime package changes were made to those images in this pass.
- All four browser acceptance cases passed together against the rebuilt optimized speech image in the isolated database: basic CRM/auth, template voice CRUD with real planning, synthetic microphone/real transcription/correction/save, ambiguous-contact discard/selection/save.
- Source secret scan passed before committing. Full clean-runner CI and immutable registry publication remain separate gates.

## Image set

Local Docker repository digests (images have not been published to an external registry):

- App and migration: `localvoice-staging-app@sha256:0024e9e34c60aa05331e5f1101e6c25e068b37fc0e9c737616cfc3fab409008b`.
- Optimized speech: `localvoice-speech@sha256:0baed99af1056cef0114e852c464d1d7e098c66943c569a802521a608ac8c70e`.
- TTS: `localvoice-tts@sha256:b75867b6ab0f9dc9a1c527e220c0b7453d6cd43ff657ee591ded349ec6b4c772`.

Current evidence is under ignored `training/reports/release-candidate-{server,client,types}.log`, `release-speech-{build.log,scan.json}`, `release-final-secrets.json`, and `voice-acceptance/release-browser.log`. Retain these privately with the image set. Reports identify the narrower artifact each check verified; there is no claim that a clean CI run has occurred for this commit.

## Rollback and pending acceptance

Use the application-only rollback procedure in `RELEASE_CANDIDATE_2026-11-27.md`. The previous verified speech digest there is the rollback target for this optimization. Preserve database/recording volumes and encryption keys; do not reverse migrations automatically or delete volumes. Restore into a separate empty database if data recovery is needed.

This is a local portfolio candidate, not public launch approval. Physical microphone/accent/noise, separate live-call acceptance, actual off-host backup restore, trusted public HTTPS, host monitoring, budget configuration and clean CI still require completion. No AWS resources or paid services were provisioned. The measured single-clip WER is still 25%; do not describe the name-recognition gap as fixed.
