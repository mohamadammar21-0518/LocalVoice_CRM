# Colab candidate local acceptance check

The `run-20261102-130645.zip` Whisper-tiny candidate was converted to CTranslate2 int8 and tested through an isolated copy of the existing speech-service image on local CPU. The application configuration was not changed.

## Accuracy

Both services processed the exact 60 public FLEURS recordings used in the Colab test: 30 English and 30 Malay. Audio was restored from the pinned dataset revision and checked against the exported SHA-256 hashes. Lowercasing, punctuation removal and whitespace normalization match the Colab evaluator.

| Language | Current CPU service WER | Candidate CPU service WER | Word errors |
|---|---:|---:|---|
| English | 15.97% | 16.42% | 107 → 110 / 670 words |
| Malay | 63.74% | 55.82% | 378 → 331 / 593 words |

Each run completed with zero request errors. The candidate improved Malay but slightly worsened English. It is **not promoted**: English failed the non-regression criterion, and Malay still has a high error rate. These small archive-prefix read-speech samples do not establish production accuracy, contact disambiguation or CRM write safety. No entity labels were supplied; cohort entity scores in the raw evaluator output are not measurements.

The first baseline overlapped with converter installation. A repeat after conversion finished measured English WER 15.97% and Malay WER 63.58% (one fewer word error). Use this repeat for timing: current service p50/p95 **590/2,768 ms**, candidate **623/907 ms**. These sequential single-run request timings are exploratory, not sustained-load or microphone-to-CRM latency. The candidate did not improve median latency; it reduced the observed tail in this sample.

## Artifacts and reproducibility

- Candidate model: `models/whisper-colab-20261102-int8/` (ignored by Git).
- Imported merged model and reports: `training/runs/colab-20261102-130645/` (ignored by Git).
- `archive-sha256.txt` identifies the input archive; `conversion.json` records converted-file hashes.
- `local-baseline.json` and `local-candidate.json` contain complete per-recording results.
- `local-baseline-repeat.json` contains the baseline repeat without installation work running.
- Restore test audio with `python training/restore_colab_test_audio.py training/runs/colab-20261102-130645`.
- Evaluator flags: `--public-fleurs --normalize-punctuation`.
- Converter environment: Transformers 4.57.1, CTranslate2 4.8.2, PyTorch 2.14.1, tokenizers 0.22.2. It is separate from the running speech environment.

Conversion command (run using the isolated converter environment):

```text
python -m ctranslate2.converters.transformers --model training/runs/colab-20261102-130645/merged --output_dir models/whisper-colab-20261102-int8 --copy_files tokenizer.json preprocessor_config.json --quantization int8
```

The candidate container used the existing `localvoice-staging-speech` image, no external network, no exposed port, a read-only model mount, CPU/int8 inference and beam size 1. Its generated service token was never printed. It was used only for evaluation.

Next training work should use broader training and validation data, select settings on validation data, and reserve a fresh test set for final acceptance. Do not repeatedly tune on these 60 known test examples. Microphone/noise and CRM-specific acceptance tests remain necessary.
