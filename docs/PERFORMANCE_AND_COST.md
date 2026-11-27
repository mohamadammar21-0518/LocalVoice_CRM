# Performance and cost acceptance

This portfolio release prioritizes English voice commands, local inference and one application instance. No paid inference API is required by the demo. Running local models still consumes host CPU, memory, storage and cloud compute credits.

## Measurement procedure

Run component probes against the intended deployment environment, using synthetic data:

```powershell
$env:BENCHMARK_SAMPLES='30'
$env:BENCHMARK_AUDIO='C:\absolute\path\to\consented-command.wav'
node --import tsx scripts/benchmark-latency.ts
```

Environment service URLs must be reachable from the process executing the command. Compose-only hostnames such as `mysql` resolve inside the Compose network, not on Windows. Do not print or attach private environment files. Run short exploratory probes first; repeated inference can consume CPU and cloud credits.

The report includes source commit/dirty state, model, per-stage failures, p50/p95, first request and later-request median. A first request is not necessarily a cold model load. Percentiles exclude failures, which must be reported separately. Missing audio means STT is explicitly skipped. These sequential probes do not measure microphone capture, concurrent capacity or the complete browser journey.

For end-to-end acceptance, measure from the end of speech to final editable transcript, from submission to review-ready result, and from confirmation to saved receipt. Measure voice reply time separately. Use the same audio, hardware, language, model and background load when comparing changes. Keep cold and warm results separate. Collect at least 30 successful samples per intended cohort plus all failures, and retain outliers.

## Optimization decisions

- English dictation batches audio frames already queued behind a slow request. No samples are dropped. A regression test verifies three queued frames are sent in one request, removing two serial round trips in that backlog case. This is not a measured microphone latency improvement.
- Simple supported CRM commands use deterministic planning; complex/ambiguous requests retain model planning and clarification.
- Keep persistent speech/TTS processes and a small resident Ollama model. Increase model size only when held-out accuracy gains justify additional memory and latency.
- Keep English instant and accurate Whisper modes explicit. Keep Malay experimental until measured accuracy is acceptable. Never trade reliable names, negation, numbers or confirmation for a faster-looking response.
- Do not add inference calls for UI helpers: the playbook, correction preview and transcript lens operate in the browser.

## Cost evidence before AWS launch

Record compute hours, instance architecture/memory, model storage, database/recording growth, public IP, data transfer, registry, backups and monitoring costs from the chosen region's estimate. Verify Free-plan instance eligibility in the account. Credit is a finite balance, not a monthly allowance or a guarantee of hosting duration.

Start with one demo instance and synthetic records. Do not provision managed databases, load balancers, NAT gateways or paid model endpoints just to complete a tutorial. Add services when a measured requirement justifies them. Set billing notifications and review usage; notifications are not a spending cap. Plan how to stop the demo and remove unwanted resources while preserving required backups.

## Release evidence to retain

Record source fingerprint, frozen install, complete tests/build results, dependency audit date, image digests and scans, browser acceptance, physical microphone results, backup restore result and host configuration. No single passing test suite certifies deployment readiness. See `RELEASE_PLAN_2026-11-26.md` for the ordered gates.
