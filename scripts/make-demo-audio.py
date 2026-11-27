"""Generate synthetic acceptance audio inside the isolated TTS container."""
import io, json, os, urllib.request, wave
from pathlib import Path
request = urllib.request.Request("http://127.0.0.1:8002/synthesize",
    json.dumps({"text": "Add a note for Maya Chen that the demo budget is approved.", "language": "en"}).encode(),
    {"Content-Type": "application/json", "X-Service-Token": os.environ["VOICE_SERVICE_TOKEN"]})
raw = urllib.request.urlopen(request, timeout=60).read()
with wave.open(io.BytesIO(raw), "rb") as source:
    params = source.getparams()
    frames = source.readframes(source.getnframes())
with wave.open("/tmp/demo-command.wav", "wb") as output:
    output.setparams(params)
    silence = b"\0" * params.framerate * params.nchannels * params.sampwidth
    output.writeframes(silence + frames + silence * 12)
print("Synthetic command written to /tmp/demo-command.wav")
