"""Authenticated smoke test for an isolated speech or TTS container."""
import argparse
import io
import json
import os
from pathlib import Path
import urllib.error
import urllib.request
import uuid
import wave

p = argparse.ArgumentParser()
p.add_argument('kind', choices=['speech', 'tts'])
p.add_argument('--audio')
args = p.parse_args()
token = os.environ.get('VOICE_SERVICE_TOKEN')
assert token, 'VOICE_SERVICE_TOKEN is required'
origin = 'http://127.0.0.1:' + ('8001' if args.kind == 'speech' else '8002')
try:
    urllib.request.urlopen(origin+'/health', timeout=10)
    raise AssertionError('Anonymous health request was accepted')
except urllib.error.HTTPError as error:
    assert error.code == 401
def call(path, body=None, content_type='application/json'):
    request = urllib.request.Request(origin+path, body, {'X-Service-Token':token, 'Content-Type':content_type})
    return urllib.request.urlopen(request, timeout=120).read()
assert json.loads(call('/health'))['ok']
if args.kind == 'tts':
    for language, text in [('en','Show my open tasks.'), ('ms','Tunjukkan tugasan saya.')]:
        audio = call('/synthesize', json.dumps(dict(text=text, language=language)).encode())
        with wave.open(io.BytesIO(audio)) as wav: assert wav.getnframes() > 0
        print(language, 'synthesis passed')
else:
    assert args.audio, '--audio required for speech'
    boundary = uuid.uuid4().hex
    body = (f'--{boundary}\r\nContent-Disposition: form-data; name="language"\r\n\r\nen\r\n'
            f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="fixture.wav"\r\nContent-Type: audio/wav\r\n\r\n').encode()
    body += Path(args.audio).read_bytes() + f'\r\n--{boundary}--\r\n'.encode()
    result = json.loads(call('/transcribe', body, f'multipart/form-data; boundary={boundary}'))
    assert isinstance(result.get('text'), str) and result['text'].strip()
    print('Multipart transcription passed')
print('PASS: authenticated health, anonymous rejection and real service inference')
