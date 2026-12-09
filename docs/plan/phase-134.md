# Phase 134: Owner-Derived Spawns And Square Loops

> Step prompts and execution records for phase 134 of [plan V45](../plan-v45.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 134.` and read that section. When every step here is complete, move this file to `docs/plan-archive/phase-134.md` and replace the plan's step lines with one-sentence outcomes.

The only gameplay values this phase may use as examples come from [the owned Miasma value sheet](../miasma-encounter.md). The phase builds generic capabilities, not a Miasma conditional or a shipped encounter.

### Step 134.1 - Validate Exact Opening And Derived Instance Configuration

Status: complete. Dependencies: none.

**Implementation prompt**

Extend the authored configuration and validation for DC-V45-4, DC-V45-11, DC-V45-12 and DC-V45-13:

- Add opening placement `{ rule: "arena-offset", offsetTiles }` beside the existing centre/ring rules in `config/validate/encounter-data.ts`, runtime encounter types and `config/encounter/build.ts` as needed.
- Add optional `headingFromOwnerBearingOffsetDegrees` to `offsets-from-owner` in `config/validate/monster.ts`.
- Add optional per-instance `initialAttackDelaySeconds` to an offset instance.
- Add `square-loop` to movement validation with positive `speedFromInitialOwnerDistancePerSecond`, nonnegative `startAfterSeconds`, positive `firstTurnAfterSeconds` and positive `turnIntervalSeconds`. Require the first turn to be after movement starts.
- Add optional attack `minimumOwnerDistanceTiles` validation. Its runtime meaning is strictly `initialDistance > threshold`, evaluated once at spawn.
- Add generic `encounter-sheet` to the tuning-source union without removing or renaming an existing source.

Keep all existing configuration forms valid and byte-for-byte behaviourally equivalent. Do not author Miasma data in this step. Reject ambiguous or unresolved derivation, negative/non-finite values, an offset-instance count mismatch as today, and fields used on the wrong placement kind.

**Focused checks:** write failing validator/build tests first for the exact cube offset `(-1.5, 0.5)`, owner-bearing offset -90 degrees, a 5-step-equivalent instance delay, distance threshold 8.75 and the square-loop timing fields. Cover malformed numbers, wrong-kind fields, a first turn before movement starts, and all pre-existing placement/cadence fixtures unchanged. Run the focused tests and `npx tsc -b` after the test changes.

**Acceptance:** every new shape is typed, validated and buildable without shipped Miasma data; existing encounter configuration validates unchanged; no simulation behaviour has changed; focused tests and typecheck pass.

**Execution and verification**

- Changed: `arena-offset` opening placement (authored, runtime, build, shape check at the offset); `headingFromOwnerBearingOffsetDegrees` and per-instance `initialAttackDelaySeconds` on `offsets-from-owner` (wrong-kind placement fields and a fixed heading beside a derived one are rejected); `square-loop` movement validation; attack `minimumOwnerDistanceTiles`; `encounter-sheet` tuning source.
- Checks: `npx vitest run src/game/config/validate/owner-derived.test.ts` (33 tests, seen failing first, now passing); `npx vitest run src/game` (1730 passed); `npm run typecheck` and `npm run lint` clean.
- Acceptance: every shape is typed, validated and buildable with no shipped Miasma data (new test file); existing configuration validates unchanged (full `src/game` run); no simulation behaviour changed by this step.


### Step 134.2 - Resolve Owner Geometry, Delay Overrides And Attack Eligibility Once

Status: complete. Dependencies: 134.1.

**Implementation prompt**

Implement spawn-time resolution in `simulation/phases.ts`, `simulation/enemies.ts` and `models.ts` following the existing ownership path:

- Place an `arena-offset` primary at arena centre plus its authored offset.
- For an owner-radial instance, compute `bearingFromInstanceToOwner + authoredOffset`, normalized into the application's clockwise heading convention.
- For `square-loop`, compute `initialOwnerDistance * speedFromInitialOwnerDistancePerSecond` once and store the resolved speed on the enemy. Use exact initial positions, not rounded table values.
- Apply a per-instance initial attack delay when clocks are created. One archetype must support different instance delays without cloning attacks.
- Evaluate `minimumOwnerDistanceTiles` once from the initial owner/instance positions. Keep attack and clock arrays in authored order; a disabled clock remains at its index and never fires.
- Store only necessary resolved runtime state. Do not add an encounter id, a continuous distance predicate, or per-tick owner-distance derivation.

Use a small synthetic configuration for focused tests, plus the owned sheet's exact vertical and horizontal portal offsets as verification examples. Verify the 8.75 threshold gives indices 3, 4 and 5 on each arm and therefore 12 eligible portals when phase 136 authors the full encounter.

**Focused checks:** failing tests first for off-centre owner placement, bottom/right portal heading signs, vertical speed 3.5 * 0.6 = 2.1, horizontal speed from `sqrt(4^2 + 0.5^2)`, two instances with different initial delays, strict exclusion at exactly 8.75, and disabled-clock index alignment. Prove existing spawn headings, delays, random draw order and Loom tests are unchanged.

**Acceptance:** all derivation happens once at spawn from exact owner geometry; one archetype covers varying instances; no per-tick gate or speed recomputation exists; existing behaviour is unchanged; focused tests and typecheck pass.

**Execution and verification**

- Changed: `resolveSpawnPosition` places an `arena-offset` primary; `resolveSpawn` derives an owner-radial heading (bearing to owner plus offset, normalized to [0, 2 pi)); `createEnemy` takes the owner position and an instance delay, overrides cadence clock delays, marks gated clocks `disabled` (strict `>`), and stores `squareLoopSpeedTilesPerSecond`; `updateAttackClock` skips a disabled clock.
- Checks: `npx vitest run src/game/simulation/owner-derived.test.ts` (seen failing first, 16 passing); `npx vitest run src/game` (1730 passed); typecheck and lint clean.
- Acceptance: derivation happens once at spawn from exact geometry (bottom 180, top 0, right 97.125 and left 262.875 degrees; speeds 2.1 and 2.418677; 12 of 24 sheet portals enabled; exactly 8.75 excluded); one archetype serves different delays; no per-tick gate or speed recomputation; existing spawn, delay and draw-order tests unchanged and passing.


### Step 134.3 - Implement Delayed Square-Loop Movement

Status: complete. Dependencies: 134.2.

**Implementation prompt**

Add the pure `square-loop` movement path in `simulation/movement.ts` using the existing simulation clock and `spawnedAtSeconds`:

- Hold position until `startAfterSeconds`.
- Travel linearly at the resolved spawn speed and current heading.
- Turn exactly +90 degrees at `firstTurnAfterSeconds + n * turnIntervalSeconds`, with times measured from spawn rather than movement start.
- If a fixed step crosses a turn, consume the pre-turn travel, update heading, and spend residual time on the new heading. Handle any event boundary without snapping to an axis-aligned square.
- Keep the updated heading available to attacks implemented in phase 135.
- Leave `square-orbit` and every other movement kind untouched.

Use the owned sheet's steps 100, 200, 400 and 800 as integration examples after converting to seconds. Include the initial 100-step partial leg and the 800-step moving-state repeat; do not incorrectly schedule the first turn 200 steps after movement starts.

**Focused checks:** failing tests first for stationary before step 100, movement at step 100, first turn at step 200, +90 heading changes, full-leg length twice initial distance, the partial first leg, residual travel across a turn, and repeat state after 800 steps. Add a property/contract check that travel never exceeds speed times elapsed active time and that existing `square-orbit` tests still pass unchanged. Run focused movement/spawn tests and `npx tsc -b`.

**Acceptance:** square-loop reproduces the generic delayed, sharp-turned path from typed data; existing movement is untouched; no Miasma branch or second clock exists; focused tests and typecheck pass. Phase-level `npm run verify`, benchmark and delegated changed-module mutation checks are required by plan V45 before marking the phase complete.

**Execution and verification**

- Changed: `advanceSquareLoopMovement` in `simulation/movement.ts`, driven by the simulation clock and `spawnedAtSeconds`; `updateMovement` leaves a square-loop enemy's heading to it, so turns update the heading without displacement.
- Checks: `npx vitest run src/game/simulation/owner-derived.test.ts` (seen failing first, passing); `square-orbit.test.ts` unchanged and passing; typecheck and lint clean. Not run here: `npm run verify`, benchmark and mutation checks, which plan V45 requires before the phase is marked complete.
- Acceptance: still before step 100, moving at 100, first turn at 200 with a 100-step first leg, +90 degree turns, 7-tile full leg for a 3.5-tile owner distance, residual travel across a turn, state repeating at 800 steps, and a travel-bound property test; no Miasma branch and no second clock.
