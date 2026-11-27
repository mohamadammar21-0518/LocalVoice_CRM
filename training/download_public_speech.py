"""Download a bounded FLEURS test sample; never use this subset for training."""
import csv
import hashlib
import io
import json
from pathlib import Path
import tarfile
import urllib.request


def main():
    root = Path('training/data/fleurs-public-test')
    root.mkdir(parents=True, exist_ok=True)
    revision = json.load(urllib.request.urlopen('https://huggingface.co/api/datasets/google/fleurs', timeout=60))['sha']
    base = f'https://huggingface.co/datasets/google/fleurs/resolve/{revision}/data'
    manifest = []
    for config, language in [('en_us', 'en'), ('ms_my', 'ms')]:
        content = urllib.request.urlopen(f'{base}/{config}/test.tsv', timeout=60).read().decode('utf-8')
        labels = {row[1]: row for row in csv.reader(io.StringIO(content), delimiter='\t')}
        count = 0
        with urllib.request.urlopen(f'{base}/{config}/audio/test.tar.gz', timeout=120) as response:
            with tarfile.open(fileobj=response, mode='r|gz') as archive:
                for member in archive:
                    name = Path(member.name).name
                    if not member.isfile() or name not in labels:
                        continue
                    row = labels[name]
                    if not 4800 <= int(row[5]) <= 480000:
                        continue
                    data = archive.extractfile(member).read()
                    filename = f'{config}-{name}'
                    (root / filename).write_bytes(data)
                    manifest.append(dict(audio=filename, text=row[3], language=language,
                        source='google/fleurs', revision=revision, split='test',
                        license='CC-BY-4.0', sourceId=row[0], sha256=hashlib.sha256(data).hexdigest()))
                    count += 1
                    if count == 10:
                        break
        print(f'{config}: {count} real recordings', flush=True)
    (root / 'test.jsonl').write_text(''.join(json.dumps(row) + '\n' for row in manifest), encoding='utf-8')
    (root / 'ATTRIBUTION.txt').write_text(f'FLEURS, Google. https://huggingface.co/datasets/google/fleurs\nRevision: {revision}\nCC BY 4.0 https://creativecommons.org/licenses/by/4.0/\nFirst 10 eligible archive entries per language; exploratory sample, not representative. Test only.\n', encoding='utf-8')


if __name__ == '__main__':
    main()
