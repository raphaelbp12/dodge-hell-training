# Phase 107: Audit The Browser Spec And Record The Rule

> Step prompts and execution records for phase 107 of [plan v29](../plan-v29.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 107.` for it.

### Step 107.1 - Static Audit Of The Spec

Status: complete. Dependencies: phase 106.

**Implementation prompt**

Read every test in `app/tests/app.spec.ts` for flake patterns (D-29-2, D-29-7): `waitForTimeout` or other fixed sleeps, assertions on real elapsed time outside the `@soak` tests, `stepUntil` loops whose frame budget is near what a run needs, test timeouts near the measured duration, and shared state between tests. Record each finding with its line, the pattern and the fix. Fix each in the spec or a test helper, without loosening an assertion and without a Playwright configuration change.

**Focused checks:** every changed test is run with `--repeat-each=10` and passes with no retry; a finding that cannot be fixed without a product change is recorded and left for a user decision.

**Acceptance:** the findings list is in the execution record, including "none found" per pattern; every changed test passes ten of ten; `npx tsc -b` passes; the `verifier` runs the full non-soak browser suite once at the end; no file outside `app/tests/` changes.

**Execution and verification**

Findings (line numbers before the edit): fixed sleeps `waitForTimeout` at 1075 (200 ms), 1184 (150 ms), 1217 (200 ms), 1377 (200 ms), 2059 (250 ms), 3012 and 3058 (600 ms, `goTo`) were replaced by the new helper `waitAnimationFrames(page, n)` (browser animation frames, count noted beside each call); the `@soak` sleeps at 1646 and 1822 are exempt. Real-time assertions outside `@soak`: 1377 compared a whole snapshot including `audio.activeVoices`, which decays on the audio clock (the 390px death-results test failed 1 of 10 before); the test now polls until `activeVoices` is 0, takes a settled snapshot, checks it equals `ended` apart from `audio.activeVoices` (every other audio counter is still compared), waits 12 frames and requires the whole snapshot, voices included, to equal the settled one (no field excluded from the frozen check); 2064 read `hitNumbers` after a poll that had seen them, and they fade in real time, so the poll now keeps the snapshot it accepted (2 of 10 failed before). `stepUntil` budgets: re-measured in this phase with a temporary counter inside `stepUntil` (frames run when the wait ended, logged per call site; reverted afterwards) over one full run of the `chromium` project (47 tests) and the `production-chromium` project (3 tests). Frames needed against budget: 1 against 20 (five calls); 4-5 against 20-25 (the three waits in the production test); 34-48 against 250 (death waits, production and two `chromium` tests); 13 against 80, 5 against 80, 29-34 against 250, 14-15 against 80 (audio tests); 9 against 220 (bomb effect); 1 against 50 (shards). One budget was near its need: the one-second-frame wait for `ended` after the controls panel closes had 20 for 13 frames; it is now 65 (five times 13). All others have at least 4x headroom (the lowest is 4 against 20), so none else is near. The bomb wait's note (44 frames) was stale: it measured 9, so its comment is corrected and the budget 220 stays ample. Shared state between tests: none found. The timeline tagger `goTo` poll failed once of 10 under the default 4 workers (it saw 1.842 s, wanted above 1.9 s, within the default 5 s poll timeout): a seek under load needs longer than 5 s. Fixed in the spec by giving that poll an explicit 20 s timeout in both `goTo` helpers (the assertion is unchanged); no product change is needed.
Checks: after the final edit the death-results (two widths), attacks-step and tagger tests, 40 runs, all passed at the default worker count with `--repeat-each=10 --retries=0`: the two fixed tests 10 of 10 each after the fix, the remaining four 10 of 10; `npx tsc -b` passes. Full non-soak browser suite (`CI=true npm run test:e2e -- --grep-invert @soak`): 50 passed, exit 0, run by the orchestrator; `npm run verify` passed. Only `app/tests/app.spec.ts` changed under `app/`.

### Step 107.2 - Record The Anti-Flake Rule

Status: complete. Dependencies: 107.1.

**Implementation prompt**

Add a short rule to `AGENTS.md` (Verification section) and to the "Flaky tests" paragraph of `docs/quality-gates.md` (D-29-4): no fixed sleeps; wait on observable state; a frame budget is measured and noted beside the call; run a new or changed Playwright spec with `--repeat-each=10` before the pull request. Keep `AGENTS.md` the single source of the rule and have `docs/quality-gates.md` link to it. Add no CI workflow, gate or Playwright configuration change, and leave the retry policy unchanged (D-29-5).

**Focused checks:** none (documentation only); `npm run verify` is skipped as `AGENTS.md` allows for documentation changes.

**Acceptance:** the rule appears once in `AGENTS.md` and is linked from `docs/quality-gates.md`; no other instruction file repeats it.

**Execution and verification**

Added one rule bullet to `AGENTS.md` (Verification) and a link to it from the "Flaky tests" paragraph of `docs/quality-gates.md`. No CI, gate, Playwright configuration or retry change. Acceptance: the rule appears once, in `AGENTS.md`; the other file only links to it. `npm run verify` skipped (documentation only).
