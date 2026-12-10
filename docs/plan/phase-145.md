# Phase 145: Player Time Counter

> Step prompts and execution records for phase 145 of [plan V48](../plan-v48.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 145.` and read that section.

### Step 145.1 - Time Label Formatter And Placement

Status: pending. Dependencies: none.

**Implementation prompt**

Add `app/src/game/phaser/time-counter.ts` with two pure functions, no Phaser, DOM or React. `formatTimeCounter(elapsedSeconds)` returns the label: seconds rounded down to one decimal; under 60 s `5.9s`; from 60 s `1m 10.3s`; exactly 60 s `1m 0.0s`; minutes unbounded, no hour unit (D-48-3, D-48-4, D-48-5). A placement function returns the label's local offset above the player's body in world pixels, from the body's top, the zoom and a named gap constant with its unit (D-48-6). Do not float-round up: use a floor on tenths computed so that 5.94 gives `5.9s`.

**Focused checks**

Failing-first formatter cases: 0, 5.94, 18, 59.99, 60, 70.3, 4503.2. A placement case checks the offset scales with zoom as the health bar's does.

**Acceptance**

Formatter and placement tests pass; `npx tsc -b` is clean.

### Step 145.2 - Draw The Counter In The Encounter Scene

Status: pending. Dependencies: 145.1.

**Implementation prompt**

In `EncounterScene` (`app/src/game/phaser/encounter.ts`) add one Phaser text object in the damage numbers' style. Each frame, compute the label from the session's `elapsedSeconds`; set the text only when the string changes. Position it with the step 145.1 placement and `uprightPlacement`, as the condition chips are, so it stays upright whatever the camera rotation. It is always shown, in every encounter, with no setting (D-48-1, D-48-8). It reads the existing clock only (D-48-2). Do not change the side rail or results screen.

**Focused checks**

A Vitest check that the label updates only when the string changes. A Playwright spec starts an encounter, waits on observable state (no fixed sleeps) until `inspect()` reports a label other than `0.0s`, and asserts the label equals the formatter's output for the session's elapsed time, read through `sourceExport`. It also asserts the label stays upright under a rotated camera.

**Acceptance**

`npm run verify` passes. Delegate the full non-soak browser suite to the `verifier`; the new spec runs with `--repeat-each=10` and under CPU load.
