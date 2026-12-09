# Phase 142: Shade Chase/Return Movement

> Step prompts and execution records for phase 142 of [plan V47](../plan-v46.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 142.` and read that section. When every step here is complete, move this file to `docs/plan-archive/phase-142.md` and replace the plan's step lines with one-sentence outcomes.

Use [the owned Patience value sheet](../patience-encounter.md) for concrete timings. Implement one generic movement kind; no Patience id check or orbiter system.

### Step 142.1 - Capture Spawn Home And Validate The Cycle

Status: pending. Dependencies: 141.3.

**Implementation prompt**

Add spawn-home state and typed `chase-return-cycle` configuration for DC-V47-13:

- Capture each enemy's exact resolved spawn position in `EnemyState`, including exact offset-spawned minions.
- Validate lead-in, chase, return and stop durations, chase speed and strict chase-distance threshold from plan V47.
- Expose only necessary state through inspection; do not repurpose wander/orbit fields or add a general movement-track interpreter.
- Document the schedule from spawn age: lead-in 360 steps, chase 300, return 194, stop 110, repeating every 604 steps after the lead-in.

No shipped archetype uses the new kind until phase 140.

**Focused checks:** failing-first tests for spawn-home capture at nonzero/fractional offsets, valid cycle construction and invalid durations/speed/distances. Existing enemies without the movement kind need no new behavioural branch.

**Acceptance:** spawn home and cycle configuration are exact, typed and inspectable; existing spawn/movement behaviour remains unchanged; focused tests and typecheck pass.

### Step 142.2 - Implement Player Chase, Timed Return And Stop

Status: pending. Dependencies: 142.1.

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
