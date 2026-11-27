"""Build the standalone public-data Colab notebook (no repository credentials)."""
import json
from pathlib import Path

cells = []
def md(text):
    cells.append(dict(cell_type='markdown', metadata={}, source=text.splitlines(True)))
def code(text):
    cells.append(dict(cell_type='code', metadata={}, execution_count=None, outputs=[], source=text.splitlines(True)))

md('''# LocalVoice: English/Malay Whisper candidate
Upload this notebook to https://colab.research.google.com/ and select **Runtime → Change runtime type → GPU**, then run cells in order.

This standalone experiment uses public [Google FLEURS](https://huggingface.co/datasets/google/fleurs) data (CC BY 4.0). It does not access CRM records or change your application. Defaults: multilingual Whisper **tiny**, 800 training, 80 validation and 60 test recordings per language, two epochs. This is a second pilot, not a production-quality guarantee. Deterministic hash sampling replaces archive-prefix selection. Previously inspected test sentence IDs are excluded. Official splits are preserved; duplicate audio and sentence IDs are excluded across splits. No speaker identity is invented.

Colab GPU availability and runtime duration vary: https://research.google.com/colaboratory/faq.html . Download the final ZIP before your runtime ends. Training checkpoints remain on ephemeral Colab storage unless you explicitly copy them elsewhere. No Drive mount or paid service is required by this notebook.
''')
code('''import subprocess, sys
subprocess.run([sys.executable, '-m', 'pip', 'install', '-q',
    'transformers==4.57.1', 'peft==0.17.1', 'accelerate==1.10.1',
    'soundfile==0.13.1', 'librosa==0.11.0', 'jiwer==4.0.0'], check=True)
# Preserve Colab's CUDA-compatible PyTorch installation.
import torch
assert torch.cuda.is_available(), 'Choose a GPU runtime before continuing.'
print(torch.__version__, torch.cuda.get_device_name(0))
''')
code('''import csv, io, json, hashlib, tarfile, urllib.request, random, time, re, unicodedata
from pathlib import Path
from huggingface_hub import HfApi
from transformers import set_seed
set_seed(42)
MODEL = 'openai/whisper-tiny'
MODEL_REVISION = HfApi().model_info(MODEL).sha
DATA_REVISION = HfApi().dataset_info('google/fleurs').sha
LIMITS = {'test': 60, 'validation': 80, 'train': 800}
EPOCHS = 2
# Public sentence IDs inspected in the 2026-11-02 pilot; never reuse for tuning.
EXCLUDED_SENTENCES = set(["1904","1675","1950","1728","1972","1938","1876","1914","1846","1806","1776","1729","1855","1919","1802","1711","1685","1992","2005","1982","1674","1952","1752","1749","1705","1662","1790","1858","1789","1697","1920","1677","1977","1918","1795","1830","1960","1761","1877","1791","1771","1708","1800","1747","1826","1994","1754","1828","1717","1908","1773","1833","1696","1923","1759","1849","1745"])
ROOT = Path('/content/localvoice-fleurs')
ROOT.mkdir(exist_ok=True)
RUN = ROOT / time.strftime('run-%Y%m%d-%H%M%S')
RUN.mkdir(exist_ok=False)
splits = {s: [] for s in LIMITS}
seen_audio, seen_sentence = {}, {}
base = f'https://huggingface.co/datasets/google/fleurs/resolve/{DATA_REVISION}/data'
# Reserve test/validation first; sample metadata before streaming archives.
for split, count in LIMITS.items():
    upstream = 'dev' if split == 'validation' else split
    for config, language in [('en_us', 'en'), ('ms_my', 'ms')]:
        with urllib.request.urlopen(f'{base}/{config}/{upstream}.tsv', timeout=120) as r:
            labels = {r[1]: r for r in csv.reader(io.StringIO(r.read().decode()), delimiter='\\t')}
        eligible = [r for r in labels.values() if 4800 <= int(r[5]) <= 480000
            and r[0] not in EXCLUDED_SENTENCES
            and (r[0] not in seen_sentence or seen_sentence[r[0]] == split)]
        eligible.sort(key=lambda r: hashlib.sha256(f'42:{config}:{split}:{r[1]}'.encode()).hexdigest())
        wanted = {r[1] for r in eligible[:count]}
        assert len(wanted) == count, 'Not enough independent eligible recordings'
        chosen = 0
        with urllib.request.urlopen(f'{base}/{config}/audio/{upstream}.tar.gz', timeout=180) as response:
            with tarfile.open(fileobj=response, mode='r|gz') as archive:
                for member in archive:
                    name = Path(member.name).name
                    if not member.isfile() or name not in wanted: continue
                    row = labels[name]
                    if not 4800 <= int(row[5]) <= 480000: continue
                    raw = archive.extractfile(member).read()
                    digest = hashlib.sha256(raw).hexdigest()
                    # IDs identify parallel sentences across languages too.
                    if digest in seen_audio: continue
                    if row[0] in seen_sentence and seen_sentence[row[0]] != split: continue
                    seen_audio[digest] = split
                    seen_sentence[row[0]] = split
                    audio = ROOT / f'{config}-{upstream}-{name}'
                    audio.write_bytes(raw)
                    splits[split].append(dict(audio=str(audio), text=row[3], language=language,
                        sentenceId=row[0], sha256=digest, split=split))
                    chosen += 1
                    if chosen == count: break
        assert chosen == count, (split, config, chosen)
        print(split, config, chosen, flush=True)
for split, rows in splits.items():
    (RUN / f'{split}-manifest.json').write_text(json.dumps(rows, indent=2))
(RUN / 'provenance.json').write_text(json.dumps(dict(model=MODEL, modelRevision=MODEL_REVISION,
    dataset='google/fleurs', datasetRevision=DATA_REVISION, license='CC-BY-4.0',
    attribution='Google FLEURS https://huggingface.co/datasets/google/fleurs',
    selection='Seeded hash sample of eligible metadata; old test sentence IDs excluded',
    excludedSentenceIds=sorted(EXCLUDED_SENTENCES),
    limits=LIMITS, seed=42, epochs=EPOCHS), indent=2))
''')
md('''## CRM speech supplement
Generate fictional English and Malay CRM requests locally in Colab with eSpeak NG. These synthetic recordings supplement human public training speech. Validation and test remain human FLEURS recordings. Evaluate separately on consented human CRM requests before using the candidate for dictation.
''')
code('''import itertools, shutil
if not shutil.which('espeak-ng'):
    subprocess.run(['apt-get', '-qq', 'update'], check=True)
    subprocess.run(['apt-get', '-qq', 'install', '-y', 'espeak-ng'], check=True)
patterns = {
    'en': ['Add a note for {name} about the renewal.', 'Change the owner of the deal to {name}.',
           'Find the contact named {name}.', 'Schedule a follow up with {name} tomorrow.',
           'Cancel the change to the record for {name}.', 'Which contact named {name} did you mean?'],
    'ms': ['Tambah nota untuk {name} tentang pembaharuan kontrak.', 'Tukar pemilik urus niaga kepada {name}.',
           'Cari kenalan bernama {name}.', 'Jadualkan panggilan susulan dengan {name} esok.',
           'Batalkan perubahan pada rekod {name}.', 'Kenalan bernama {name} yang mana satu?']}
supplement = []
for lang, phrases in patterns.items():
    for i, (phrase, name) in enumerate(itertools.product(phrases, ['Maya Chen', 'Amir Hassan', 'Sara Tan', 'Daniel Lee'])):
        text = phrase.format(name=name)
        path = RUN.parent / f'{RUN.name}-crm-{lang}-{i}.wav'
        voice = 'en-us' if lang == 'en' else 'ms'
        subprocess.run(['espeak-ng', '-v', voice, '-s', str([140, 160, 180][i % 3]),
                        '-w', str(path), text], check=True)
        supplement.append(dict(audio=str(path), text=text, language=lang, source='synthetic-crm',
                               split='train', sha256=hashlib.sha256(path.read_bytes()).hexdigest()))
assert len({r['sha256'] for r in supplement}) == len(supplement)
assert all(r['sha256'] not in seen_audio for r in supplement)
splits['train'].extend(supplement)
(RUN/'train-manifest.json').write_text(json.dumps(splits['train'], indent=2))
provenance = json.loads((RUN/'provenance.json').read_text())
provenance['crmSupplement'] = dict(count=len(supplement), scope='train only', engine=
    subprocess.check_output(['espeak-ng', '--version'], text=True).strip())
(RUN/'provenance.json').write_text(json.dumps(provenance, indent=2))
print('Synthetic CRM training clips:', len(supplement))
''')
md('''## Baseline and training
The baseline and candidate below use the same held-out recordings, decoding settings and text normalization. Reported GPU decoding latency is **not comparable** to the local CPU service benchmark. Checkpoints are selected using validation loss only; test data never goes into the trainer.
''')
code('''import librosa
from transformers import WhisperProcessor, WhisperForConditionalGeneration, Seq2SeqTrainer, Seq2SeqTrainingArguments
from peft import LoraConfig, get_peft_model
from jiwer import wer, cer
processor = WhisperProcessor.from_pretrained(MODEL, revision=MODEL_REVISION)
model = WhisperForConditionalGeneration.from_pretrained(MODEL, revision=MODEL_REVISION).cuda()
model.generation_config.forced_decoder_ids = None
def normalize(text):
    return ' '.join(''.join(' ' if unicodedata.category(c).startswith('P') else c for c in text.lower()).split())
def evaluate(current, name):
    current.eval()
    results = []
    with torch.inference_mode():
        for row in splits['test']:
            audio, _ = librosa.load(row['audio'], sr=16000, mono=True)
            features = processor(audio, sampling_rate=16000, return_tensors='pt').input_features.cuda()
            torch.cuda.synchronize(); started = time.perf_counter()
            ids = current.generate(input_features=features, language='malay' if row['language']=='ms' else 'english',
                task='transcribe', num_beams=1, do_sample=False, max_new_tokens=440)
            torch.cuda.synchronize()
            results.append(dict(language=row['language'], sha256=row['sha256'], reference=normalize(row['text']),
                hypothesis=normalize(processor.batch_decode(ids, skip_special_tokens=True)[0]),
                latencyMs=1000*(time.perf_counter()-started)))
    report = {'results': results, 'byLanguage': {}}
    for lang in ['en', 'ms']:
        rows = [r for r in results if r['language']==lang]
        refs, hyps = [r['reference'] for r in rows], [r['hypothesis'] for r in rows]
        times = sorted(r['latencyMs'] for r in rows)
        report['byLanguage'][lang] = dict(wer=wer(refs, hyps), cer=cer(refs, hyps), cases=len(rows),
            p50Ms=times[(len(times)-1)//2], p95Ms=times[min(len(times)-1, __import__('math').ceil(.95*len(times))-1)])
    (RUN / f'{name}.json').write_text(json.dumps(report, indent=2))
    print(name, report['byLanguage'])
    return report
baseline = evaluate(model, 'baseline')
''')
code('''def encode(row):
    audio, _ = librosa.load(row['audio'], sr=16000, mono=True)
    processor.tokenizer.set_prefix_tokens(language='malay' if row['language']=='ms' else 'english', task='transcribe')
    labels = processor.tokenizer(row['text']).input_ids
    assert len(labels) <= 440, 'Transcript exceeds decoder budget'
    return dict(input_features=processor.feature_extractor(audio, sampling_rate=16000).input_features[0], labels=labels)
train_rows = [encode(row) for row in splits['train']]
validation_rows = [encode(row) for row in splits['validation']]
def collate(rows):
    batch = processor.feature_extractor.pad([{'input_features':r['input_features']} for r in rows], return_tensors='pt')
    labels = processor.tokenizer.pad([{'input_ids':r['labels']} for r in rows], return_tensors='pt')
    masked = labels.input_ids.masked_fill(labels.attention_mask.ne(1), -100)
    if (masked[:,0] == model.config.decoder_start_token_id).all(): masked = masked[:,1:]
    batch['labels'] = masked
    return batch
model.config.use_cache = False
model = get_peft_model(model, LoraConfig(r=8, lora_alpha=16, target_modules=['q_proj','v_proj'], lora_dropout=.05))
model.print_trainable_parameters()
args = Seq2SeqTrainingArguments(output_dir=str(RUN/'checkpoints'),
    per_device_train_batch_size=2, per_device_eval_batch_size=2, gradient_accumulation_steps=4,
    learning_rate=5e-5, warmup_ratio=.1, num_train_epochs=EPOCHS, eval_strategy='epoch', save_strategy='epoch',
    load_best_model_at_end=True, metric_for_best_model='eval_loss', greater_is_better=False,
    save_total_limit=2, remove_unused_columns=False, label_names=['labels'],
    report_to='none', seed=42, data_seed=42, logging_steps=10, fp16=True)
trainer = Seq2SeqTrainer(model=model, args=args, train_dataset=train_rows,
    eval_dataset=validation_rows, data_collator=collate)
trainer.train()
trainer.save_model(str(RUN/'adapter'))
processor.save_pretrained(RUN/'adapter')
model = model.merge_and_unload()
model.config.use_cache = True
candidate = evaluate(model, 'candidate')
model.save_pretrained(RUN/'merged', safe_serialization=True)
processor.save_pretrained(RUN/'merged')
comparison = {lang: dict(baselineWER=baseline['byLanguage'][lang]['wer'],
    candidateWER=candidate['byLanguage'][lang]['wer']) for lang in ['en','ms']}
comparison['nextStep'] = 'Review accuracy in BOTH languages; convert and benchmark in a separate local speech service. No automatic deployment.'
comparison['screenPassed'] = all(candidate['byLanguage'][lang]['wer'] <= baseline['byLanguage'][lang]['wer']
    and candidate['byLanguage'][lang]['cer'] <= baseline['byLanguage'][lang]['cer'] for lang in ['en','ms'])
comparison['screenScope'] = 'Non-regression only; local service accuracy and latency gates are still mandatory.'
(RUN/'comparison.json').write_text(json.dumps(comparison, indent=2))
print(json.dumps(comparison, indent=2))
''')
md('''## Download the candidate and reports
The ZIP contains the adapter, merged model, exact package versions, manifests, attribution and reports; it excludes audio and intermediate checkpoints. Keep the ZIP for review. A lower test WER on this small read-speech sample does not establish CRM safety, noisy-microphone accuracy or a deployment-ready model. Do not repeatedly tune against these test examples. Conversion to CTranslate2 and local acceptance testing remain separate steps.
''')
code('''import zipfile
(RUN/'packages.txt').write_text(subprocess.check_output([sys.executable,'-m','pip','freeze'], text=True))
archive_path = ROOT / f'{RUN.name}.zip'
with zipfile.ZipFile(archive_path, 'w', zipfile.ZIP_DEFLATED) as archive:
    for path in RUN.rglob('*'):
        if path.is_file() and 'checkpoints' not in path.relative_to(RUN).parts:
            archive.write(path, path.relative_to(RUN))
print(archive_path)
from google.colab import files
files.download(str(archive_path))
''')

notebook = dict(nbformat=4, nbformat_minor=5, metadata=dict(
    accelerator='GPU', kernelspec=dict(display_name='Python 3', language='python', name='python3'),
    language_info=dict(name='python'), colab=dict(name='LocalVoice_Whisper_Colab.ipynb')), cells=cells)
for i, cell in enumerate(cells): cell['id'] = f'localvoice-{i:02d}'
Path(__file__).with_name('LocalVoice_Whisper_Colab.ipynb').write_text(json.dumps(notebook, indent=2), encoding='utf-8')
