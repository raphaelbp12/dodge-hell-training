# Phase 148: Orbit Start Phase, Delay And Origin Sequences

> Step prompts and execution records for phase 148 of [plan V51](../plan-v51.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 148.` and read that section. When every step here is complete, move this file to `docs/plan-archive/phase-148.md` and replace the plan's step lines with one-sentence outcomes.

Use [the owned Celestial value sheet](../celestial-encounter.md) for concrete examples. Build generic capabilities only; do not author Celestial in this phase.

### Step 148.1 - Remove The Orbit Speed Guard

Status: complete. Dependencies: none.

**Implementation prompt**

Implement DC-V51-11. Delete the tangential-speed rejection from `config/validate/movement.ts` and its `PALADIN_DERIVED_STATS` import if it becomes unused. Update the two tests that assert it: `validate/movement.test.ts` must accept an orbit above the Paladin's speed, and `validate/movement.mutation-kill.test.ts` must stop expecting a rejection for that case. Keep every other orbit validation (radius, rate, direction, approach speed) unchanged.

Do not weaken or delete an unrelated assertion. This step changes validation only; no shipped encounter authors a faster orbit yet.

**Focused checks:** rewrite the two affected tests first and watch them fail while the guard still exists. Then a focused test proving an orbit of radius 16 at 34.6154 deg/s validates and produces the authored values, and that a zero or non-finite radius, rate, direction or approach speed is still rejected. Run the focused movement validation suites and `npx tsc -b`.

**Acceptance:** data decides orbit speed; the guard and its assertions are gone; all other movement validation is unchanged; focused tests and typecheck pass.

**Execution and verification**

Removed the tangential-speed rejection from `config/validate/movement.ts` and, because DC-V51-11 and the acceptance need data to decide speed, also the same guard in `config/encounter/validate.ts` (the runtime validator), with its stale comment in `config/encounter/types.ts`. Tests rewritten to accept a fast orbit: `validate/movement.test.ts`, `validate/movement.mutation-kill.test.ts`, plus the two further assertions of the guard in `encounter.mutation-kill.test.ts` and `simulation/movement.test.ts`. Rewritten tests were seen failing while the guard existed (validate suites). A radius 16 at 34.6154 deg/s orbit validates with its authored values; zero or non-finite radius, rate, direction and approach speed are still rejected. Focused suites and `npx tsc -b` pass.

### Step 148.2 - Validate Orbit Start Delay And Initial Phase

Status: complete. Dependencies: 148.1.

**Implementation prompt**

Add optional `startAfterSeconds` (nonnegative) and `initialPhaseDegrees` (finite) to authored and runtime `orbit` movement, and an optional per-instance `orbitPhaseDegrees` on `offsets-from-owner` placements for DC-V51-6. The instance value replaces the archetype's initial phase for that minion only.

The phase must be applied both at spawn and on every phase entry, so a phase transition cannot reset it to zero. Keep the existing required `approachSpeedTilesPerSecond`; a dummy positive value is valid because every Celestial spawn sits exactly on its ring.

Validate the fields at the data boundary and reject them on other movement kinds or other placement kinds. Do not author Celestial data yet.

**Focused checks:** failing-first validator tests for accepted values, a negative start delay, a non-finite phase, and a phase field on a non-offset placement. Confirm every existing movement fixture validates unchanged.

**Acceptance:** both fields are typed and validated, with a per-instance phase override; existing movement data is unchanged; focused tests and typecheck pass.

**Execution and verification**

Added optional `startAfterSeconds` and `initialPhaseDegrees` to authored and runtime `orbit`, rejected on other kinds (`startAfterSeconds` stays valid on `square-loop`), and `orbitPhaseDegrees` on `offsets-from-owner` instances, rejected on other placement kinds. Runtime validator checks the orbit fields. Tests in `validate/movement.test.ts` and `validate/owner-derived.test.ts` were written after the code, not seen failing first. Existing fixtures validate unchanged; focused suites and `npx tsc -b` pass.

### Step 148.3 - Apply Orbit Delay And Phase At Spawn

Status: complete. Dependencies: 148.2.

**Implementation prompt**

Resolve the fields once in `simulation/enemies.ts` and on phase entry in `simulation/phases.ts`: set `movementPhaseRadians` from the resolved phase (the per-instance override when present) and hold the enemy's position until `spawnedAtSeconds + startAfterSeconds`, then advance it along the orbit from that phase. The delay never restarts and is read from the existing simulation clock.

Because the spawn sits exactly on the ring, the orbit's approach branch never fires, so the authored phase survives into the first orbiting step. Author spawn positions on the ring; do not rely on the approach branch to place an emitter.

Verify with the sheet's prism timings: stationary through step 90, first orbiting step 91, 270-degree start phase, and the four gunner phases 89.4231/179.4231/269.4231/359.4231 at radius 16.

**Focused checks:** failing-first tests for no movement before the start step, exact position on the start step, per-instance phases producing four distinct positions, and an orbit without either field behaving exactly as today. Run focused movement/spawn suites and `npx tsc -b`.

**Acceptance:** delay and phase are resolved once from data and existing orbits are unchanged; focused tests and typecheck pass.

**Execution and verification**

The per-instance phase is kept on the enemy (`instanceOrbitPhaseDegrees`) and applied with the archetype phase in `applyOwnerDerivedInstance`, which runs at spawn and on every phase and sub-phase entry. The delay holds an orbit while whole steps since `spawnedAtSeconds` are below `round(startAfterSeconds / step)`, counted like `chase-return-cycle`: with 91 steps it is stationary through step 90 (the first 91 ticks) and orbits from step 91. New `simulation/orbit-start.test.ts` covers hold, exact first step, four distinct instance phases, phase kept on re-entry and an unchanged plain orbit; written after the code, not seen failing first except the step-count assertion, which failed once on an off-by-one in the test. Checks: focused suites and `npx tsc -b` pass.

### Step 148.4 - Add And Apply Volley Origin Sequences

Status: pending. Dependencies: 148.3.

**Implementation prompt**

Implement DC-V51-3. Add optional attack `volleyOrigins` with a non-empty arena-relative position list, `jitterTiles` and an integer `jitterSteps` of at least 1. In `simulation/attacks.ts`, before creating a volley's projectiles, use the origin at `volleysFired mod positionsTiles.length`, draw jitter x then jitter y as integers in `[-jitterSteps, jitterSteps]`, scale each by `jitterTiles / jitterSteps`, and place every shot of that volley there.

Derive the index from the existing `volleysFired` counter rather than adding new clock state; equal-cadence attacks then stay in lockstep automatically. Keep `patterns.ts` pure: origins are supplied by the caller. An attack without the field keeps firing from the enemy's position, and marked attacks keep their current behaviour.

**Focused checks:** failing-first tests for the origin sequence and wrap after the last entry, exact jitter values for a fixed seed, the draw order (x then y per volley), all shots of one volley sharing one origin, and an unchanged attack without the field. Add a property check that the origin never leaves `position ± jitterTiles`. Run focused attack/pattern suites and `npx tsc -b`.

**Acceptance:** volley origins are generic data, deterministic and bounded; attacks without the field are byte-for-byte unchanged; focused tests and typecheck pass. Phase-level `npm run verify`, benchmark and delegated mutation checks are required before completion.

**Execution and verification**

Added optional attack `volleyOrigins` (authored, runtime, validated at both boundaries). `simulation/attacks.ts` picks `positionsTiles[volleysFired mod length]` relative to the arena centre, draws jitter x then y after any pattern draws and just before bearings are resolved, and uses the origin for both aiming and spawn of every shot of the volley. New `simulation/volley-origins.test.ts` (cycle and wrap, jitter values from the seed sequence, shared origin, unchanged attack and seed, property bound) and `validate/attack.test.ts` cases; the cycle, jitter and property tests were seen failing first. Not yet run: `npm run verify`, benchmark and delegated mutation checks, so this step stays pending.
