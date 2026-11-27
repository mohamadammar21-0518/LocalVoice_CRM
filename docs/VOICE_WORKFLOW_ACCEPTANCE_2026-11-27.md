# Voice workflow browser acceptance — 27 November 2026

Final result: four tests passed in one run, 38.0 seconds, against a dedicated loopback deployment with synthetic records and its own database, credentials and volumes. App, speech and TTS used the previously scanned `security-fix` images. No existing staging CRM records were used.

| Case | Result |
|---|---|
| Login, contact editing, cancel/confirm contact deletion, microphone denial and logout | Passed |
| Template create/edit/delete with real local model planning; persisted values unchanged before confirmation | Passed |
| Synthetic Chromium microphone → real Whisper transcription → correction panel → proposal → confirmation → saved contact note | Passed |
| Duplicate full names → saving disabled until selection; discard writes nothing; confirmation saves only to chosen contact | Passed |

One final browser sample measured 180 ms from typed/corrected request submission to review and 197 ms from confirmation to saved receipt. These exclude speech capture and transcription and are not p50/p95 or production capacity measurements. Raw transcription was attached to the browser result; human correction was deliberate, so this is not an exact-name ASR accuracy pass.

Harness fixes: select template controls by their accessible role/name prefix, refresh the workspace cache after API fixture creation, scope contact selection to the visible proposal, and bound ordinary browser actions to 15 seconds. Repeated diagnostic logins reached the real login rate limiter; restarting only the disposable app cleared its accumulated history before the final complete run. Production security settings were not weakened.

Reproduction:

1. Run `node scripts/prepare-voice-acceptance.mjs` once. It creates ignored private configuration under `training/reports/voice-acceptance/`. It refuses to overwrite existing credentials. Reuse existing configuration with existing volumes.
2. Start with `docker compose -f training/reports/voice-acceptance/compose.json up -d --wait --wait-timeout 240`.
3. Generate the synthetic WAV using `scripts/make-demo-audio.py` inside that stack's TTS container; copy `/tmp/demo-command.wav` to `training/reports/voice-acceptance/demo-command.wav`.
4. Install the matching Chromium browser if needed, then run `node scripts/run-voice-acceptance.mjs`.
5. Stop the isolated stack with the same Compose file and `stop`. Do not delete volumes unless the synthetic fixtures are no longer needed.

Evidence: `training/reports/voice-acceptance/browser-final.log`, Playwright HTML report and attachments. Artifacts and environment files are ignored and may include sensitive test configuration; do not publish them blindly. Some synthetic notes/workspaces remain in the disposable database. The duplicate-name test removes its own contacts.

Remaining acceptance: physical microphone, real accents/noise/loudness, held-out English/Malay accuracy and end-to-end latency distributions, plus a separate live-call conversation/barge-in acceptance. This run establishes the dictation/review/save path and template planning, not every voice mode or public deployment readiness.
