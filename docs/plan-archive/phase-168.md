# Phase 168: Phases That End When Their Spawns Are Destroyed

> Part of [plan V60](../plan-v60.md). [The implementation plan](../../implementation-plan.md) is the authority for how to work; plan V60 is the authority for what this phase builds. Decisions cited as `DC-V60-n` are in that file.

### Step 168.1 - The `exitWhenSpawnsDestroyed` Field

Status: complete. Dependencies: none.

**Implementation prompt**

Add the optional phase field `exitWhenSpawnsDestroyed?: true` (DC-V60-2, DC-V60-7 to DC-V60-9). Follow `exitAfterClockSeconds` through the code: it touches the same places.

- `app/src/game/config/validate/monster.ts`: add the field to `AuthoredPhase` and read it in `validatePhase`. Accept only `true`. Reject it, with a path and a reason, on a phase whose `exitAfterSeconds` is null or whose phase-level `spawns` is absent. Reject it on the last phase in `validatePhases`. Where spawned archetype names are already checked against the catalogue, reject a spawned archetype without `health`.
- `app/src/game/config/encounter/types.ts` and `authored.ts`: add the field to `PhaseSpec` and carry it in `phaseSpecFromAuthored`, leaving the key out when it is not authored.
- `app/src/game/config/encounter/validate.ts`: enforce the same four rules on a hand-built configuration.
- `app/src/game/simulation/phases.ts`, `tryAdvancePhase`: the phase also ends when the field is set and no enemy in `state.enemies` has `spawnedByEnemyId === enemy.id` and an `archetypeId` listed in the phase's own `spawns`. This exit ignores the minimum dwell time. Every other path, including the drill jump, stays as it is.

Dead minions leave `state.enemies` in `applyWeaponDamage`, which runs before the phase transitions, so the phase ends on the step the last one dies. Do not add a counter to the state.

**Focused checks:** write `app/src/game/simulation/spawns-destroyed-phase.test.ts` first, modelled on `clock-phase.test.ts`. Cover:

- The phase does not end on its entry step, nor while one spawn lives.
- It ends on the step the last spawn dies, before `exitAfterSeconds`, and the boss can be hurt once the next phase's own window has passed.
- With a spawn alive it ends at `exitAfterSeconds`, and a spawn with `despawnOnExit: false` is still alive in the next phase.
- Without the field, destroying every spawn changes nothing.
- A live minion of the same archetype owned by another enemy does not hold the phase.
- A drill of the phase leaves it through the early exit and loops or clears as the drill selection says.
- Each validation rule, in both validators.

Run that file, `clock-phase.test.ts`, `drill-entry-spawns.test.ts`, the validation suites and `npx tsc -b`.

**Acceptance:** the field works as DC-V60-7 to DC-V60-9 describe, both validators reject every misuse, and no existing encounter's rules version or fingerprint changes.

**Execution and verification**

Added `exitWhenSpawnsDestroyed?: true` to `AuthoredPhase` and `PhaseSpec`, validated in `validate/monster.ts` and `encounter/validate.ts`, carried by `phaseSpecFromAuthored`, and read in `tryAdvancePhase`. Rejected, in both validators, with a message naming the field: a value other than `true`, a null `exitAfterSeconds`, absent or empty phase-level `spawns`, a spawned archetype without `health`, and the last phase. `tryAdvancePhase` ends the phase when no enemy owned by the boss has an archetype listed in the phase's own `spawns`; it ignores the dwell time and adds no state.

Tests added in `app/src/game/simulation/spawns-destroyed-phase.test.ts` (19). Seen failing first: the early-exit, other-owner, other-archetype and both drill tests, and every validation test. Passed before the code and kept as guards: "ends at exitAfterSeconds with a spawn alive" and "without the field nothing changes". A kill is simulated by removing the minion from `state.enemies`, which is what `applyWeaponDamage` does.

Checks: `spawns-destroyed-phase.test.ts`, `clock-phase.test.ts`, `drill-entry-spawns.test.ts` and `src/game/config`: 69 files, 1349 tests pass. `npx tsc -b`: no errors. Not run: `npm run verify`, mutation, browser and benchmark. No gameplay data, rules version or fingerprint changed.
