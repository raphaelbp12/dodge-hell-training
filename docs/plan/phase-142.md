# Phase 142: Shade Chase/Return Movement

> Step prompts and execution records for phase 142 of [plan V47](../plan-v47.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 142.` and read that section. When every step here is complete, move this file to `docs/plan-archive/phase-142.md` and replace the plan's step lines with one-sentence outcomes.

Use [the owned Patience value sheet](../patience-encounter.md) for concrete timings. Implement one generic movement kind; no Patience id check or orbiter system.

### Step 142.1 - Capture Spawn Home And Validate The Cycle

Status: complete. Dependencies: 141.3.

**Implementation prompt**

Add spawn-home state and typed `chase-return-cycle` configuration for DC-V47-13:

- Capture each enemy's exact resolved spawn position in `EnemyState`, including exact offset-spawned minions.
- Validate lead-in, chase, return and stop durations, chase speed and strict chase-distance threshold from plan V47.
- Expose only necessary state through inspection; do not repurpose wander/orbit fields or add a general movement-track interpreter.
- Document the schedule from spawn age: lead-in 360 steps, chase 300, return 194, stop 110, repeating every 604 steps after the lead-in.

No shipped archetype uses the new kind until phase 144.

**Focused checks:** failing-first tests for spawn-home capture at nonzero/fractional offsets, valid cycle construction and invalid durations/speed/distances. Existing enemies without the movement kind need no new behavioural branch.

**Acceptance:** spawn home and cycle configuration are exact, typed and inspectable; existing spawn/movement behaviour remains unchanged; focused tests and typecheck pass.

**Execution and verification**

Added `EnemyState.spawnHomeTiles` (copy of the exact resolved spawn position, set in `createEnemy`), the `chase-return-cycle` variant in `MovementSpec` and `AuthoredMovement`, authored validation in `validateMovement` (all six fields positive) and `validateMovementSpec`, and its chase speed in `movementSpeedTilesPerSecond`. The schedule is documented on `advanceChaseReturnMovement`. Checks: `npx vitest run src/game/simulation/chase-return.test.ts src/game/config` passed (878 tests, new tests seen failing first); `npx tsc -b` and `npm run lint` clean. Acceptance: home capture at fractional offsets and cycle/invalid-value tests in `chase-return.test.ts`; existing config suites pass unchanged; no shipped archetype uses the kind.


### Step 142.2 - Implement Player Chase, Timed Return And Stop

Status: complete. Dependencies: 142.1.

**Implementation prompt**

Implement `chase-return-cycle` in `simulation/movement.ts` using existing chase/point-travel helpers and `spawnedAtSeconds`:

- Hold through the lead-in.
- During chase, move toward only the player at authored speed when centre distance is strictly below the threshold; otherwise stay still.
- At return entry, derive direct-to-home speed from current distance and the full return duration.
- Travel toward home during return, snap exactly home at its end, and hold through stop.
- Repeat chase/return/stop every 604 steps after the initial lead-in.
- Preserve residual movement and deterministic boundaries at fixed-step event crossings.
- Do not move or rotate attack emitters through a separate clock and do not rebuild attacks on segment changes.

Verify with the owned timings 360/660/854/964, speed 2 tiles/s and threshold 11.375 tiles. Add a synthetic archetype with a fixed ring running through every segment and prove its volley schedule never resets.

**Focused checks:** failing-first tests for stationary lead-in, chase inside/outside the strict threshold, player-only targeting, exact return duration, home snap, stop, second chase at 964, fractional-offset home, event-boundary travel and uninterrupted ring clocks. Existing movement suites must pass unchanged.

**Acceptance:** one generic movement kind reproduces the complete repeating Shade cycle while attacks continue independently; no subphases, orbiters, second clock or encounter branch exists; focused tests and typecheck pass. Phase-level `npm run verify`, benchmark and delegated mutation checks are required before completion.

**Execution and verification**

`advanceChaseReturnMovement` in `simulation/movement.ts` derives the segment from whole steps since `spawnedAtSeconds`, reusing `pursueBody` and `movePointToward`; the return covers `distance / remainingReturnSteps` per step (constant speed) and the last return step snaps exactly home. Tests in `chase-return.test.ts` cover lead-in, strict threshold, return duration and snap, stop, second chase at step index 964 and, after review, three strengthened checks: player-only targeting with two nearer decoy enemies (a straight-line path to the player is asserted), event-boundary travel (uneven frames that each cross steps 360, 660, 854 and 964 reproduce the whole-step positions exactly, so the fixed-step accumulator carries the residual and `advanceChaseReturnMovement` needs none of its own, being a pure function of whole steps), and a synthetic fixed 4-arm ring (first volley step 50, then every 100) whose volley ticks 50..1050 and shard count equal a stationary twin's across all segments. Focused tests, `npx tsc -b` and `npm run lint` pass. The phase-level `npm run verify`, benchmark and delegated mutation checks were not run in this session and remain required before the phase is accepted.

