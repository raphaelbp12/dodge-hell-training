# Phase 108: Derived Repeating Marks In The Engine

> Step prompts and execution records for phase 108 of [plan v30](../plan-v30.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 108.` for it.

### Step 108.1 - Derive The Cycle Length And Phase Period

Status: pending. Dependencies: none.

**Implementation prompt**

In `app/src/game/simulation/marks.ts` add a pure function that, for one segment's attacks, returns each attack's effective repeat period (D-30-4 to D-30-9). For an attack with an authored `marks.periodSeconds`, that value. For an attack with two or more marks and no authored period, its cycle is `lastMark + (lastMark - firstMark) / (markCount - 1)` over the flattened mark list. The segment's derived period is the largest such cycle among attacks with no authored period; every such attack, single-mark ones included, uses it. If no attack yields a cycle, return no period and stop for a user decision (the open edge in the plan). Authored `stopAfterSeconds` is untouched. Use named constants and no new authored values.

**Focused checks:** a failing-first test covers a multi-mark attack (phase 1's blue bomb ring: 17 marks from 0.067 s to 13.067 s gives a cycle of about 13.867 s); the largest cycle wins across attacks; a single-mark attack follows the period and adds none; an authored `periodSeconds` is kept and left out of the maximum; an all-single-mark segment returns no period; duplicate marks (two at 0.033 s) count in the flattened list.

**Acceptance:** the function is pure and independent of React and Phaser; the focused tests pass; `npx tsc -b` passes.

### Step 108.2 - Repeat Marks From The Derived Period In The Simulation

Status: pending. Dependencies: 108.1.

**Implementation prompt**

Make the simulation use the effective period from step 108.1 when it asks `markedVolleysBetween` for due volleys (`app/src/game/simulation/simulation.ts`, around the marks clock), so every cycle `k` shifts all of the segment's derived attacks together by `k * period` from the segment's entry (D-30-6, D-30-7). Keep burst indexing, the once-only hit rule and the segment-entry clock unchanged. Add no stored state beyond what the marks clock already keeps, and do not touch React or Phaser.

**Focused checks:** a failing-first simulation test with a two-attack segment shows both attacks fire again together after the period, opening volleys included; an attack with an authored period repeats on its own period; `stopAfterSeconds` still stops; an enemy whose segment ends before its first cycle ends behaves as today; marks authored without a period in a phase with no later cycle still fire exactly once.

**Acceptance:** the focused tests and the existing marks and simulation tests pass; `npx tsc -b`; `npm run bench` against `main` and the benchmark gate pass; the `verifier` runs `npm run test:mutation:diff` for `marks.ts`.
