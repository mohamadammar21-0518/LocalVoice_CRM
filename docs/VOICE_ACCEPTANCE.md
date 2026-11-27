# Voice-first milestone acceptance

The primary workflow is speech or typed request → transcript → CRM result or proposed change → explicit confirmation → saved receipt. Spoken responses default off. Live calling remains optional.

## Five-command test set

`evaluation/crm-command-cases.json` contains 40 synthetic English prompts across contact lookup, note creation, follow-ups, open tasks and contact history. The deterministic regression tests check action type, contact, note content, task title and date expression. These text fixtures are not recordings and do not establish speech accuracy.

Record these commands only with consenting speakers. Use synthetic contacts and a disposable database. Assign a speaker pseudonym and record language/accent/noise condition. Keep the original prompt as the reference transcript; never rewrite it to match recognition. Include quiet and ordinary room-noise conditions. Store recordings outside Git. Evaluate Malay as a separate cohort rather than combining its results with English.

## Measurements

Measure partial-transcript delay, speech-end-to-result/review (displayed in the Voice screen), and confirm-to-save (displayed with the saved receipt). The existing server confirm metric measures server execution only; browser/network round-trip measurements must be reported separately. Run cold and warm trials separately; report sample counts, errors, p50/p95 and hardware. Initial targets are 500 ms partial text, 1 second common-command review after speech, and 500 ms confirmed save. They are targets, not achieved guarantees.

`scripts/benchmark-latency.ts` runs synthetic read-only component probes against configured local services. It does not replace the complete browser workflow or physical microphone testing.

## Local verification — 2026-11-03

- 180 server tests passed; one optional live HubSpot check skipped.
- 56 client tests passed.
- Browser CRM edit/delete/logout and synthetic microphone → real transcription → explicit transcript correction → review → save passed on a disposable database.
- One additional browser sample measured 511 ms from requesting preparation to the review card and 312 ms from confirming to the saved receipt. These exclude speech capture/transcription and human correction time; they are not p95 or speech-end-to-review measurements.
- Forty synthetic command fixtures passed the fast-path assertions. Real consented recordings, separate Malay evaluation, and AWS-hosted acceptance remain outstanding.

## Required acceptance cases

- Misheard name: edit the transcript, regenerate, inspect the contact and confirm.
- Duplicate names: choose explicitly; never auto-select an ambiguous person.
- Unclear date: clarify before confirming; inspect the explicit due date/timezone.
- Interrupted capture: opening words survive startup; cancellation cannot update the next request.
- Streaming failure: complete recording goes through Whisper; no partial write.
- Failed save: reviewed proposal remains available; retry must not duplicate changes.
- Anonymous access and a second user's records are rejected.

## AWS staging handoff

Use one app instance, local CRM demo mode, synthetic data, private database/voice ports and trusted HTTPS. Follow `PORTFOLIO_DEMO.md` and `DEPLOYMENT_HANDOFF.md`. Before provisioning, choose region/budget and establish AWS access. Repeat the identical acceptance dataset on the chosen host, then size hardware from measured memory and latency. This milestone does not authorize or claim an AWS deployment.
