# Phase 145: Player Time Counter

> Step prompts and execution records for phase 145 of [plan V48](../plan-v48.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 145.` and read that section.

### Step 145.1 - Time Label Formatter And Placement

Status: complete. Dependencies: none.

**Implementation prompt**

Add `app/src/game/phaser/time-counter.ts` with two pure functions, no Phaser, DOM or React. `formatTimeCounter(elapsedSeconds)` returns the label: seconds rounded down to one decimal; under 60 s `5.9s`; from 60 s `1m 10.3s`; exactly 60 s `1m 0.0s`; minutes unbounded, no hour unit (D-48-3, D-48-4, D-48-5). A placement function returns the label's local offset above the player's body in world pixels, from the body's top, the zoom and a named gap constant with its unit (D-48-6). Do not float-round up: use a floor on tenths computed so that 5.94 gives `5.9s`.

**Focused checks**

Failing-first formatter cases: 0, 5.94, 18, 59.99, 60, 70.3, 4503.2. A placement case checks the offset scales with zoom as the health bar's does.

**Acceptance**

Formatter and placement tests pass; `npx tsc -b` is clean.

**Execution and verification**

Added `app/src/game/phaser/time-counter.ts` (`formatTimeCounter`, `timeCounterOffsetY`, and `nextTimeCounterLabel`, which step 145.2 uses to set the text only on change) and `time-counter.test.ts`. The test was seen failing first (module missing). Tenths are floored with no upward tolerance (`Math.floor(seconds * 10)`; 59.99999999995 gives `59.9s`, and 4503.2, 5.9 and 0.3 still pass their cases), and negative or non-finite input reads as `0.0s` so 4503.2 gives `75m 3.2s`.

- `npx vitest run src/game/phaser src/lint`: 135 passed. `npx tsc -b` and `oxlint --deny-warnings`: clean.
- Formatter and placement tests pass: met (cases 0, 5.94, 18, 59.99, 60, 70.3, 4503.2; offset scales with zoom). `tsc -b` clean: met.

### Step 145.2 - Draw The Counter In The Encounter Scene

Status: complete. Dependencies: 145.1.

**Implementation prompt**

In `EncounterScene` (`app/src/game/phaser/encounter.ts`) add one Phaser text object in the damage numbers' style. Each frame, compute the label from the session's `elapsedSeconds`; set the text only when the string changes. Position it with the step 145.1 placement and `uprightPlacement`, as the condition chips are, so it stays upright whatever the camera rotation. It is always shown, in every encounter, with no setting (D-48-1, D-48-8). It reads the existing clock only (D-48-2). Do not change the side rail or results screen.

**Focused checks**

A Vitest check that the label updates only when the string changes. A Playwright spec starts an encounter, waits on observable state (no fixed sleeps) until `inspect()` reports a label other than `0.0s`, and asserts the label equals the formatter's output for the session's elapsed time, read through `sourceExport`. It also asserts the label stays upright under a rotated camera.

**Acceptance**

`npm run verify` passes. Delegate the full non-soak browser suite to the `verifier`; the new spec runs with `--repeat-each=10` and under CPU load.

**Execution and verification**

Added `app/src/game/phaser/time-counter-text.ts` (a `TimeCounterText` class holding the Phaser text, positioned with `uprightPlacement`), `presentation.timeCounter` (damage-number font and stroke, the enemy-number white), the scene wiring in `encounter.ts` (957 lines, at its 957 cap, which is why the Phaser code is a separate file), a `timeCounter` entry in `inspect()`, and `app/tests/time-counter.spec.ts`. The update-on-change check is the `nextTimeCounterLabel` test in `time-counter.test.ts`.

- `npx vitest run src/game/phaser src/lint`: 135 passed. `npx tsc -b` and `oxlint --deny-warnings`: clean.
- `npm run verify` passed. `tests/time-counter.spec.ts` passed with `--repeat-each=10` (20/20). The full non-soak browser suite passed (61/61). The label's white fill was read as player pixels by the `controls.spec.ts` body scan, so the player scan now skips only the label's own rectangle, read from `inspect().timeCounter.bounds` (world pixels mapped to canvas pixels, plus a 4 px margin); the 39-41 assertions are unchanged. The upright check asserts `rotation - cameraRotationRadians` is 0, because the camera turns by the negated state angle. The spec reads the expected label through the new `sourceCall` helper (`tests/helpers.ts`, sharing `sourceExport`'s in-page import) in the same inspection as the elapsed time. The placement test uses the real `presentation.timeCounter.gapCssPixels` and `pixelsPerTile`. `time-counter-text.test.ts` covers set-text-only-on-change with a fake text object.
- Acceptance met: `npm run verify` passes; the spec is stable over 10 repeats; the full non-soak suite passes. The spec and the controls body-scan spec also passed 40/40 with `--repeat-each=10` under four busy-loop CPU hogs. `npm run test:mutation:diff` ran and reported "no mutated modules changed": the new files are outside the mutate globs.
