# Phase 117: Shared Damage Numbers For The Player And Enemies

> Step prompts for phase 117 of [plan v36](../plan-v36.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 117.` for it.

### Step 117.1 - Shared Damage-Number Module, Player Migrated

Status: complete. Dependencies: none.

**Implementation prompt**

Extract the player's hit-number code (`addHitNumber`, `clearHitNumbers` and the placement loop in `drawEntities` in `app/src/game/phaser/encounter.ts`) into one shared module that works for any entity key (D-36-8). Place each number at the entity's X plus a random X offset kept inside the entity's collision hitbox width, and above the entity by the existing `gapCssPixels` plus the rise (D-36-1 to D-36-3). Use an injected presentation-only random source, never the simulation seed. Remove `lanes` and `laneWidthCssPixels` from `presentation.hitNumbers`. Cap visible numbers at 16 per entity (D-36-9). Keep the player's colour (D-36-5), the stay-upright rule and the lifetime. Make no simulation change.

**Focused checks:** failing-first tests that a number's X is within the hitbox width and its Y is above the entity for many random draws, that the cap is per entity, that clearing removes every number, and that the random source is injected.

**Acceptance:** focused tests and `npx tsc -b` pass; the player's numbers appear on the player in the game; no `rulesVersion` change.

**Execution and verification**

- Changed: new `app/src/game/phaser/damage-numbers.ts` (hitbox width, random X offset, Y rise, `DamageNumberField` with injected random source, per-entity cap, ageing, clear) and its test; `encounter.ts` uses it for the player; `lanes` and `laneWidthCssPixels` removed and `maxVisible` renamed `maxPerEntity` in `presentation.ts`. No simulation change.
- Checks: new test seen failing first (module missing), then 6 passed; `npx vitest run src/game/phaser` 106 passed; `npx tsc -b` and `npx oxlint --deny-warnings` clean.
- Verified: `npm run verify` passes and the full non-soak browser suite passes (53 passed); the player path is unchanged in behaviour and anchored on the player. Status `complete`.

### Step 117.2 - Enemy Damage Numbers

Status: complete. Dependencies: 117.1.

**Implementation prompt**

For every enemy that takes weapon-zone damage, sum the damage per enemy and spawn one number through the shared module at most every 0.25 s (D-36-4, D-36-7), anchored on the enemy's X above its body with its own width (D-36-1, D-36-3). Colour it white with the same stroke (D-36-5); size, rise, lifetime and upright rule match the player's (D-36-6). Add the interval and the colour as named constants with units in `presentation.ts` and `palette.ts`. Clear enemy numbers on restart like the player's.

**Focused checks:** failing-first tests that damage inside one 0.25 s window yields one summed number, that the next window yields another, that two enemies keep separate numbers and caps, and that the enemy colour is white.

**Acceptance:** focused tests and `npx tsc -b` pass; `npm run verify` passes; the `verifier` runs the full non-soak browser suite and fixes affected specs to the recorded behaviour; no `rulesVersion` or fingerprint change.

**Execution and verification**

- Changed: new `enemy-damage-window.ts` (per-enemy window summing health loss, read from `healthHp` changes so the simulation is untouched) and its test; `encounter.ts` spawns enemy numbers through the shared module, keyed by enemy id and sized by the archetype hitbox; `enemyIntervalSeconds: 0.25` and `enemyColor` in `presentation.ts`, `enemyHitNumber` (white) in `palette.ts`; cleared with the player's on restart.
- Checks: new test seen failing first (module missing), then passing; phaser tests 106 passed; `npx tsc -b` and `npx oxlint --deny-warnings` clean.
- `npm run verify` passed; full non-soak browser suite: 53 passed, no spec needed changes. No `rulesVersion` or fingerprint change.
- Review fixes: enemy numbers now flush the pending damage of an enemy that dies or leaves (`flushGone` after observing live enemies, via the pure `addEnemyDamageNumbers` helper) and numbers already shown keep their last owner anchor and finish their life; X is drawn inside the real hitbox range `[minX, maxX]` (asymmetric -0.5..0.75 tested) instead of a centred width; only health drops are counted and healing never nets against loss (tested; the simulation exposes no way to tell weapon-zone damage from other health loss, so numbers stay drop-based, and the killing blow itself is unobservable once the enemy is removed, so only damage seen up to the last sample is flushed); the Y test now uses varied draws; new wiring tests cover keys by enemy id, archetype sizing, final flush, per-enemy caps and restart clearing. `app/tests/app.spec.ts` now asserts the 16 cap and the `-128` text on the player's numbers only (`shardId` not null); written, not run. Focused phaser tests 113 passed; `npx tsc -b` and `npx oxlint --deny-warnings` clean. Status `complete`.
