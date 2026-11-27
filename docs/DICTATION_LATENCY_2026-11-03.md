# Dictation and call latency changes

English live preview now starts PCM capture and MediaRecorder together before waiting for the server decoder. Its bounded queue preserves opening audio during initialization. Successful finalization reuses the live transcript; initialization failure, queue overflow, and streaming failure retain the complete-recording Whisper fallback. Accurate mode and Malay dictation still use Whisper after Stop.

Call frames are submitted every 200 ms instead of 300 ms. Silence endpoint detection is 700 ms for English and 900 ms for Malay instead of 1000 ms. A short opening speech chunk (up to 90 characters) precedes larger prefetched chunks. The microphone remains open across turns and speech interruption remains enabled. Reviewed CRM write confirmation is unchanged.

Contact vocabulary correction runs once on the final streaming transcript instead of every provisional frame. Interim text can therefore change on finalization.

Regression coverage includes buffering opening audio during delayed initialization, frame ordering, failure fallback, cancellation, late initialization cleanup, sample-rate conversion, and continuous microphone capture. These are software checks, not measured end-to-end latency improvements. Physical microphone, accent, noise, echo and conversational pause acceptance remain necessary. Shorter silence thresholds may split hesitant speech; test before lowering them further. This is not a claim of Siri-equivalent accuracy, wake-word detection, or responsiveness.
