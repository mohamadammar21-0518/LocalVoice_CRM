# Public speech baseline — 2026-11-02

Evaluated the running staging speech service with 20 real FLEURS recordings: 10 English (`en_us`) and 10 Malay (`ms_my`). All requests succeeded.

| Metric | Result |
|---|---:|
| English corpus WER | 19.14% |
| Malay corpus WER | 69.23% |
| Overall corpus WER | 44.12% |
| Overall corpus CER | 18.86% |
| Request p50 | 804 ms |
| Request p95 | 1,537 ms |

Source: [Google FLEURS](https://huggingface.co/datasets/google/fleurs), CC BY 4.0. The ignored local dataset includes exact revision, audio hashes and attribution. Selection is the first ten eligible archive entries per language, not a random representative sample. Text normalization currently lowercases and normalizes whitespace; punctuation differences count as errors. Latency is internal service request time, not microphone-to-CRM latency. No entity labels were supplied, so entity accuracy is unmeasured.

Local artifacts:
- `training/data/fleurs-public-test/test.jsonl`
- `training/data/fleurs-public-test/ATTRIBUTION.txt`
- `training/reports/fleurs-baseline-2026-11-02.json`

The existing command regression evaluation passed 10/11 cases. This is separate from speech evaluation and is not a public CRM benchmark. Dataset preparation unit tests passed 4/4.

No model was trained or deployed. This machine reports CUDA unavailable; PEFT, datasets and librosa are absent from the current Python environment. Full training remains pending a suitable separate environment and disjoint official training/validation data. The downloaded test samples must never enter training. Public read-speech data cannot establish CRM action correctness or real microphone acceptance.

Reproduce the download with `python training/download_public_speech.py`; the manifest records the resolved dataset revision. Evaluate using `scripts/evaluate_speech.py --public-fleurs` against an authenticated speech service. Keep the service token in the environment.
