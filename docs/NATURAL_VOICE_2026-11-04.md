# Natural speech and template voice actions

## Changes

- Dictation requests browser automatic gain control, mono capture, noise suppression and echo cancellation. Browser support and hardware determine actual processing; clipped or inaudible audio cannot be reliably reconstructed.
- Both endpoint detectors accept quieter speech. Quiet/soft-ending and isolated-click regression tests pass. Increased sensitivity needs real microphone/noise validation.
- Dictation and live calls offer **Give me more time between words**, waiting 1.5 seconds before ending an utterance. Leave it off for the existing faster endpoint.
- **Suggest clearer wording** is an optional model call. Original text stays visible. Accepting the suggestion invalidates the old proposal and requires a new review. It never automatically saves a change.
- Both modes can select a local Studio workspace/object. Schema-based planning supports read/create/update/delete. It reuses Studio permissions, persistent proposals, record-version checks and retry-safe confirmation. Deletes require the deletion-specific phrase and correct review ID. Bulk changes and ambiguous records are refused.

## Usage

1. Create a local workspace in Templates & Studio.
2. In Voice, expand **CRM template commands**, choose a workspace and object. Optionally select an exact record.
3. Speak or type a request, then review the target and fields before confirming.
4. For live calls, choose the workspace/object before connecting. After the complete readback, say **confirm change** or **confirm delete**. “Yes” alone does not approve a change.
5. Enable longer pauses if you need time between words. Use Accurate (Whisper) and inspect/correct the transcript when English live dictation misses a name.

Basic contacts mode retains its notes/follow-up capabilities. Generic CRUD applies to local Studio template records, not every basic-contact or external-provider operation. Remote Studio workspaces cannot bypass dedicated integration modes.

## Verification and limits

- 186 server tests passed, followed by the added Studio live-call confirmation test passing (187 total across verified runs). One optional HubSpot health test skipped.
- 58 client tests passed, including quiet-speech tests.
- Real local qwen2.5-coder:1.5b interpreted three imperfect create/update/delete prompts without storage writes. A wording suggestion preserved the fixture's negation and amount. This small synthetic check is not a language-quality benchmark.
- TypeScript and production builds pass. New browser acceptance is in `e2e/studio-voice.spec.ts`, enabled with E2E_MODEL=true on the disposable database.
- Docker was unresponsive during this session, so the new database-backed browser CRUD test remains pending. Adapter tests do not establish that browser result.

No new training or model promotion occurred. Actual Colab GPU execution and held-out English/Malay plus physical-microphone evaluation remain required. Whisper training does not change Vosk's English live decoder. ChatGPT-equivalent accuracy or universal accent/noise coverage is not established.
