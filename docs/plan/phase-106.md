# Phase 106: Diagnose And Fix The Failing Browser Tests

> Step prompts and execution records for phase 106 of [plan v29](../plan-v29.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 106.` for it.

### Step 106.1 - Reproduce And Diagnose The Audio Tests

Status: pending. Dependencies: none.

**Implementation prompt**

Reproduce `muted audio never blocks hits, results or retry` and `unavailable audio never blocks hits, results or retry` (`app/tests/app.spec.ts`, near line 2064) with `npm run test:e2e -- --grep "audio never blocks" --repeat-each=5` on current `main`, and again at the commits of PR #36 and the SAFE-11 PR head (git worktrees, never the working tree of another branch). Both failed all 3 attempts in CI at the 30 s timeout inside `stepUntil(..., 250)` waiting for the "Attempt complete" region. Establish whether the cause is a test defect (a frame budget or timeout too small, a wait that never becomes true), a CI-only slowness, or a product regression, using the retained trace. Write the finding with its evidence into this step's execution record. If Chromium cannot start in the agent environment, record the step as blocked and name what the user must run (D-29-1, D-29-6).

**Focused checks:** none to write; the output is a recorded diagnosis, not a code change.

**Acceptance:** the diagnosis names one cause with evidence (command, output, trace finding) for each of the two tests; a product regression is recorded and the phase stops for a user decision; nothing under `app/` changes.

### Step 106.2 - Fix The Audio Tests

Status: pending. Dependencies: 106.1.

**Implementation prompt**

Fix the cause 106.1 found, in the spec or a test helper only, without loosening an assertion and without a Playwright configuration change (D-29-6). Wait on the observable state the test needs, not on a larger fixed budget, unless the diagnosis shows the budget itself was measured wrong; if so, re-measure it as the `stepUntil` comment requires ("about five times the frames the wait took in a local run").

**Focused checks:** the two tests fail first where the cause can be reproduced, then pass; `npm run test:e2e -- --grep "audio never blocks" --repeat-each=10` passes with no retry.

**Acceptance:** the repeat run passes ten of ten for both tests; `npx tsc -b` passes; no file outside `app/tests/` changes.

### Step 106.3 - Reproduce, Diagnose And Fix The Soak Spawn Assertion

Status: pending. Dependencies: none.

**Implementation prompt**

Reproduce the `@soak` test `sustained play for 60 seconds and 25 retries retain bounded runtime resources` (`app/tests/app.spec.ts:1544`, failing assertion at line 1665, `reset.nextSpawnSeconds` 0 against an expected 10) with `PLAYWRIGHT_SOAK=1`, on `main` and at the Crystal Worm PR head. Establish whether the encounter's first-spawn behaviour deliberately changed. If it did, update the assertion to the recorded behaviour, reading the value from the game's data or source with the existing `sourceExport` helper and never a copied literal (D-29-8, `AGENTS.md`). If it did not, record a product regression and stop for a user decision.

**Focused checks:** the soak test fails first on the failing commit, then passes with the updated assertion.

**Acceptance:** the test passes under `PLAYWRIGHT_SOAK=1`; no simulation, data or fingerprint file changes; the diagnosis is recorded.
