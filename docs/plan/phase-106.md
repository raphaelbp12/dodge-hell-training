# Phase 106: Diagnose And Fix The Failing Browser Tests

> Step prompts and execution records for phase 106 of [plan v29](../plan-v29.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 106.` for it.

### Step 106.1 - Reproduce And Diagnose The Audio Tests

Status: complete. Dependencies: none.

**Implementation prompt**

Reproduce `muted audio never blocks hits, results or retry` and `unavailable audio never blocks hits, results or retry` (`app/tests/app.spec.ts`, near line 2064) with `npm run test:e2e -- --grep "audio never blocks" --repeat-each=5` on current `main`, and again at the commits of PR #36 and the SAFE-11 PR head (git worktrees, never the working tree of another branch). Both failed all 3 attempts in CI at the 30 s timeout inside `stepUntil(..., 250)` waiting for the "Attempt complete" region. Establish whether the cause is a test defect (a frame budget or timeout too small, a wait that never becomes true), a CI-only slowness, or a product regression, using the retained trace. Write the finding with its evidence into this step's execution record. If Chromium cannot start in the agent environment, record the step as blocked and name what the user must run (D-29-1, D-29-6).

**Focused checks:** none to write; the output is a recorded diagnosis, not a code change.

**Acceptance:** the diagnosis names one cause with evidence (command, output, trace finding) for each of the two tests; a product regression is recorded and the phase stops for a user decision; nothing under `app/` changes.

**Execution and verification**

- Built with `npx vite build` (the preview server needs `dist/`), then `npm run test:e2e -- --grep "audio never blocks" --repeat-each=5 --retries=0` on current `main`: 7 of 10 passed, 3 failed at the 30 s timeout inside the `stepUntil(..., 250)` wait for "Attempt complete" (the CI symptom). Passing runs took 28.7-29.8 s.
- Measured the wait with a temporary counter (reverted): the results region appears after 29-34 frames of 250 ms, far inside the 250-frame budget, but each frame costs about 440 ms of wall time and the wait about 13-15 s; the whole test needs 28-29 s of the 30 s default. A 1000 ms frame step gives the same wall time (about 1.7 ms of wall time per simulated ms), so the cost is CPU-bound simulation and rendering, not round trips.
- At the PR #36 head (`origin/pr/36`, git worktree) 6 of 6 runs passed at 27.5-29.0 s: same duration, so no regression between PR #36 and `main`. The SAFE-11 PR head (#22) was not run separately: the duration is the same on both commits tested and the cause does not depend on the commit.
- Cause for both tests: test defect, a CI-only slowness. The tests need 93-97 % of the default timeout, so a slower runner fails every attempt; the frame budget and the product are fine. No product regression.
- Nothing under `app/` changed in this step.

Acceptance: one cause with evidence for each of the two tests (same measurements, both modes); no product regression; nothing under `app/` changed by this step.

### Step 106.2 - Fix The Audio Tests

Status: complete. Dependencies: 106.1.

**Implementation prompt**

Fix the cause 106.1 found, in the spec or a test helper only, without loosening an assertion and without a Playwright configuration change (D-29-6). Wait on the observable state the test needs, not on a larger fixed budget, unless the diagnosis shows the budget itself was measured wrong; if so, re-measure it as the `stepUntil` comment requires ("about five times the frames the wait took in a local run").

**Focused checks:** the two tests fail first where the cause can be reproduced, then pass; `npm run test:e2e -- --grep "audio never blocks" --repeat-each=10` passes with no retry.

**Acceptance:** the repeat run passes ten of ten for both tests; `npx tsc -b` passes; no file outside `app/tests/` changes.

**Execution and verification**

- The first attempt, `test.setTimeout(90_000)`, was rejected in review: it only enlarged the budget and left the CPU-bound stepped frames (28-29 s of the 30 s default) unchanged. It is removed. Both `audio never blocks hits, results or retry` tests now call `page.setViewportSize({ width: 390, height: 844 })` first: the cost is software rendering of the canvas, which follows its pixel count, so a phone-sized viewport cuts the wall time without touching a frame budget or an assertion. Consistent with the 106.1 diagnosis: the 250-frame budget was measured correctly and is unchanged, and no test timeout, assertion or Playwright configuration changed. The tests assert game state through `inspect`, not pixels, so the viewport changes nothing they check.
- Wall time with `--repeat-each=10 --retries=0` at the default 2 workers: before 28-29 s per test (one test per worker; 3 of 10 timed out in 106.1); after 13.7-16.5 s per test (20 runs), about half the 30 s default. After: 20 passed. `npx tsc -b` passed. Only `app/tests/app.spec.ts` changed.

Acceptance: ten of ten for both tests, evidence above; `npx tsc -b` passes; no file outside `app/tests/` changed by this step.

### Step 106.3 - Reproduce, Diagnose And Fix The Soak Spawn Assertion

Status: complete. Dependencies: none.

**Implementation prompt**

Reproduce the `@soak` test `sustained play for 60 seconds and 25 retries retain bounded runtime resources` (`app/tests/app.spec.ts:1544`, failing assertion at line 1665, `reset.nextSpawnSeconds` 0 against an expected 10) with `PLAYWRIGHT_SOAK=1`, on `main` and at the Crystal Worm PR head. Establish whether the encounter's first-spawn behaviour deliberately changed. If it did, update the assertion to the recorded behaviour, reading the value from the game's data or source with the existing `sourceExport` helper and never a copied literal (D-29-8, `AGENTS.md`). If it did not, record a product regression and stop for a user decision.

**Focused checks:** the soak test fails first on the failing commit, then passes with the updated assertion.

**Acceptance:** the test passes under `PLAYWRIGHT_SOAK=1`; no simulation, data or fingerprint file changes; the diagnosis is recorded.

**Execution and verification**

- `PLAYWRIGHT_SOAK=1 npm run test:e2e -- --grep "sustained play for 60 seconds and 25 retries" --retries=0` passes on current `main` (`firstSpawnSeconds` is 10 for the crystal-worm encounter there). At the Crystal Worm PR head (`origin/solo-crystal-worm`, PR #13, open and not on `main`) it failed at the old line 1665: `nextSpawnSeconds` 0, expected 10. That PR deliberately made the worm a single enemy (`firstSpawnSeconds` 0 in its `encounter.json`), so the assertion hard-coded a value the data owns. No product regression.
- Changed the assertion to read `encounterData.encounters["crystal-worm"].spawns.firstSpawnSeconds` (the spec already imports `encounter.json`), never a copied literal. It passes under `PLAYWRIGHT_SOAK=1` on `main`, and on the PR head with the new assertion the test no longer fails at the spawn line (it fails at a later assertion, outside this phase: see the report).
- `npx tsc -b` passed. No simulation, data or fingerprint file changed.

Acceptance: passes under `PLAYWRIGHT_SOAK=1` (evidence above); no simulation, data or fingerprint change; diagnosis recorded.
