"""Restore only the pinned, hash-verified public test audio in a Colab run."""
import hashlib
import json
from pathlib import Path
import sys
import tarfile
import urllib.request

root = Path(sys.argv[1]).resolve()
provenance = json.loads((root / 'provenance.json').read_text())
rows = json.loads((root / 'test-manifest.json').read_text())
assert provenance['dataset'] == 'google/fleurs'
revision = provenance['datasetRevision']
assert len(revision) == 40 and all(c in '0123456789abcdef' for c in revision)
output = root / 'test-audio'
output.mkdir(exist_ok=True)
manifest = []
for config, language in [('en_us', 'en'), ('ms_my', 'ms')]:
    expected = {r['sha256']: r for r in rows if r['language'] == language}
    url = f'https://huggingface.co/datasets/google/fleurs/resolve/{revision}/data/{config}/audio/test.tar.gz'
    with urllib.request.urlopen(url, timeout=180) as response:
        with tarfile.open(fileobj=response, mode='r|gz') as archive:
            for member in archive:
                if not member.isfile() or member.size > 2000000: continue
                audio = archive.extractfile(member).read()
                digest = hashlib.sha256(audio).hexdigest()
                if digest not in expected: continue
                row = expected.pop(digest)
                filename = digest + '.wav'
                (output / filename).write_bytes(audio)
                manifest.append(dict(audio=filename, text=row['text'], language=language,
                    sha256=digest, source='google/fleurs', revision=revision,
                    license='CC-BY-4.0', split='test'))
                if not expected: break
    assert not expected, f'Missing {len(expected)} recordings for {language}'
    print(language, 'restored and hash verified', flush=True)
(output / 'test.jsonl').write_text(''.join(json.dumps(r)+'\n' for r in manifest), encoding='utf-8')
