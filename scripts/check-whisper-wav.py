"""Run inside the speech image: verify bounded WAV fast paths without inference."""
import io
import wave
from types import SimpleNamespace
from unittest.mock import patch
import numpy as np
from fastapi import HTTPException
import whisper_server as service

def wav(rate, seconds):
    data = io.BytesIO()
    with wave.open(data, "wb") as output:
        output.setnchannels(1)
        output.setsampwidth(2)
        output.setframerate(rate)
        output.writeframes(np.zeros(rate * seconds, dtype=np.int16).tobytes())
    return data.getvalue()

class Model:
    def transcribe(self, audio, **kwargs):
        assert audio.dtype == np.float32
        assert abs(len(audio) - 16000) < 64
        return iter([]), SimpleNamespace(language="en", language_probability=1.0)

with patch.object(service, "model", Model()), patch.object(service.subprocess, "run", side_effect=AssertionError("Unexpected ffmpeg process")):
    for rate in (16000, 22050, 48000):
        service.transcribe_audio(0, wav(rate, 1), ".wav", "en", None)
    try:
        service.transcribe_audio(0, wav(16000, 121), ".wav", "en", None)
        raise AssertionError("Overlong WAV accepted")
    except HTTPException as error:
        assert error.status_code == 400
print("WAV native/resampling fast paths and duration bound passed")
