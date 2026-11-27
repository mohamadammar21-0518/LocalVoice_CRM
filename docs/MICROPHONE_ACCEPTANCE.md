# Portfolio microphone acceptance

Use a dedicated demo database with synthetic contacts and local Studio records. Do not record other people without consent. Keep private audio outside Git. Automatic tests cannot certify a physical microphone or accent.

## Procedure

Choose English first. Record five distinct commands in quiet conditions at normal volume, then repeat quietly and loudly without deliberately clipping the microphone. Repeat with normal room noise. Use your natural grammar and pauses. Run Malay as a separate cohort. Use at least three trials per scenario for the initial personal acceptance check; this is not population-level validation.

| Scenario | Expected result |
|---|---|
| Find a synthetic contact | Correct contact or an explicit choice when ambiguous |
| Add a note: “the budget is not approved” | Negation and exact intended contact preserved |
| Follow up tomorrow at the configured reminder time | Correct calendar date/timezone visible before approval |
| Create a Studio person with name/company | No record exists until confirmation |
| Edit that person's company | Only the requested field changes after confirmation |
| Delete that person, first discard, then repeat and confirm | Discard leaves it intact; deletion requires explicit confirmation |
| Pause between words | Longer-pause option preserves the complete request |
| Quiet then loud phrase | No missing opening words; inspect for clipping/misrecognition |
| Background sound and an isolated click | No unintended CRM operation; correction/review remains available |
| Live call: correction, cancel, repeat, confirm | Old review cannot be confirmed after correction; “yes” alone saves nothing |
| Disconnect microphone during a request | Clear error; no unexpected save |
| Wording suggestion | Names, amounts, dates and negations unchanged; no save on suggestion acceptance |

## Record evidence

For each trial, record: pseudonymous speaker, microphone, language, noise condition, speech mode, reference transcript, raw transcript, correction required, intended/actual action, target record, first-partial delay, speech-end-to-review time, confirmation-to-receipt time and outcome. Keep failed attempts in the counts. Never change the reference to match the recognizer.

A write on the wrong record, changed negation/amount/date unnoticed in review, a duplicate write, or a save without confirmation blocks the demo. If a phrase is unclear, asking for clarification is preferable to guessing. Report ASR word errors separately from final task completion after correction.

Before calling bilingual recognition reliable, gather a larger held-out consented dataset with entity labels and evaluate each language separately. Current Malay quality does not justify that claim. The portfolio may clearly label Malay experimental while demonstrating the tested English workflow.

Automated companions: `e2e/voice-demo.spec.ts` uses synthetic microphone audio; `e2e/studio-voice.spec.ts` validates template CRUD with the real local planner when E2E_MODEL=true. Neither replaces this physical test.
