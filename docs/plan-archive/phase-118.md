# Phase 118: Deterministic Pixel Reads And A Flake Guard

> Step prompts and execution records for phase 118 of [plan V37](../plan-v37.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 118.` and read that section. When every step here is complete, move this file to `docs/plan-archive/phase-118.md` and replace the phase's line in the plan file with a one-sentence outcome.

### Step 118.1 - Confirm The Cause And Scope The Pixel Reads

Status: complete. Dependencies: none.

**Implementation prompt**

Traces to D-37-2, D-37-3, D-37-4, D-37-5. First confirm the root cause: reproduce the failure locally (for example `--repeat-each` on the 1440px case) and record what `barTop` matched when the gap was negative. If the cause is the enemy bar, fix per D-37-2. If it is something else, fix inside the test per D-37-3 and record the real cause in the plan's Confirmed Design. Add one helper in `app/tests/` that reads pixels for a given rectangle only (the only file that may call `getImageData`). Rewrite the `barGap` measurement to scan only the player's body and bar band, and migrate the other two whole-canvas `getImageData` scans in `app.spec.ts` to the helper. Do not change any bound (`>= 5`, `<= 7`, body size 39-41) and do not change game code.

**Focused checks**

Run the 1440px and 390px cases of the spec with `--repeat-each` (choose a count large enough to have failed before the fix, at least 20) and record the pass count. Run the two migrated specs once.

**Acceptance**

The repeated run passes at both widths, no bound is loosened, and `app.spec.ts` no longer calls `getImageData` directly.

**Execution and verification**

- Reproduced before the fix: `--repeat-each=20` failed 3 of 40; a diagnostic run showed `barTop` matching an enemy's bar (x 314-318, player columns 408-447), gap 2. Cause confirmed: the enemy bar (D-37-2).
- Added `app/tests/canvas-pixels.ts` (`readCanvasPixels`, region-scoped). `barGap` reads the player's columns and a 16 px band below the body; `renderedPixels` and the phase-preview scan use the helper. Bounds unchanged. One extra test-only fix: a poll waits for the enemy to reach `{0,0}` (a 1-in-40 failure seen in a repeat run).
- After: `--repeat-each=25` at both widths, 50 of 50 passed; the `production assets` and `live phase preview` specs passed once. `npx tsc -b` and `npm run lint` clean.
- Acceptance: met.

### Step 118.2 - Unit Assertion On The Player's Bar Gap

Status: complete. Dependencies: none.

**Implementation prompt**

Traces to D-37-1. In `app/src/game/phaser/health-bar.test.ts`, add a failing-first test asserting that the player's bar layout places the bar the specified number of pixels below the player's body, using the named constants the layout already uses (no new literal). If an equivalent assertion already exists, strengthen it only if it does not state the gap, and record that in the execution record.

**Focused checks**

`npx vitest run src/game/phaser/health-bar.test.ts`; `npx tsc -b`.

**Acceptance**

The test fails if the gap constant or the layout changes, and passes on the current layout.

**Execution and verification**

- The existing assertion used literals (3 px at zoom 2) and not the named constant, so a describe block was added in `health-bar.test.ts` using `presentation.healthBar` at three zooms, plus the browser spec's 5-7 bounds on the constant (two literals; without them the test would follow the constant).
- Passes on the current layout; fails with the constant set to 9 and with the layout offset by 1. `npx vitest run src/game/phaser/health-bar.test.ts`: 11 passed. Acceptance: met.

### Step 118.3 - Lint Against Raw Pixel Scans And Fixed Waits

Status: complete. Dependencies: 118.1, 118.2.

**Implementation prompt**

Traces to D-37-7, D-37-8, D-37-9, D-37-10. Add a script in `app/lint/` (with its own test, following `test-drift.js` and `test-strictness.js`) that scans `app/tests/*.spec.ts` and fails on `getImageData` and on `waitForTimeout`. The helper from step 118.1 is the only file exempt from the `getImageData` ban. Write the failing test first with a sample containing each banned call. Replace the seven existing `waitForTimeout` calls in `app.spec.ts` with condition-based waits (polling `inspect`, the existing animation-frame wait). Where a fixed sampling interval is intrinsic to what a test measures and cannot become a condition, mark this step `blocked` with the call and its reason instead of adding an exemption. Add a section to `docs/quality-gates.md` (Catches / Run, like the others) describing the guard and recording the root cause of the SAFE-44 flake, and record the same in plan V37's Confirmed Design.

**Focused checks**

`npx vitest run lint/<new test>`; run each spec that lost a `waitForTimeout` once; `npx tsc -b`.

**Acceptance**

The lint passes on the repository and fails on a sample with either banned call. `npm run verify` passes. The `verifier` runs the full non-soak browser suite. `docs/quality-gates.md` has the new section.

**Execution and verification**

- Added `app/lint/test-pixel-reads.js` and its test (failing before the plugin existed, then 4 passed). `no-get-image-data` is on for `tests/**/*.spec.ts`; the repository passes. `no-wait-for-timeout` is now on for the same files.
- Replaced the two `waitForTimeout` calls in the camera specs with polls; 20 of 20 passed at `--repeat-each=10`. The plan counted seven calls; the file had four.
- The other two calls, in the two `@soak` tests (`page.waitForTimeout(sampleMilliseconds)` in the route-driving loops), set a fixed real-time sampling interval the test measures, so they cannot become conditions. The owner chose to exempt them (SAFE-46): each carries an `oxlint-disable-next-line` comment with the reason. Virtual time (`page.clock`) was rejected because the soak tests measure real frames.
- `npm run verify` passed (lint, typecheck, test, build). The full non-soak browser suite ran in two shards: 52 passed. One run of the camera spec "holding E turns the camera" failed once, because its new poll timed the hold from before the key registered under load; the hold is now timed from the first sample that shows the key took effect, and the spec passed 40 of 40 at `--repeat-each`. `npm run verify` passed on the third run: the first two runs failed only the slow-test reporter on an unchanged Killer Bee Queen test while other jobs loaded the host. `docs/quality-gates.md` has the new section. Acceptance: met.

**Review fixes (SAFE-46)**

- "Holding E turns the camera": the hold is now a poll on `cameraRotationTurningSeconds` advancing 0.4 s past the first turning sample, not on `Date.now()`; bounds unchanged; 20 of 20 passed at `--repeat-each=20 --retries=0`.
- Bar-gap measurement (`tests/app.spec.ts`, "live enemy debug sliders"): it first polls until two consecutive samples agree on the player and enemy positions, so the +-40 px regions cannot clip a moving body; 30 of 30 passed at `--repeat-each=15 --retries=0`.
- `health-bar.test.ts`: a new test with gap 10 and height 4 asserts the offset equals the gap and the height equals the height; swapping `gapCssPixels` for `heightCssPixels` in `healthBarLayout` made it fail (the other tests still passed), then reverted.
- `.oxlintrc.json`: the `tests/**` overrides now match `{ts,tsx,mts,cts,js,mjs}`; temporary `b.mts`, `c.tsx` and `d.mjs` with `waitForTimeout(1)` each raised the rule, then were deleted. `canvas-pixels.ts` stays exempt from `getImageData` only.
- The header of `lint/test-pixel-reads.js` and `docs/quality-gates.md` now say the only escape is an `oxlint-disable-next-line` comment with a written reason, used on the two `@soak` waits.
