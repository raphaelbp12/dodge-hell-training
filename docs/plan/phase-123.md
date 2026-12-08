# Phase 123: Square Path, Centre Aim And Random Timing

> Step prompts for phase 123 of [plan v40](../plan-v40.md), whose general sections stay the authority for how to work; [the implementation plan](../../implementation-plan.md) covers the reusable process. Read only this introduction and the requested step: grep `^### Step 123.` for it.

Every step in this phase adds a mechanic no existing encounter uses. An encounter that does not use it draws no new random number and behaves exactly as before. The Killer Bee Queen and Crystal Worm data, behaviour, `rulesVersion` values and fingerprints must not change; a step that cannot keep them stops and reports. Each step keeps the tagger compiling and its tests passing with the smallest change; editing support is phase 125.

### Step 123.1 - Square-Path Movement

Status: pending. Dependencies: 122.2.

**Implementation prompt**

Add the movement kind `square-orbit` with one field, `speedTilesPerSecond` (DC-V40-10, DC-V40-11). Extend `AuthoredMovement` and `validateMovement` in `config/data.ts`, `MovementSpec` in `config/encounter.ts`, and `advanceEnemyMovement` in `simulation/simulation.ts`, beside `advanceOrbitMovement`. The enemy travels the axis-aligned square around the arena centre whose half-side is the enemy's own Chebyshev distance from the centre, `max(|dx|, |dy|)`, so the square needs no authored radius and the same monster file serves any track. It moves at the authored speed, turns at each corner without losing distance, and travels the way it faces: of the two directions along its side, the one closer to its current `headingRadians`. Its heading follows its motion through the existing heading update. An enemy exactly at the arena centre does not move. Keep the function pure apart from the enemy state it already owns; store new state only if the direction cannot be kept from the heading, and say why in the execution record. `movementSpeedTilesPerSecond` returns the authored speed for this kind. This step changes the simulation's hot path.

**Focused checks:** a failing-first test that an enemy starting at (5, 0) facing south is at (5, 5) after travelling 5 tiles and continues west; an enemy at the same point facing north goes the other way round; over a full lap the enemy never leaves the square, covers `speed × time` and returns to its start; a step that crosses a corner spends the remaining distance on the next side; an enemy starting on a corner travels the side its heading points along; the validator rejects a zero, negative or non-finite speed. Add a property test that the Chebyshev distance stays constant within a numerical tolerance.

**Acceptance:** focused tests and `npx tsc -b` pass; existing movement tests pass unchanged.

### Step 123.2 - Aim At The Arena Centre

Status: pending. Dependencies: none.

**Implementation prompt**

Add the aim `arena-center` to spread and scatter patterns (DC-V40-12). Extend the aim validator in `config/data.ts`, the pattern types and their validation in `config/encounter.ts`, and the aim resolution in `simulation/patterns.ts`, next to the `fixed` and `front` cases. The centre bearing is the direction from the emitter's position to the arena's `centerTiles`; pass the centre into the pattern context the same way the enemy heading is passed, without reaching into simulation state from `patterns.ts`. When the emitter is exactly at the centre, use the enemy's heading. Extend every exhaustive switch on the aim, including the phase dossier's coverage code and the tagger's aim list, with the smallest correct case.

**Focused checks:** a failing-first test that a single-shot spread with `aim: "arena-center"` from (10, 0) flies due west, and from (0, −5) due south; a scatter with this aim stays inside its cone around the centre bearing; an emitter at the centre fires along its heading; `player`, `front` and `fixed` aims resolve as before.

**Acceptance:** focused tests and `npx tsc -b` pass; the dossier and tagger tests pass.

### Step 123.3 - One Pattern Picked Per Shot

Status: pending. Dependencies: 123.2.

**Implementation prompt**

Add the pattern kind `one-of` (DC-V40-13): `{ "kind": "one-of", "patterns": [...] }`, where each entry is an existing ring, spread or scatter pattern. Extend `AuthoredAttackPattern` and `validateAttackPattern` in `config/data.ts`, `AttackPattern` and `patternFromAuthored` in `config/encounter.ts`, and the place in the simulation that resolves a pattern into bearings when a shot fires. For each shot, draw one number from the seeded generator and resolve the entry it selects, each entry with equal chance; the selected entry then resolves exactly as it would on its own, including its own draws. The validator rejects an empty list, a list of one entry, and a nested `one-of`. Add the draw to the documented per-tick draw order (K11): the selection draw comes before the selected pattern's own draws. An attack with any other pattern kind draws nothing new. This step changes the simulation's hot path.

**Focused checks:** a failing-first test that with a fixed seed an attack with two entries fires the expected sequence of entries, and that the same seed repeats it; over many shots both entries occur and their share is near one half; a scatter entry keeps its own cone draw after the selection draw; the validator rejects each invalid case above; an existing encounter's run with a fixed seed is identical before and after this step.

**Acceptance:** focused tests and `npx tsc -b` pass; the determinism tests pass unchanged; the draw-order comment names the new draw.

### Step 123.4 - Cooldown List And Linear Ramp

Status: pending. Dependencies: 123.3.

**Implementation prompt**

Extend the attack cadence with two optional fields (DC-V40-14, DC-V40-15), as shown in plan V40's Target Data Shapes. `cooldownChoicesSeconds` is a list of at least two positive cooldowns; when present it replaces `cooldownAfterLastShotSeconds`, exactly one of the two must be authored, and after each burst one entry is picked with the seeded generator, each with equal chance. `cooldownRamp` is `{ startSeconds, shortenSecondsPerSecond, maxShortenSeconds }`: from `startSeconds` on the attack's own clock, every cooldown, whether fixed or picked, is shortened by `shortenSecondsPerSecond × (elapsed − startSeconds)`, limited to `maxShortenSeconds`. The validator rejects a ramp that could bring any cooldown to zero or below, and negative or non-finite values. Extend `AuthoredAttackCadence` and `validateAttackTiming` in `config/data.ts`, the runtime cadence in `config/encounter.ts` and the cadence clock in the simulation. Add the cooldown draw to the documented draw order (K11); a cadence without the list draws nothing new. Marks-based timing is not changed. This step changes the simulation's hot path.

**Focused checks:** a failing-first test that with a fixed seed a cadence with three choices produces the expected sequence of waits and that the same seed repeats it; without a ramp every wait is one of the choices; with a ramp a wait that starts after `startSeconds` is shorter by the expected amount and never by more than `maxShortenSeconds`; a fixed cooldown with a ramp shortens the same way; the validator rejects both cooldown fields together, neither, a one-entry list, and a ramp that reaches zero; an existing encounter's run with a fixed seed is identical before and after this step.

**Acceptance:** focused tests and `npx tsc -b` pass; the Killer Bee Queen and Crystal Worm fingerprints and `rulesVersion` values are unchanged; `npm run bench` against `main` passes the benchmark gate for this phase; `npm run verify` from `app/` passes and is recorded here, with the mutation diff for the changed mutated modules delegated to the `verifier`.

## Execution record (statuses unchanged)

- 123.1: `square-orbit` added to `AuthoredMovement`, `MovementSpec`, `validateMovement`, `validateMovementSpec`, `movementSpeedTilesPerSecond` and `advanceSquareOrbitMovement` (simulation.ts). No new state: the way round is read from `headingRadians` each step (forward or backward along the clockwise perimeter coordinate, whichever the heading favours; a tie goes clockwise). Tests: `app/src/game/simulation/square-orbit.test.ts` (seen failing first), including a property test on constant Chebyshev distance. The validator message for an unknown movement kind is unchanged, because an existing test asserts it.
- 123.2: aim `arena-center` on spread and scatter (authored and runtime types, `validateAim`, `resolveAimBearingRadians`); `PatternContext.arenaCenterTiles` is filled in `fireVolley`. At the centre it uses the enemy heading. Tests appended to `patterns.test.ts` (seen failing first). The tagger's aim list is not extended (phase 125).
- 123.3: `one-of` pattern (`OneOfPattern`, `AuthoredOneOfPattern`, validator, `patternFromAuthored`, `validatePatternShape`, `shotsPerVolley` = largest entry). `fireVolley` draws the selection first, then the entry's own scatter draws; K11 comment updated. A ring inside a `one-of` does not rotate (the clock rotates only a top-level ring). The tagger treats a `one-of` attack as "no-attack" (`studyMigrate.ts`). Tests: `one-of.test.ts` (seen failing first, except the draw-count test that already held).
- 123.4: `cooldownChoicesSeconds` and `cooldownRamp` on the cadence (`AttackCadence` is now `AuthoredAttackCadence`; the fixed cooldown became optional, exactly one form required). A cadence with a list or ramp keeps `nextShotSeconds` on the clock (`fireVariableCadence`); other cadences keep the closed form and draw nothing new. The ramp is measured from the scheduled time of the last shot of a burst. `shortestCooldownSeconds` bounds the live-shard count. The debug timing reset also clears `nextShotSeconds`. Tests: `cadence-variable.test.ts` (seen failing first).
- Checks run: focused vitest over `src/game` and `src/research` (only the known CRLF "canonical text" failure) and `npx tsc -b` (clean). Not run: `npm run verify`, bench, mutation, browser tests.
