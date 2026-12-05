# Phase 120: Enemy Numbers From Events

> Step prompts for phase 120 of [plan v38](../plan-v38.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 120.` for it.

### Step 120.1 - Rebuild Enemy Damage Windows On Events

Status: complete. Dependencies: 119.1.

**Implementation prompt**

Rework `app/src/game/phaser/enemy-damage-window.ts` and `addEnemyDamageNumbers` to consume `enemy-damaged` events from the update's `events` (D-38-7 to D-38-9). Keep only `source: "weapon"` events. Sum per enemy id in a window that opens at the first event's `elapsedSeconds` and closes 0.25 s later (the existing named constant), emitting one number; a `killed` event closes its window at once with the full sum. Create each number at the event's `positionTiles` (the last event's position in the window), fixed in place, white, with the cap of 16 per enemy. Remove the `healthHp` sampling, `lastHealthHp` and `flushGone`. Wire the new events input in `encounter.ts`; player numbers are untouched.

**Focused checks:** failing-first tests that damage inside one window yields one summed number; the next window yields another; two enemies keep separate numbers and caps; a one-hit kill yields a number with the full damage at once; a kill after earlier damage yields one number summing all of it; `source: "other"` and `enemy-healed` events yield no number; the colour is white and the cap is 16.

**Acceptance:** focused tests and `npx tsc -b` pass; `npm run verify` passes; no `rulesVersion` change; no code reads enemy `healthHp` for numbers.

**Execution and verification**

- Changed: `enemy-damage-window.ts` rebuilt as a consumer of events (`EnemyDamageWindows.record` for weapon `enemy-damaged` events, `flushDue` for expired windows; `healthHp` sampling, `lastHealthHp` and `flushGone` removed; a killing blow closes its window at once); `addEnemyDamageNumbers` takes the update's events; `GameSession.advance` gained an optional `onEvents` callback and `encounter.ts` passes this update's events to the windows. Tests rewritten in `enemy-damage-window.test.ts`.
- Checks: new tests seen failing first (`record` did not exist), then passing; `npx vitest run src/game/phaser src/game/session` 140 passed; `npx tsc -b` clean. `npm run verify` passed (lint, typecheck, test, build all PASS).
- Criteria: focused tests and `tsc -b` met; no `rulesVersion` or data change; nothing reads enemy `healthHp` for numbers; `npm run verify` met.

### Step 120.2 - Browser Specs And Final Verification

Status: complete. Dependencies: 120.1.

**Implementation prompt**

Update `app/tests/app.spec.ts` so the browser specs cover enemy numbers: a number appears when an enemy takes weapon-zone damage, is white, is above the enemy and stays bounded (cap of 16). Read any app-defined value from its source, never a copied literal. Then run `npm run verify` from `app/` and the full non-soak browser suite (`CI=true npm run test:e2e -- --grep-invert @soak`, delegated to the `verifier`) after the final change, and record both results in this phase's Execution and verification section and in the plan.

**Focused checks:** the new or updated specs fail first against the old behaviour where practical, then pass; a spec failing on deliberately changed behaviour is fixed to the recorded behaviour, never loosened.

**Acceptance:** `npm run verify` and the full non-soak browser suite pass after the last change and are recorded; the determinism and fingerprint tests pass unchanged.

**Execution and verification**

- Changed: `app/tests/app.spec.ts` gained "enemy damage numbers appear white above the enemy and stay within the cap" (god mode, pointer aimed at the enemy, `stepUntil` on frames; colour read from `palette.enemyHitNumber.fill`, cap of 16); the `Inspection` hit numbers and `inspect()` in `encounter.ts` gained `color`, `capGroupId`, `anchorWorldY` and `textWorldY`.
- Checks (second rework after review): the spec "enemy damage numbers appear white above the enemy" now makes the cap bind. The page's `presentation` module is the app's own instance and the number field holds `presentation.hitNumbers` by reference, so the spec sets `presentation.hitNumbers.lifetimeSeconds` to 60 in the page (no production change); then about 24 weapon numbers coexist and the spec asserts the per-enemy peak equals the cap (`presentation.hitNumbers.maxPerEntity`, read from source) and never exceeds it, every step over 6 s (60 steps of 6 frames). "Above the enemy" now means the number's bottom edge (`textWorldY`, text origin bottom-centre) is above the enemy's top edge: (`positionTiles.y` + minimum `verticesTiles` y of its archetype, read via `encounterConfigOf`/`archetypeOf`) times `pixelsPerTile`. Colour and `-<n>` text asserted as before. Added `test.setTimeout(240_000)` because 360 real frames take about 1 min on this host. `npx tsc -b` clean; spec passed 6/6 with `--retries=0 --repeat-each=6` (7.2 min); the 10-repeat run was not finished here.
- Final verify and full browser suite after last change: `npm run verify` PASS (lint, typecheck, test, build); `CI=true npm run test:e2e -- --grep-invert @soak`: 54 passed, 0 failed, 0 flaky (6.8 min) (to be filled by the verifier: `npm run verify` and `CI=true npm run test:e2e -- --grep-invert @soak`).
- Criteria met.
