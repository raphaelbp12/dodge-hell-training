# Phase 108: Derived Repeating Marks In The Engine

> Step prompts and execution records for phase 108 of [plan v30](../plan-v30.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 108.` for it.

### Step 108.1 - Derive The Cycle Length And Phase Period

Status: complete. Dependencies: none.

**Implementation prompt**

In `app/src/game/simulation/marks.ts` add a pure function that, for one segment's attacks, returns each attack's effective repeat period (D-30-4 to D-30-9). For an attack with an authored `marks.periodSeconds`, that value. For an attack with two or more marks and no authored period, its cycle is `lastMark + (lastMark - firstMark) / (markCount - 1)` over the flattened mark list. The segment's derived period is the largest such cycle among attacks with no authored period; every such attack, single-mark ones included, uses it. If no attack yields a cycle, return no period and stop for a user decision (the open edge in the plan). Authored `stopAfterSeconds` is untouched. Use named constants and no new authored values.

**Focused checks:** a failing-first test covers a multi-mark attack (phase 1's blue bomb ring: 17 marks from 0.067 s to 13.067 s gives a cycle of about 13.867 s); the largest cycle wins across attacks; a single-mark attack follows the period and adds none; an authored `periodSeconds` is kept and left out of the maximum; an all-single-mark segment returns no period; duplicate marks (two at 0.033 s) count in the flattened list.

**Acceptance:** the function is pure and independent of React and Phaser; the focused tests pass; `npx tsc -b` passes.

**Execution and verification**

Added `effectiveMarkPeriods` and `MIN_MARKS_FOR_CYCLE` to `app/src/game/simulation/marks.ts`; it returns `undefined` when no period is derived. Seven new tests in `marks.test.ts` failed first (function missing), then passed. `npx tsc -b` passes. Acceptance: pure, no React or Phaser import (code); focused tests pass; tsc passes. The plan's "about 13.867 s" for phase 1's ring is 13.067 + 13/16 = 13.879 s with evenly spaced marks; the test asserts the formula.

### Step 108.2 - Repeat Marks From The Derived Period In The Simulation

Status: complete. Dependencies: 108.1.

**Implementation prompt**

Make the simulation use the effective period from step 108.1 when it asks `markedVolleysBetween` for due volleys (`app/src/game/simulation/simulation.ts`, around the marks clock), so every cycle `k` shifts all of the segment's derived attacks together by `k * period` from the segment's entry (D-30-6, D-30-7). Keep burst indexing, the once-only hit rule and the segment-entry clock unchanged. Add no stored state beyond what the marks clock already keeps, and do not touch React or Phaser.

**Focused checks:** a failing-first simulation test with a two-attack segment shows both attacks fire again together after the period, opening volleys included; an attack with an authored period repeats on its own period; `stopAfterSeconds` still stops; an enemy whose segment ends before its first cycle ends behaves as today; marks authored without a period in a phase with no later cycle still fire exactly once.

**Acceptance:** the focused tests and the existing marks and simulation tests pass; `npx tsc -b`; `npm run bench` against `main` and the benchmark gate pass; the `verifier` runs `npm run test:mutation:diff` for `marks.ts`.

**Execution and verification**

`fireMarkedVolleys` in `simulation.ts` now passes the effective period from `effectiveMarkPeriods` (computed per call from the segment's active attacks, no stored state) to `markedVolleysBetween`. Four new tests in `marked-attack.test.ts` (three failed first; the once-only test passed already, as a guard). Two existing tests that expected once-only firing now use a window before the first repeat. `src/game` focused run: 1450 passed; `npx tsc -b` passes. `npm run verify` then failed five tests that still assumed once-only firing: `draftPreview.test.ts` (once-only marks) and four `study-game-parity.test.ts` marks cases. They now compare only the first cycle (the study window and the draft preview record one cycle; the game repeats), using `effectiveMarkPeriods` for the cut in the parity test; the old once-only expectations no longer hold, so two `marked-attack.test.ts` windows were shortened (each keeps a new assertion at its original window that the marks repeat), and the preview and parity tests now check the first cycle plus that later game volleys equal the first cycle's shifted by the engine's cycle period. The draft preview itself does not repeat unperioded marks; that is outside this plan's scope. Review gates: the mutant `cycle >= derived` in `marks.ts` was equivalent (equal cycles assign the same value), so the running maximum is now `Math.max` in a new allocation-free `derivedMarkPeriod` (`effectiveMarkPeriods` uses it). Bench `queen-densest-phase`: 14.8 ms (main) to 51.9 ms (head) was per-tick allocation in `fireMarkedVolleys`. Per the owner's instruction the effective period is now resolved once at segment entry (`createAttackClocks`, called from `createEnemy`, `enterPhase` and `enterSubPhase`, deriving over the whole active attack set) and stored as `clock.marks.resolved`; `fireMarkedVolleys` passes it straight to `markedVolleysBetween` with no per-tick derivation or allocation. New test in `marked-attack.test.ts` checks the stored periods. `src/game` and `src/research` focused run: 2122 passed; `npx tsc -b` passes. Bench, 3 rounds alternating, median: `queen-densest-phase` 15.1 ms (main) against 16.0 ms (head), +5.9 percent, under the 20 percent threshold (log `/tmp/v30/bench-gate-108-2b.log`). Final verification: `npm run verify` passes (lint, typecheck, test, build). Bench: the mark period is computed once when a segment is entered (stored on `clock.marks.resolved`); `queen-densest-phase` 15.11 ms main against 16.00 ms head, +5.9 percent, under the 20 percent gate. `test:mutation:diff` run in parallel worktrees in batches: `marks.ts` and `phases.ts` score 93.2 percent with one undetected mutant on a changed line, `phases.ts:31` `periodSeconds === undefined ? marks : ...` replaced by `false`, which is equivalent (an explicit undefined `periodSeconds` behaves like none); `simulation.ts` scores 90.1 percent with no undetected mutant on changed lines; `draftPreview.ts` (sibling of a changed test) scores 40.5 percent, none on changed lines. The full non-soak browser suite `CI=true npm run test:e2e -- --grep-invert @soak` passed.
