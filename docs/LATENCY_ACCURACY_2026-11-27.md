# Latency and accuracy comparison — 27 November 2026

Measured 30 sequential requests per run against the isolated voice-acceptance deployment. Both runs used the exact synthetic English WAV (SHA-256 `75d1e1efd848ccc2a6284f9afd3786fd1ca88a0645c1db031f45ee8ceafcfd63`), tiny Whisper CPU/int8/beam 1 and the same reference. All drafts were rejected; no CRM writes were confirmed. Timing includes HTTP, recording storage and database work, but excludes microphone capture, UI and human review. Model residency and host load may affect sequential before/after measurements.

| Metric | Baseline | Optimized |
|---|---:|---:|
| Transcription p50 | 549 ms | 461 ms |
| Transcription p95 | 722 ms | 551 ms |
| Audio conversion p50 / p95 | 83 / 112 ms | 17 / 22 ms |
| Proposal preparation p50 / p95 | 15 / 23 ms | 13 / 16 ms |
| Request failures | 0/30 | 0/30 |
| Mean WER | 25% | 25% |
| Exact contact-name recognition | 0/30 | 0/30 |
| Expected note action from corrected reference | 30/30 | 30/30 |

Transcription is the slowest stage; proposal preparation is already small for this deterministic command. Proposal preparation uses a fixed human-corrected reference to isolate it from recognition errors. It is not a correctness result for planning from the raw transcript. Repeating one clip establishes timing repeatability, not 30 independent accuracy examples or p95 across users.

Optimization: decode/resample bounded uncompressed WAVs with installed PyAV in-process instead of launching FFmpeg. Native mono 16 kHz PCM keeps its direct NumPy path. Other formats and decode failures retain FFmpeg fallback. Input over 120 seconds is rejected. No new dependency, model or paid API call was introduced. An offline check inside the disposable speech container verified 16/22.05/48 kHz WAV input avoids FFmpeg and overlong WAV is rejected. The decoded transcripts remained identical across all recorded repetitions. Inference remains the largest stage after removing conversion overhead.

An initial candidate using faster-whisper's decoder hit an installed PyAV API incompatibility and silently fell back. Its timing was discarded as optimization evidence. The final candidate directly uses PyAV's supported resampler; mocked subprocess checks prove the fast path actually runs.

Accuracy gap: the clip's name “Maya Chen” was recognized as “from a chain.” Review/correction and contact disambiguation remain essential. Next accuracy work needs diverse consented CRM speech with names, numbers, negation, accents and noise, plus held-out comparison of model configurations. Do not trade recognition quality for another small latency gain or claim the name problem is resolved.

Reproduce with the isolated stack prepared by `scripts/prepare-voice-acceptance.mjs`, its synthetic WAV, and `node scripts/benchmark-voice-workflow.mjs`. Reports are ignored at `training/reports/voice-acceptance/latency-baseline.json` and `latency-optimized.json`. The candidate was applied only to the disposable speech container. It is in source but still needs image rebuilding/rescanning and broader audio regression before replacing staging/production speech. Existing image-security results predate this source change.
