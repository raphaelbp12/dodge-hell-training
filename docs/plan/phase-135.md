# Phase 135: Owner Aim, Front Rings And Stepped Cadence

> Step prompts and execution records for phase 135 of [plan V45](../plan-v45.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 135.` and read that section. When every step here is complete, move this file to `docs/plan-archive/phase-135.md` and replace the plan's step lines with one-sentence outcomes.

Use only [the owned Miasma value sheet](../miasma-encounter.md) for concrete examples. Keep every new pattern and cadence generic and additive.

### Step 135.1 - Add Owner Aim To Existing Patterns

Status: complete. Dependencies: 134.3.

**Implementation prompt**

Add `aim: "owner"` to the aimed spread/scatter configuration for DC-V45-13:

- Extend authored/runtime pattern types and validation without changing existing aim variants.
- Add owner position to the pure `PatternContext` and supply it from `simulation/attacks.ts` using the enemy's existing ownership id.
- Resolve owner aim from the firing point to the owner's current position. The Miasma cube is stationary, but the generic mechanism must not silently substitute arena centre.
- Reuse the existing coincident-position fallback convention; do not draw a random fallback angle.
- Validate/report an unattached owner-targeted attack rather than crashing or silently aiming elsewhere.

Do not add an owner-aimed ring in this step; phase 135.2 needs only front ring orientation for blue volleys.

**Focused checks:** failing pattern tests first with an owner deliberately offset from arena centre and from the player. Prove spread and scatter point at that owner, including after the owner position changes between volleys, and that coincident positions are deterministic. Verify existing player/arena-centre/fixed/front tests and RNG draw counts remain unchanged.

**Acceptance:** owner aim is a typed reusable target with pure bearing resolution and no encounter conditional; all previous aim behaviour is unchanged; focused tests and typecheck pass.

**Execution and verification**

- Changed: `aim: "owner"` added to authored and runtime spread/scatter types and the authored validator; `PatternContext.ownerPositionTiles` resolved in `simulation/patterns.ts` (coincident positions fall back to the ring phase, as for player aim; a missing owner position throws `RangeError`); `attacks.ts` supplies the owner's current position from `spawnedByEnemyId` and, when the owner is gone, fires nothing for that volley instead of aiming elsewhere; `validateEncounterConfig` rejects an owner-aimed attack on an archetype no spawn creates.
- Checks: `npx vitest run src/game/simulation/patterns.test.ts src/game/simulation/owner-aim.test.ts` (pattern tests seen failing first; the simulation and validation tests in `owner-aim.test.ts` were written after the code and not seen failing); `npx vitest run src/game/simulation src/game/config src/research` passed; `npm run typecheck` and `npm run lint` clean.
- Acceptance: typed reusable owner target with pure bearing resolution and no encounter conditional (patterns tests); owner changes between volleys are followed (`owner-aim.test.ts`); earlier aim tests unchanged and passing; typecheck passes.

### Step 135.2 - Add Front Rings And Discrete Scatter Offsets

Status: complete. Dependencies: 135.1.

**Implementation prompt**

Implement DC-V45-14 and DC-V45-15 in the existing pattern system:

- Add optional ring `aim: "front"` with required finite `offsetDegrees`. Without `aim`, retain today's absolute initial-phase behaviour. Do not add player- or owner-aimed rings.
- A front ring starts from current enemy heading plus offset, then applies its existing arm spacing and per-burst progression. Blue's concrete verification case is three arms at +90 degrees from the changing square-loop heading.
- Add a discrete scatter form with non-empty finite `offsetChoicesDegrees`, mutually exclusive with continuous `coneDegrees`. Consume exactly one existing scatter draw per shot and select an equal-probability list entry by draw order.
- Verify the green owner branch uses `[0, -1, -2, -3]`; these are application-convention angles, not values to negate again at runtime.
- Preserve `one-of` as a flat wrapper. No nested wrappers and no new random source.

The gun does not need a new pattern: its two lasers use the existing front spread with two shots, 90-degree arc and -45-degree offset.

**Focused checks:** failing tests first for a three-arm front ring before and after a 90-degree movement turn, absolute rings unchanged, each discrete offset selected by the appropriate seeded draw, one draw per discrete scatter shot, invalid empty/non-finite lists, and rejection when both cone and discrete choices are authored. Verify the gun spread yields exactly heading -90 and heading for headings 0, 90 and 180.

**Acceptance:** front rings and discrete scatter are pure generic patterns with exact seeded draw counts; blue and gun geometry can be authored without new enemy types; all previous pattern tests pass; focused tests and typecheck pass.

**Execution and verification**

- Changed: ring `aim: "front"` with required `offsetDegrees` (arm 0 starts at heading plus offset; arm spacing and per-burst advance apply on top; the clock phase is ignored; other ring aims are rejected); scatter `offsetChoicesDegrees` (one draw per shot, `floor(draw * length)` picks the entry, added to the aim bearing as authored) exclusive with `coneDegrees`; runtime `ScatterPattern` is now an alias of the authored type; the front-aim heading requirement now also covers rings and `one-of` entries. `front-aim.test.ts` row "a front aim on a ring" replaced by "a player aim on a ring", since DC-V45-14 deliberately allows front rings.
- Checks: `npx vitest run src/game/simulation/pattern-front-discrete.test.ts` (new tests seen failing first, except the three regression guards: absolute ring, gun spread, flat one-of); `npx vitest run src/game/simulation src/game/config src/research` passed; typecheck and lint clean.
- Acceptance: three-arm front ring at heading +90 before and after a 90-degree turn, absolute rings unchanged, each offset picked by its draw, `[0, -1, -2, -3]` used as authored, one draw per shot, invalid lists and cone-plus-choices rejected, gun spread yields heading -90 and heading for headings 0, 90, 180.

### Step 135.3 - Add Stepped Cooldown Ramps And Preserve Draw Order

Status: complete. Dependencies: 135.2.

**Implementation prompt**

Add `cooldownStepRamp` beside the existing linear `cooldownRamp` for the owned cadence rule:

- Fields are `startSeconds`, `everySeconds`, `shortenSeconds`, `maxShortenSeconds`.
- At each step event from the attack/spawn timing origin, increase shortening by exactly one quantum, clamped to the maximum.
- Apply the current shortening to every cooldown choice only when scheduling a future rearm. Never modify an already pending `nextShotSeconds`.
- Make linear and stepped ramps mutually exclusive. Fixed cooldown/list validation and minimum-positive-cooldown checks must cover the new form.
- Preserve green's order: `one-of` target draw, selected pattern's discrete-offset draw when applicable, then post-burst cooldown choice. Movement and all deterministic patterns draw nothing.

The concrete acceptance cadence starts at 90/60 seconds, repeats every 60/60 seconds, shortens by 1/60 second, caps at 100/60 seconds, and changes `[120, 160, 200]/60` into `[20, 60, 100]/60`. Loom's existing linear ramp configuration and behaviour must remain unchanged.

**Focused checks:** failing cadence tests first for no reduction before step 90, exactly one-step reductions at 90 and 150, cap at step 6030, unchanged pending shots across a ramp event, seeded list choices at each stage, invalid ramp combinations and nonpositive results. Add a deterministic sequence test proving draw order and a regression proving existing fixed/list/linear-ramp tests pass unchanged.

**Acceptance:** stepped cadence exactly implements future-rearm-only quantum shortening with a cap; seeded draw order is documented and tested; existing cadence behaviour is unchanged; focused tests and typecheck pass. Phase-level `npm run verify`, benchmark and delegated changed-module mutation checks are required by plan V45 before marking the phase complete.

**Execution and verification**

- Changed: `cooldownStepRamp` (`startSeconds`, `everySeconds`, `shortenSeconds`, `maxShortenSeconds`) authored and runtime types, validators (mutually exclusive with `cooldownRamp`, positive fields, cap below the shortest cooldown) and `shortestCooldownSeconds`; new pure `simulation/step-ramp.ts` (`steppedShortenSeconds`, with a 1e-9 s tolerance for accumulated float error); `fireVariableCadence` subtracts it only when scheduling the next rearm, evaluated at the nominal due time like the linear ramp. Draw order is unchanged: one-of target, discrete offset draws, then cooldown choice.
- Checks: `npx vitest run src/game/simulation/cadence-step-ramp.test.ts` (seen failing first: module missing); `npx vitest run src/game/simulation src/game/config src/research` passed; typecheck and lint clean.
- Acceptance: no reduction before 90/60 s, one quantum at 90/60 and 150/60, cap at the 100th event, `[120, 160, 200]/60` becomes `[20, 60, 100]/60`, pending shot unmoved, seeded list choices and draw order tested, invalid combinations rejected, existing cadence tests pass. Not yet run: phase-level `npm run verify`, benchmark (touches `attacks.ts`) and delegated mutation, so the phase stays `pending` in the plan file.
