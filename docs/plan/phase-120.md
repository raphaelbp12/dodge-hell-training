# Phase 120: Enemy Numbers From Events

> Step prompts for phase 120 of [plan v38](../plan-v38.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 120.` for it.

### Step 120.1 - Rebuild Enemy Damage Windows On Events

Status: pending. Dependencies: 119.1.

**Implementation prompt**

Rework `app/src/game/phaser/enemy-damage-window.ts` and `addEnemyDamageNumbers` to consume `enemy-damaged` events from the update's `events` (D-38-7 to D-38-9). Keep only `source: "weapon"` events. Sum per enemy id in a window that opens at the first event's `elapsedSeconds` and closes 0.25 s later (the existing named constant), emitting one number; a `killed` event closes its window at once with the full sum. Create each number at the event's `positionTiles` (the last event's position in the window), fixed in place, white, with the cap of 16 per enemy. Remove the `healthHp` sampling, `lastHealthHp` and `flushGone`. Wire the new events input in `encounter.ts`; player numbers are untouched.

**Focused checks:** failing-first tests that damage inside one window yields one summed number; the next window yields another; two enemies keep separate numbers and caps; a one-hit kill yields a number with the full damage at once; a kill after earlier damage yields one number summing all of it; `source: "other"` and `enemy-healed` events yield no number; the colour is white and the cap is 16.

**Acceptance:** focused tests and `npx tsc -b` pass; `npm run verify` passes; no `rulesVersion` change; no code reads enemy `healthHp` for numbers.

### Step 120.2 - Browser Specs And Final Verification

Status: pending. Dependencies: 120.1.

**Implementation prompt**

Update `app/tests/app.spec.ts` so the browser specs cover enemy numbers: a number appears when an enemy takes weapon-zone damage, is white, is above the enemy and stays bounded (cap of 16). Read any app-defined value from its source, never a copied literal. Then run `npm run verify` from `app/` and the full non-soak browser suite (`CI=true npm run test:e2e -- --grep-invert @soak`, delegated to the `verifier`) after the final change, and record both results in this phase's Execution and verification section and in the plan.

**Focused checks:** the new or updated specs fail first against the old behaviour where practical, then pass; a spec failing on deliberately changed behaviour is fixed to the recorded behaviour, never loosened.

**Acceptance:** `npm run verify` and the full non-soak browser suite pass after the last change and are recorded; the determinism and fingerprint tests pass unchanged.
