# System review and next milestone

## Verified in this review

| Area | Result | Scope |
|---|---|---|
| Server regression | 180 passed, one optional HubSpot live check skipped | Auth, owner isolation, proposal safety, streaming, adapters, planner and reliability |
| Client regression | 56 passed | Components, login, PCM, capture and streaming lifecycle |
| TypeScript and production build | Passed | Final UI fix included; dependency annotation warnings only |
| Python regression | 18 passed | Dataset splitting, speech scoring, audio integrity and model promotion gates |
| Planner regression | 11/11 passed | Deterministic path only; p50 1 ms, p95 8 ms; no speech or CRM retrieval |
| Browser acceptance | 2/2 passed | Disposable database: login, contact edit/delete/logout; synthetic microphone, real transcription, explicit correction, reviewed save |
| One browser timing sample | Review 439 ms; save receipt 222 ms | Excludes transcription and human correction; not p95 |
| Authenticated read smoke | 60/60 passed, four concurrent clients, p50 14 ms, p95 33 ms | 30 seconds; not voice or sustained capacity |
| TTS | English and Malay passed | Real audio, authenticated health, anonymous rejection |
| Migration preview | No pending statements, 53 definitions adopted in preview | Disposable existing database; no changes applied |
| Readiness | HTTP 200, ready=true | Disposable app at its external loopback port |
| Production dependency audit | No known advisories | Pinned pnpm audit, production dependencies |
| Existing container images | Zero fixable HIGH/CRITICAL findings in app, speech and TTS | Cached advisory database updated November 2; not a newly rebuilt release image |
| Compose | Base and demo definitions valid | Configuration validation only |

The first restricted test run failed on local HTTP and temporary-file permissions. The properly authorized rerun passed; these were execution-environment failures. Tests do not establish every possible behavior or external-provider acceptance. Salesforce/HubSpot sandbox writes, a real physical microphone, AWS capacity, recovery drills and a fresh fully built release-image scan are not newly certified here.

## Real public speech: speed versus accuracy

Both services received the same 20 existing FLEURS recordings: ten English and ten Malay, with verified audio hashes and punctuation-normalized references. No request failed. These are previously seen, archive-prefix exploratory samples, not a fresh holdout or CRM-specific dataset.

| Runtime | English corpus WER | Malay corpus WER | Request p50 | Request p95 |
|---|---:|---:|---:|---:|
| Isolated demo tiny / CPU int8 | 11.32% | 65.88% | 744 ms | 1,170 ms |
| Actual local small / CPU int8 | 6.13% | 27.49% | 4,237 ms | 5,200 ms |

Native and Docker execution have different resource limits; timing is not a controlled model-only benchmark. Entity accuracy, accents and noise robustness remain unmeasured. The larger model is more accurate on this sample but slower. Neither result supports a reliable Malay claim. The comparison gate correctly rejected promotion: too few samples, Malay WER above the project's initial 20% ceiling, and latency regression. No runtime model was changed.

Ignored evidence: `training/reports/system-review-speech-2026-11-03.json`, `system-review-local-small-2026-11-03.json`, `system-review-model-comparison.json`, browser reports, and `evaluation/latest-report.json`.

## Fixes delivered

- Speech evaluation verifies declared SHA-256, rejects duplicate audio and records identities incorporating audio and reference labels. Old reports without identities cannot silently pass a paired comparison.
- `scripts/compare_speech.py` enforces matched samples/normalization, no inference errors, English/Malay WER and CER non-regression, minimum sample counts, an absolute WER ceiling, a p95 budget and at least one language's WER improvement. It never deploys.
- The second Colab pilot uses 800/80/60 train/validation/test clips per language, seeded hash sampling, test/validation reservation, prior test-sentence exclusions, a lower learning rate and warmup. Python cells parse locally. GPU training and resulting accuracy remain unverified until Colab executes it.
- Editing a transcript now clears the previous saved receipt and timing so a new request cannot appear already saved.

The final voice browser rerun passed the receipt-reset assertion and confirmed the saved note remained in contact history. That run measured 230 ms preparation-to-review and 188 ms confirmation-to-receipt; both remain single samples. Disposable services started for this review were stopped afterward; the normal local and staging applications were left running.

## Comparison with existing projects

This is a feature/workflow comparison of published documentation, not a head-to-head product benchmark or claim that LocalVoice is faster.

| Reference | Published capability | Direction for LocalVoice |
|---|---|---|
| [Twenty](https://twenty.com/releases) | Custom object pages/layouts and workflow execution inspection | Keep templates and inspectable review receipts; defer broad CRM parity |
| [HubSpot call review](https://knowledge.hubspot.com/calling/review-call-recordings-and-transcripts) | Recordings, transcripts, contact context and transcript collaboration | Prioritize a clear transcript-to-record audit trail and correction workflow |
| [WhisperLive](https://github.com/collabora/WhisperLive) | Nearly-live Whisper transcription and partial transcript callbacks | Evaluate a multilingual streaming alternative separately before replacing English Vosk |
| [faster-whisper](https://github.com/SYSTRAN/faster-whisper) | CTranslate2 inference, quantization and published hardware-specific benchmarks | Retain int8 CPU inference and benchmark identical settings; do not transfer upstream GPU throughput claims to this app |

LocalVoice's portfolio focus should be **open-source speech → inspectable CRM proposal → explicit confirmation**, with English/Malay measurements and transparent hardware cost. Broad integration coverage is secondary.

## Ordered plan and completion criteria

1. **Reliability baseline — completed locally in this review.** Keep the regression and browser gates green. Preserve a single app instance until shared live state is implemented and tested.
2. **Accuracy evidence — partially complete.** Existing public recordings now have verified identities; collect consenting microphone recordings with entity labels, English/Malay cohorts and noise conditions. Keep all test examples out of training and tuning.
3. **Colab candidate — prepared, execution pending.** Run the updated notebook on a Colab GPU. Compare base/candidate on its new holdout; reject any language regression. Convert the accepted candidate and run the paired local service gate on at least 30 samples per language. Then run separate CRM entity and physical-microphone acceptance. A successful training loss alone is not completion.
4. **Latency experiment — pending.** Compare tiny/base/small or a new candidate on the same host, threads, beam and audio with cold/warm runs. Measure partial-text delay and speech-end-to-review separately. Keep deterministic commands and avoid unnecessary TTS; evaluate GPU hosting only after this comparison.
5. **Portfolio release — pending.** Build immutable images from the verified source, scan with a refreshed advisory database, run CI, repeat browser acceptance and document exact hardware/model versions. Publish a demo video showing correction, ambiguity and recovery, not just the happy path.
6. **AWS learning deployment — pending user account/region/budget.** One app instance, synthetic contacts, login, trusted HTTPS, private data/speech services, backups and alerts. Establish a monthly budget before provisioning. External CRM write testing remains pending sandbox accounts.

The updated notebook is `training/LocalVoice_Whisper_Colab.ipynb`. This workstation has no connected Colab GPU runtime; no new training job, model promotion or paid resource provisioning occurred in this review.
