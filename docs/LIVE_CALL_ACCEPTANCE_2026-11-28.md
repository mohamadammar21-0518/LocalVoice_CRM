# Live-call improvements and acceptance — 28 November 2026

Implemented explicit call phases (connecting, listening, transcription, planning, voice preparation, speaking, pending review and ended), collapsed active-call setup, a bounded conversation log, preserved conversation on disconnect, and manual reconnect without replaying pending writes. Empty recognition returns to listening. A stale response cannot replace the current review card after newer speech starts. Muting interrupts playback and invalidates the completed-readback marker.

Pending changes distinguish incomplete readback from ready-for-decision. A typed correction field supports exact names and revised requests; it rejects approval/control phrases and submits a new request without a reviewed-ID token. Spoken confirmations still require the server's existing exact-readback checks. No speech model was trained or promoted by this UI change.

Timing details show latest turn detection-to-transcript (including decoder finalization/upload), request-to-response, response-to-first-audio scheduling, turn-to-first-audio scheduling and synchronous playback-stop command time where available. Typed corrections are not labeled as transcription samples. These are local individual browser observations, not hardware audio output measurements or p50/p95. No measured live-call latency improvement is claimed.

Validation:

- 72 client tests passed, including live-call interruption, readback gating, low-confidence approval converted to repeat, stale-response suppression, empty recognition, disconnect cleanup/preserved conversation, typed correction and typed-approval rejection.
- 15 server call/Studio tests passed, covering exact review IDs, cancelled/stale proposals, duplicate confirmation and deletion-specific controls.
- TypeScript and the production image build passed.
- Real-service browser fixture passed in 17.6 seconds (19.3 seconds including runner): synthetic microphone through real speech/TTS, conversation updates, mute/unmute, typed exact-name correction preparing a pending change, no notes saved before confirmation or after hang-up, timing display and preserved conversation. Evidence: ignored `training/reports/live-call-browser-final.log`, client/server/type/build logs and Playwright artifacts.

The browser run did not establish physical-headset echo/barge-in quality, accents/noise/loudness accuracy, browser voice-approval persistence, or a distribution of live-call response times. The synthetic clip still has name-recognition errors and required correction. Server/unit safety tests and browser pipeline acceptance cover different layers; neither substitutes for those physical acceptance checks. External CRM sandbox writes were not tested.
