# Bottom-to-top project review — 2026-11-02

## Judgment

The local CRM has a passing automated foundation and working staged CRUD/authentication flows. It is not yet verified for unrestricted public deployment. A reproducible HubSpot OAuth routing defect, slow model-backed planning, weak Malay recognition, and incomplete production acceptance remain. This review did not deploy a model, change running app configuration, or fix application code.

## Checks executed in this review

| Layer | Evidence |
|---|---|
| Dependency consistency | pnpm 10.18.0 frozen-lockfile offline install passed against the existing cache; lifecycle scripts explicitly skipped. This is not a new-machine install. |
| Type safety | TypeScript check passed. |
| Backend | 131 tests passed; one optional HubSpot live-health test skipped. |
| Frontend | 49 component/unit tests passed across six files. |
| Training preparation | Four Python dataset tests passed. |
| Build | Production client/server build passed. Main JS 487.97 kB, 149.02 kB gzip; Studio chunk 144.72 kB. Non-blocking Zod PURE annotation warnings. |
| Dependency audit | Current production dependency audit: no known vulnerabilities. No new container-image or Python-dependency scan was executed in this review. |
| New database | Disposable MySQL 8.4: 53 migration statements applied; second application zero; preview zero required. Database removed afterward. |
| New build API | Newly built app on a separate loopback port and disposable database passed login, session cookie, authenticated CRM read and anonymous rejection. Process stopped afterward. |
| Existing staging | Static page/security headers, readiness, login/cookie flags, unauthenticated voice rejection, foreign-origin mutation rejection and ten concurrent authenticated reads passed. |
| Staging components | Temporary user isolation, contacts create/read/edit/delete, notes, tasks create/edit/complete/reopen, cascading cleanup, sign-out/session revocation passed. Test account and records removed. |
| Studio/MySQL | Existing image passed concurrent idempotency, persisted versions, rollback, isolation, training privacy/consent and soft deletion. Fixtures removed. |
| Voice round trip | Synthetic English TTS→STT passed (5,326 ms synthesis, 2,470 ms transcription during other checks). These are not clean performance measurements or real-microphone acceptance. |
| Planner | 11/11 regression cases passed. Compound lookup/note/follow-up request took 20,366 ms; ten deterministic fast paths report 0 ms model time. The reported median therefore does not describe end-to-end voice latency. |
| Operations preview | Existing staging migration preview requires zero statements. Retention preview found zero expired recordings/orphans; no retention deletion performed. |
| Compose | All three Compose files validate with explicit placeholder variables. Initial invocation without required variables failed as expected. |

Existing-image staging checks and freshly built source API checks are distinct. The full staging image was not rebuilt/redeployed in this review. TLS certificate verification was disabled only within commands targeting the existing local self-signed staging endpoint; that does not verify trusted public TLS.

## Prioritized findings

### 1. Fix HubSpot OAuth routing before using the integration

`server/_core/security.ts:33` exempts only the Salesforce GET callback from cross-site blocking. HubSpot registers `/api/hubspot/callback`, but a browser-style GET with `Sec-Fetch-Site: cross-site` returns **403 Origin is not allowed** before its state-validation handler executes. The equivalent empty Salesforce callback reaches its handler and returns 400 for missing state. No authorization code or external CRM write was used in this reproduction.

Add the exact HubSpot GET callback to the exception while retaining host checks and the callback's state-cookie, owner/session, expiry and one-time-use checks. Add an integrated HTTP regression test with the security middleware mounted; existing HubSpot tests invoke the handler directly and miss this failure. Do not broaden the exception to arbitrary API paths or mutation methods.

### 2. Improve measured voice/planner quality and latency

The compound planner request succeeded but took 20.4 seconds in this run. Measure warm/cold model timings separately, repeat representative multi-action workloads, inspect generation/token costs, and compare model options before optimizing. Do not weaken prepare-review-confirm safety to reduce latency.

Earlier in this same session, a real 60-recording local FLEURS benchmark measured current English/Malay WER about 16.0%/63.6%; the trained CPU candidate measured 16.4%/55.8%. The candidate was not promoted. Malay remains weak, and general read-speech data does not establish CRM entity recognition. Collect representative microphone/accent/noise and CRM-name acceptance cases; use broader training/validation data and a fresh final test set. See `COLAB_CANDIDATE_LOCAL_CHECK_2026-11-02.md`.

### 3. Correct evaluation reporting before enforcing AI release gates

In `scripts/evaluate_speech.py`, failed requests lose language/cohort labels and are excluded from cohort success denominators. Corpus WER/CER can report zero when all requests fail because of `max(1, denominator)`. Cohort entity accuracy reports zero when there are no entity labels, although the global metric correctly reports null. These can mislead comparisons; keep failed cases in cohort totals, report unmeasured metrics as null, and reject invalid/empty manifests before requests. Add evaluator regression tests and explicit quality thresholds rather than only checking request success.

### 4. Add real-browser and Python/voice CI coverage

The 49 client tests are component tests, not full browser acceptance. Add login → contact editing → audio capture permissions → proposal review → confirmation/cancellation and session-expiry browser flows. The release workflow currently runs Node tests and scans the app image; it does not run the Python dataset/evaluator suites or scan speech/TTS images. Add those gates. Actual GitHub workflow success and required branch-protection status were not inspected here.

### 5. Remove repeated cold semantic-search work

`server/_core/embeddings.ts` embeds all contacts sequentially on a cold cache, with a shared three-second abort deadline. A large user's cache can fail to finish and be rebuilt repeatedly; concurrent calls also duplicate builds. The deadline bounds network waiting but does not solve throughput. Use incremental per-contact embeddings, bounded batches and one in-flight refresh per owner. Bound semantic query length like ordinary search. Review the cache-invalidation/rebuild race and ensure stale contact results cannot survive a concurrent edit/delete.

### 6. Finish operational acceptance before public launch

Hosting/domain remain unchosen. Verify trusted TLS, managed secrets, private networking, monitoring/alerts, scheduled backup/retention, a complete disposable restore drill, representative sustained load and deployment-specific threat modelling. Backup encryption unit tests passed, but that is not a recovery drill. No real external CRM write tests were attempted because dedicated sandbox accounts are unavailable.

Single-replica operation remains required: live sessions, pending reviews and rate limits use process memory. `APP_REPLICA_COUNT=1` is a configuration guard, not distributed coordination and cannot detect two independently started processes. Do not horizontally scale until shared-state and restart/failover tests pass.

### 7. Continue focused module decomposition

Current sizes: CrmStudio 1,582 lines; server entry point 699; VoiceWorkspace 642; Salesforce client 606; ContactsTab 448. Split along responsibilities with integration tests around boundaries. Correctness and measured user latency take priority over cosmetic refactoring.

## Limits

No exhaustive claim of testing every component: manual browser UX/accessibility, real microphone acceptance, external CRM writes, fresh container scans, full restore, sustained load and cloud deployment were not executed. Prior candidate artifacts and user changes were preserved. Only this review document was added by this review.
