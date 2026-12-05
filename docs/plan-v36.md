# Plan V36: Damage Numbers On The Entity That Takes The Damage

Phase 117. [The implementation plan](../implementation-plan.md) is the reusable process and the authority for how to work. This file is the authority for what phase 117 builds and why. It is not authorization to implement it by itself.

Multica issue SAFE-42. The player's damage numbers are anchored at the hit shard's position, so they appear in seemingly random places, and enemies show no damage numbers. This plan anchors every damage number on the entity that took the damage, with a small random horizontal spread, and shows it for enemies too through one shared mechanism.

## Sources And Decision Authority

- [The implementation plan](../implementation-plan.md): the reusable process.
- [Plan V24](plan-v24.md) D-24-6: hit numbers stay upright. [Plan V31](plan-v31.md): the weapon hit zone that damages enemies.
- `app/src/game/phaser/encounter.ts` (`addHitNumber`, `clearHitNumbers`, the hit-number loop in `drawEntities`), `app/src/game/phaser/presentation.ts` (`hitNumbers`), `app/src/game/config/palette.ts` (`hitNumber`), `AcceptedHit` in `app/src/game/models.ts`.
- This file: the decisions for phase 117. Later explicit user decisions override older statements; record changes here.
- The user's answers of 2026-12-04 to the `/brainstorm` questions 1-14, recorded below as D-36-1 to D-36-12.

## Completed Baseline

| Plan | Phases | Contents |
| ---- | ------ | -------- |
| [V35](plan-v35.md) | 116 | A respawning Crystal Worm with health in a smaller arena (in progress when this plan was written) |

## Confirmed Design

Stated as a delta against the current game:

- Today the player's number sits at the hit shard's position plus a deterministic lane offset (`shardId % 7`, 54 px apart), rises 28 px over 0.9 s, stays upright, and at most 16 are visible. Enemies show none.
- This plan changes only presentation. The simulation, damage rules, `rulesVersion`, `rules-fingerprint.json` and all data files stay unchanged.

## Recorded User Decisions - 2026-12-04

- **D-36-1. Anchor on the entity.** A number is placed at the damaged entity's own X, above its body, not at the shard's or the zone's position. (Questions 1a, 6a.)
- **D-36-2. Random horizontal spread.** The X offset is random, drawn from a presentation-only random source that never touches the simulation seed. The lane rule is removed. (Question 2a.)
- **D-36-3. Placement bounds.** Y is above the entity, starting from the existing gap value (`gapCssPixels`, 12). X stays inside the entity's collision hitbox width, and the same rule applies to enemies with their own width. (Questions 3, 12a.)
- **D-36-4. Enemy numbers show damage summed per enemy.** The weapon zone's damage to an enemy is summed and shown as one number at most every 0.25 s, per enemy. The player's numbers are still one per accepted hit. (Questions 4b, 11a.)
- **D-36-5. Colours.** The player's number keeps the existing `palette.hitNumber` fill (`#FF8FA3`, a light red) and stroke; the enemy's number is white (`#ffffff`) with the same stroke. (Questions 5b, 14a.)
- **D-36-6. Same behaviour otherwise.** Enemy numbers use the same size, rise, lifetime and upright rule as the player's. (Questions 5, 6a.)
- **D-36-7. Every damageable enemy.** All enemies that take damage show numbers through the same function. (Question 7a.)
- **D-36-8. One small shared mechanism.** A single shared module owns number creation, placement, ageing and cleanup for any entity. No "damageable entity" interface is added to the simulation. (Question 8a.)
- **D-36-9. Cap per entity.** At most 16 visible numbers per entity, so one entity's numbers cannot evict another's. (Questions 9b, 13a.)
- **D-36-10. No rules-version bump.** The change is presentation-only. (Question 10a.)
- **D-36-11. Anything else unchanged.** No new damage rules, no tuning UI, no change to which hits are accepted.
- **D-36-12. Colour wording.** The player's colour is kept as it is today. Pure red is not introduced. (Question 14a.)

## Architecture

One shared presentation module under `app/src/game/phaser/` (for example `damage-numbers.ts`) holds the number pool per entity: spawn(entity key, amount, colour), per-frame placement from an entity anchor and width, ageing, and clear. `encounter.ts` calls it for the player (from `AcceptedHit`) and for each enemy (from the summed zone damage). The random source and its range are injected so tests are deterministic.

## Target Data Shapes

`presentation.hitNumbers` loses `lanes` and `laneWidthCssPixels`, keeps the rest, and gains the enemy colour and the 0.25 s enemy summing interval as named constants with units. No simulation or data-file shape changes.

## Approved Scope And Review Gates

In scope: D-36-1 to D-36-12 only.

Out of scope: a damageable-entity abstraction in the simulation, a per-hit enemy number, critical-hit or healing numbers, any tuning UI, any change to damage rules.

Review gates:

- Failing test first for placement (X inside the hitbox width, Y above the entity), the per-entity cap, the 0.25 s summing and the colours. `npx tsc -b` passes.
- `npm run verify` from `app/` passes; the `verifier` runs the full non-soak browser suite before the pull request; browser specs that assert hit-number placement are fixed to the recorded behaviour.
- No `rulesVersion` bump and no fingerprint change.
- No commit, push or later phase without explicit authorization.

## Phase Index

| Phase | Title | Status | Dependencies |
| ----- | ----- | ------ | ------------ |
| 117 | Shared Damage Numbers For The Player And Enemies | complete | none |

## Phase 117: Shared Damage Numbers For The Player And Enemies

Steps live in [phase 117](plan/phase-117.md).

- Step 117.1 - Shared Damage-Number Module, Player Migrated: complete. Dependencies: none.
- Step 117.2 - Enemy Damage Numbers: complete. Dependencies: 117.1.
