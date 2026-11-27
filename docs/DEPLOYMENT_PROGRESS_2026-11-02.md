# Deployment improvement progress

Implemented: HubSpot OAuth middleware fix and integrated regression; incremental, bounded, shared embedding refreshes with cancellation; corrected speech metrics and quality thresholds; planner wall-clock metrics; browser acceptance; backup/restore/retention drill; read-load smoke; expanded CI; private database networking; reduced service environment exposure; deployment preflight; patched Python dependency pins; narrower TTS dependencies.

A production-only container check found that the bundle imported development-only Vite packages. Static serving is now separate and the Vite module is external to the production bundle. The corrected bundle mounted into the production-only dependency image starts and passes login, session-cookie, authenticated-read and anonymous-rejection checks.

Verified: 134 server tests, 49 client tests, seven speech-evaluator tests, four dataset tests; browser CRM workflow and simulated microphone denial; encrypted recovery with byte comparison and retention cleanup; 60 authenticated reads over 30 seconds with zero failures and 98 ms p95. These are local checks, not deployed capacity guarantees.

The final TTS image built and passed authenticated health, anonymous rejection and English/Malay synthesis. The final speech image and rebuilt final app image are still running in local build sessions. Logs: `training/reports/speech-final-build.log` and `training/reports/app-final-build.log`.

Initial scans: app had no fixable high/critical findings; old speech/TTS images had nine/eight findings. Python and OS patches are prepared, but final rescans are incomplete: scanner database downloads failed repeatedly with timeouts and a protocol error. Do not mark security gates passed until the patched images are scanned.

Public deployment remains incomplete: hosting/domain unchosen, backup encryption key absent from current configuration, real microphone and CRM sandbox acceptance outstanding, Malay accuracy poor, and model-backed planning still slow. The real 20-clip evaluator check correctly rejected Malay against an illustrative 20% WER threshold. The candidate model is not promoted. Shared live state is still single-instance only.

No release tag, push or public deployment was performed. User changes and private model artifacts are preserved. See `DEPLOYMENT_HANDOFF.md` for release requirements.
