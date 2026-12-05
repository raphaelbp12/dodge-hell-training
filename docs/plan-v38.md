# Plan V38: Simulation Damage Events For Enemies

Phases 119-120. [The implementation plan](../implementation-plan.md) is the reusable process and the authority for how to work. This file is the authority for what phases 119 and 120 build and why. It is not authorization to implement them by itself.

Multica issue SAFE-45. Enemy damage numbers (plan V36, phase 117) are built by sampling each enemy's `healthHp` every frame, because the simulation emits no enemy damage event. A killing blow shows no number (the enemy leaves `state.enemies` in the same step), and every health drop counts, so weapon-zone damage cannot be told from other health loss. This plan adds a reusable per-step event output to the simulation, with an enemy-damaged event as its first kind, and rebuilds the enemy numbers from those events.

## Sources And Decision Authority

- [The implementation plan](../implementation-plan.md): the reusable process.
- [Plan V36](plan-v36.md) (D-36-1 to D-36-12) and [plan V31](plan-v31.md) (the weapon hit zone). Plan V36 is left untouched (D-38-12).
- `app/src/game/simulation/simulation.ts` (the weapon-zone loop that lowers `enemy.healthHp`, the step result with `acceptedHits` and `detonations`), `app/src/game/simulation/phases.ts` (phase-entry health set), `app/src/game/phaser/enemy-damage-window.ts`, `app/src/game/phaser/encounter.ts`, `app/tests/app.spec.ts`.
- This file: the decisions for phases 119 and 120. Later explicit user decisions override older statements; record changes here.
- The user's answers of 2026-12-05 to the `/brainstorm` questions 1-11, recorded below as D-38-1 to D-38-12.

## Completed Baseline

| Plan | Phases | Contents |
| ---- | ------ | -------- |
| [V36](plan-v36.md) | 117 | Damage numbers on the entity that takes the damage, for the player and enemies |

## Confirmed Design

Stated as a delta against the current game:

- Today the simulation returns `acceptedHits` and `detonations` per update, outside the state and the fingerprint. Enemy health loss has no output; the presentation samples `healthHp` every frame.
- This plan adds one more per-update output, outside the state and the fingerprint, and moves the enemy numbers onto it. No damage rule, balance value or data file changes.

## Recorded User Decisions - 2026-12-05

- **D-38-1. A reusable event output.** The step result gains one `events` array: a discriminated union where every event has a `kind` and the simulation `elapsedSeconds` of the step that caused it. The presentation layer filters by `kind`. `acceptedHits` and `detonations` stay as they are and are not migrated. (Questions 3, 5a, 8a.)
- **D-38-2. Not in the state, no version bump.** The events are a per-update output, not part of `SimulationState` or the fingerprint. `rulesVersion`, `rules-fingerprint.json` and the existing determinism and fingerprint tests do not change. (Question 3a, requirement 2.)
- **D-38-3. The `enemy-damaged` event.** Fields: `enemyId`, `archetypeId`, `amountHp`, `source` (`"weapon"` or `"other"`), `positionTiles`, `killed` and the common `elapsedSeconds`. It is emitted even when the hit kills the enemy and the enemy is removed or replaced in the same step. (Question 9a.)
- **D-38-4. `amountHp` is the HP actually lost.** It is clamped to the enemy's remaining health, never negative and never overkill. (Question 2a.)
- **D-38-5. Sources.** The weapon-zone damage emits `source: "weapon"`. A phase-entry health reset that lowers an enemy's health emits `source: "other"` with the HP lost. (Question 1b.)
- **D-38-6. A heal is a separate, prepared event.** A phase-entry reset that raises health emits an `enemy-healed` event (same fields as `enemy-damaged` except `source` and `killed`, `amountHp` positive). No amount is ever negative. Nothing consumes it and no green number is drawn: the green heal number is deferred (DEF D51). (Questions 10b, 11b.)
- **D-38-7. Only weapon damage is counted.** The presentation sums only `enemy-damaged` events with `source: "weapon"`, as D-36-4 says. (Requirement 4.)
- **D-38-8. Summing windows.** Windows are keyed by enemy id and use the events' `elapsedSeconds`: a window opens at the first event and closes 0.25 s later with one summed number. A `killed` event closes its window at once, so a killing blow's number appears immediately, with the full damage summed. (Questions 4b, 5a; D-36-4.)
- **D-38-9. Numbers at the event position.** Each number is created at the event's `positionTiles`, fixed in place, white, with the cap of 16 per enemy kept. The `healthHp` sampling and `flushGone` are removed. (Requirement 3.)
- **D-38-10. Two phases.** Phase 119 is the simulation events; phase 120 is the presentation rework, the browser specs and the final verification. (Question 6b.)
- **D-38-11. Replaces earlier decisions.** D-38-1 to D-38-9 replace D-36-8 (no simulation interface) and D-36-10 (no `rulesVersion` bump, presentation only), and D-36-1 to D-36-3 now describe enemy numbers fixed at the event position (the enemy is not tracked). Player numbers are unchanged. (Requirement 5.)
- **D-38-12. Plan V36 stays as written.** No edit to `plan-v36.md`. The V38 decisions state what they replace. (Question 7b.)

## Architecture

The simulation owns one event list per update, built next to `acceptedHits` and `detonations`; the weapon-zone loop and the phase-entry health set push events through one small helper, so a later feature (sounds, flashes, stats) adds a kind and reads the same array. `enemy-damage-window.ts` is rebuilt as a pure consumer of `enemy-damaged` events. Models, configuration and simulation stay independent of Phaser and React.

## Target Data Shapes

```ts
type SimulationEvent = EnemyDamagedEvent | EnemyHealedEvent;
// common: kind, elapsedSeconds (seconds)
// EnemyDamagedEvent: kind "enemy-damaged", enemyId, archetypeId, amountHp, source "weapon" | "other", positionTiles, killed
// EnemyHealedEvent: kind "enemy-healed", enemyId, archetypeId, amountHp, positionTiles
```

The step result gains `events: readonly SimulationEvent[]`. No state or data-file shape changes. The 0.25 s interval stays the existing named constant.

## Approved Scope And Review Gates

In scope: D-38-1 to D-38-12 only.

Out of scope: changing how player damage numbers work, any rule or balance change, migrating `acceptedHits` or `detonations` into `events`, drawing a heal number, sounds, hit flashes and stats (the array only prepares them).

Review gates:

- Failing test first for the event fields (including the kill-in-the-same-step and respawn cases), the clamped amount, the phase-entry sources, the summing window and the immediate flush on `killed`. `npx tsc -b` passes.
- The existing determinism and fingerprint tests pass unchanged.
- `npm run verify` from `app/` and the full non-soak browser suite (`CI=true npm run test:e2e -- --grep-invert @soak`, delegated to the `verifier`) run after the final change and are recorded in this plan.
- No `rulesVersion` bump and no fingerprint change.
- No commit, push or later phase without explicit authorization.

## Phase Index

| Phase | Title | Status | Dependencies |
| ----- | ----- | ------ | ------------ |
| 119 | Simulation Damage Events | complete | none |
| 120 | Enemy Numbers From Events | complete | 119 |

## Phase 119: Simulation Damage Events

Steps live in [phase 119](plan/phase-119.md).

- Step 119.1 - Event Output And Weapon Damage Events: complete. Dependencies: none.
- Step 119.2 - Phase-Entry Damage And Heal Events: complete. Dependencies: 119.1.

## Phase 120: Enemy Numbers From Events

Steps live in [phase 120](plan/phase-120.md).

- Step 120.1 - Rebuild Enemy Damage Windows On Events: complete. Dependencies: 119.1.
- Step 120.2 - Browser Specs And Final Verification: complete. Dependencies: 120.1.
