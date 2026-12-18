# Phase 168: Phases That End When Their Spawns Are Destroyed

> Part of [plan V60](../plan-v60.md). [The implementation plan](../../implementation-plan.md) is the authority for how to work; plan V60 is the authority for what this phase builds. Decisions cited as `DC-V60-n` are in that file.

### Step 168.1 - The `exitWhenSpawnsDestroyed` Field

Status: pending. Dependencies: none.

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
