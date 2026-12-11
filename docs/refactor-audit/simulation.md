# Refactor audit: app/src/game/simulation/ and app/src/game/models.ts

Read-only audit. No DEFERRED-REGISTER match was found for any finding (docs/deferred-work.md D09 mentions `constrainToArena` only for an unrelated `ENCOUNTER_CONFIG` read, already fixed).

## SIM-1: The float time tolerance `x * Number.EPSILON * 16` is written 9 times, and `isDue` is private
- Principle: DRY
- Tags: HOT-PATH
- Sites: `app/src/game/simulation/attacks.ts:103-106`, `attacks.ts:125-128`, `attacks.ts:178-183` (the `isDue` helper), `spawning.ts:91-95`, `spawning.ts:120`, `spawning.ts:160`, `bombs.ts:77`, `projectiles.ts:317`, `simulation.ts:64-65`, `marks.ts:15-19`, `conditions.ts:119`
- Evidence:
  - `attacks.ts:127`: `const toleranceSeconds = Math.max(state.elapsedSeconds, dueSeconds) * Number.EPSILON * 16;` followed by `if (state.elapsedSeconds + toleranceSeconds < dueSeconds) return;`
  - `attacks.ts:181-182` (inside `isDue`): `const toleranceSeconds = Math.max(state.elapsedSeconds, dueSeconds) * Number.EPSILON * 16;` / `return state.elapsedSeconds + toleranceSeconds >= dueSeconds;`
  - `spawning.ts:120`: `if (state.elapsedSeconds + dueSeconds * Number.EPSILON * 16 < dueSeconds) return;`
  - `bombs.ts:77` and `projectiles.ts:317`: `const boundaryToleranceSeconds = <x>.lifetimeSeconds * Number.EPSILON * 16;`
  - `updateSpawns` (`spawning.ts:91-95`) repeats the `Math.max(elapsed, due) * EPSILON * 16` block once more.
- Fix: new `app/src/game/simulation/float-tolerance.ts` exporting `roundingToleranceSeconds(magnitudeSeconds: number): number` (returns `magnitude * Number.EPSILON * 16`, the one place the 16 lives) and `hasReached(elapsedSeconds: number, dueSeconds: number): boolean` (the current `isDue` body). Move `isDue` out of attacks.ts. Callers afterwards: `updateAttackClock` and `fireVariableCadence` use `hasReached` (or invert it), `updateSpawns`, `updateSpawnWaves` and `despawnAgedEnemies` use `hasReached` (for elapsed >= due, `max(elapsed, due)` and `due` give the same boolean, so the result is identical), `bombs.ts`, `projectiles.ts`, `simulation.ts`, `marks.ts`, `conditions.ts` call `roundingToleranceSeconds`. Keep the multiplication order so floats match bit for bit. Keep the existing `Stryker disable` comments beside the one `Math.max` in the helper.
- Tests covering the sites: `attacks.mutation-kill.test.ts`, `cadence-variable.test.ts`, `cadence-step-ramp.test.ts`, `probabilistic-attack.test.ts`, `spawn-waves.test.ts`, `spawning.mutation-kill.test.ts`, `bombs.test.ts`, `projectiles.test.ts`, `marks.test.ts`, `bleeding.test.ts`, `simulation.test.ts`
- Size: M
- Confidence: high

## SIM-2: `pointOnRing` exists in geometry.ts but five sites compute `center + (cos, sin) * radius` inline
- Principle: DRY
- Tags: HOT-PATH
- Sites: `app/src/game/simulation/geometry.ts:713-722` (the helper), `movement.ts:70-75`, `movement.ts:84-90`, `movement.ts:286-289`, `patterns.ts:69-74` (`shotSpawnTiles`), `bombs.ts:20-26` (`resolveBombDestination`)
- Evidence:
  - `geometry.ts:719-720`: `x: center.x + Math.cos(bearingRadians) * radiusTiles,` / `y: center.y + Math.sin(bearingRadians) * radiusTiles,`
  - `movement.ts:72-73`: `x: arenaCenterTiles.x + Math.cos(bearingRadians) * movement.radiusTiles,` / `y: arenaCenterTiles.y + Math.sin(bearingRadians) * movement.radiusTiles,`
  - `patterns.ts:71-72`: `x: emitterTiles.x + Math.cos(bearing.bearingRadians) * bearing.emitterRadiusTiles,` / `y: ... Math.sin(...)`
  - `bombs.ts:23-24`: `x: spawnTiles.x + Math.cos(bearingRadians) * bomb.rangeTiles,`
  - `phases.ts:130` and `spawning.ts:~41` already call `pointOnRing`, so the helper is the intended one.
- Fix: replace each inline block with `pointOnRing(center, radiusTiles, bearingRadians)` (import from `./geometry`). `shotSpawnTiles` becomes `pointOnRing(emitterTiles, bearing.emitterRadiusTiles, bearing.bearingRadians)`; `resolveBombDestination` becomes `pointOnRing(spawnTiles, bomb.rangeTiles, bearingRadians)`; the orbit and wander sites in movement.ts call it directly. The expression is identical, so results are bit identical. No new allocation (the helper builds the one object the inline code built).
- Tests covering the sites: `geometry.mutation-kill.test.ts` (pointOnRing), `movement.test.ts`, `orbit-start.test.ts`, `patterns.test.ts`, `bombs.test.ts`, `bombs.property.test.ts`, `bomb-split-characterization.test.ts`
- Size: S
- Confidence: high

## SIM-3: Point-to-point distance `Math.hypot(a.x - b.x, a.y - b.y)` is written inline at 5 sites
- Principle: DRY
- Tags: HOT-PATH
- Sites: `app/src/game/simulation/movement.ts:230-233`, `movement.ts:247-250`, `movement.ts:275-278`, `enemies.ts:70`, `geometry.ts:580-583`
- Evidence:
  - `movement.ts:230-233`: `const distanceTiles = Math.hypot(enemy.positionTiles.x - playerTiles.x, enemy.positionTiles.y - playerTiles.y,);`
  - `movement.ts:247-250`: `const remainingTiles = Math.hypot(home.x - enemy.positionTiles.x, home.y - enemy.positionTiles.y,);`
  - `enemies.ts:70`: `: Math.hypot(spawnPositionTiles.x - owner.x, spawnPositionTiles.y - owner.y);`
  - `geometry.ts:580-583`: `Math.hypot(vertex.x - arena.centerTiles.x, vertex.y - arena.centerTiles.y) <= arena.radiusTiles + toleranceTiles`
- Fix: add `export function distanceBetween(a: Vector2, b: Vector2): number { return Math.hypot(a.x - b.x, a.y - b.y); }` to `app/src/game/simulation/geometry.ts`. Callers: the five sites above (the `a` and `b` order does not change the result because `hypot` squares). Optionally also the `Math.hypot(offsetX, offsetY)` sites after an offset is computed (`spawning.ts:29`, `movement.ts:56`) are NOT converted since they reuse the offsets for `atan2`. A shared `radiusOf(vertices)` (`Math.max(...vertices.map(hypot))`) also appears at `enemies.ts:12`, `geometry.ts:253-257`, and outside this area at `config/encounter/build.ts:352`; fold it in only if the owner wants the wider cleanup.
- Tests covering the sites: `chase-return.test.ts`, `movement.test.ts`, `owner-derived.test.ts`, `geometry.test.ts`, `geometry.property.test.ts`
- Size: S
- Confidence: high

## SIM-4: Vector difference `{ x: end.x - start.x, y: end.y - start.y }` is hand-built in 8 places
- Principle: DRY
- Tags: HOT-PATH
- Sites: `app/src/game/simulation/combat.ts:257-259`, `projectiles.ts:196-203`, `projectiles.ts:229-231`, `geometry.ts:182-185`, `geometry.ts:272-275`, `geometry.ts:522-525`, `geometry.ts:731-734`, `geometry.ts:834-837`
- Evidence:
  - `combat.ts:257,259`: `{ x: enemyEnd.x - enemyStart.x, y: enemyEnd.y - enemyStart.y },` and `{ x: playerEnd.x - playerStart.x, y: playerEnd.y - playerStart.y },`
  - `projectiles.ts:229,231`: `{ x: shardEnd.x - shardStart.x, y: shardEnd.y - shardStart.y },` and `{ x: playerEnd.x - playerStart.x, y: playerEnd.y - playerStart.y },`
  - `geometry.ts:182-185` and `272-275`: `const relativeDisplacementTiles = { x: firstDisplacementTiles.x - secondDisplacementTiles.x, y: firstDisplacementTiles.y - secondDisplacementTiles.y, };`
  - `geometry.ts:731-734`: `const offsetTiles = { x: candidatePositionTiles.x - arena.centerTiles.x, y: candidatePositionTiles.y - arena.centerTiles.y, };`
- Fix: add `export function offsetBetween(from: Vector2, to: Vector2): Vector2 { return { x: to.x - from.x, y: to.y - from.y }; }` to `app/src/game/simulation/geometry.ts` (next to `distanceBetween` from SIM-3). Every call replaces one object literal with one call that builds the same single object, so no allocation is added; confirm V8 inlines it with `npm run bench`. Callers afterwards: all eight sites. `shardOverlapsPlayer`'s `relativeStart` and `relativeEnd` (projectiles.ts:196-203) differ in argument pairing, so only the displacement literals convert there.
- Tests covering the sites: `combat.mutation-kill.test.ts`, `projectiles.test.ts`, `projectiles.property.test.ts`, `geometry.test.ts`, `geometry.property.test.ts`, `geometry.mutation-kill.test.ts`
- Size: S
- Confidence: medium (the gain is small per site, the value is naming the operation)

## SIM-5: `degreesToRadians` exists but four sites inline `* Math.PI / 180`; the reverse conversion is inline too
- Principle: DRY
- Tags: HOT-PATH
- Sites: `app/src/game/config/encounter/build.ts:97-98` (the helper), `enemies.ts:79`, `phases.ts:145`, `phases.ts:155-158`, `patterns.ts:62-64`, `projectiles.ts:66-68`, `projectiles.ts:94-96`, `patterns.ts:262-263` (radians to degrees)
- Evidence:
  - `build.ts:97-98`: `export const degreesToRadians = (degrees: number): number => (degrees * Math.PI) / 180;`
  - `enemies.ts:79`: `headingRadians: ((archetype.initialHeadingDegrees ?? 0) * Math.PI) / 180,`
  - `phases.ts:145`: `minion.headingRadians = (instance.headingDegrees * Math.PI) / 180;`
  - `projectiles.ts:66-67` and `94-95`: `const turnRateRadiansPerSecond = (motion.turnRateDegreesPerSecond * Math.PI) / 180;` (written twice, in `curvedShardPositionAtAge` and `curvedShardOrientationAtAge`)
  - `patterns.ts:63`: `(secondsSinceRotationEpoch * pattern.clockwiseDegreesPerSecond * Math.PI) / 180) %` while the same file already imports `degreesToRadians` and uses it at lines 108, 118, 150, 187.
  - `patterns.ts:262-263`: `((bearingRadians - pattern.initialPhaseRadians) * 180) / Math.PI`
- Fix: replace the inline forms with `degreesToRadians(...)` (import from `../config/encounter/build`; `enemies.ts`, `patterns.ts`, `movement.ts` already do). `(a * b * Math.PI) / 180` equals `degreesToRadians(a * b)` exactly because multiplication is left to right. In projectiles.ts also add a private `turnRateRadiansPerSecond(motion)` used by both curved functions. Add `radiansToDegrees` beside `degreesToRadians` in `build.ts` only if the owner wants the one reverse site converted (optional, single use today, so skip under YAGNI).
- Tests covering the sites: `projectiles.test.ts`, `projectiles.property.test.ts`, `patterns.test.ts`, `phases.test.ts`, `owner-derived.test.ts`, `front-aim.test.ts`
- Size: S
- Confidence: high

## SIM-6: `constrainToArena` in movement.ts is an argument-swapping wrapper around `constrainBodyToArena`
- Principle: YAGNI
- Tags: HOT-PATH
- Sites: `app/src/game/simulation/movement.ts:17-23` (definition), `movement.ts:422`, `movement.ts:438`, `simulation.ts:34`, `simulation.ts:211`, `simulation.ts:224`
- Evidence:
  - `movement.ts:17-23`: `export function constrainToArena(positionTiles, verticesTiles, arena) { return constrainBodyToArena(verticesTiles, positionTiles, arena); }`
  - `spawning.ts:~60` already calls `constrainBodyToArena(archetypeOf(...).verticesTiles, resolved, state.config.arena)` directly, so the codebase uses both names for one operation.
  - No test imports `constrainToArena` (`grep -rw constrainToArena app/src` lists only the 5 production sites above).
- Fix: delete `constrainToArena` from movement.ts and call `constrainBodyToArena(verticesTiles, positionTiles, arena)` (from `./geometry`) at the 4 call sites, swapping the first two arguments. Remove the import in simulation.ts line 34 (keep `updateMovement`).
- Tests covering the sites: `movement.test.ts`, `simulation.test.ts`, `square-arena.test.ts`, `geometry.test.ts`
- Size: S
- Confidence: high

## SIM-7: Seeded index pick `Math.floor(nextUnitRandom(state) * list.length)` is written 5 times
- Principle: DRY
- Tags: HOT-PATH
- Sites: `app/src/game/simulation/attacks.ts:139-140`, `attacks.ts:225-227`, `attacks.ts:229-231`, `attacks.ts:283-286`, `spawning.ts:122-123`
- Evidence:
  - `attacks.ts:140`: `: cooldownChoicesSeconds[Math.floor(nextUnitRandom(state) * cooldownChoicesSeconds.length)];`
  - `attacks.ts:227`: `: projectileChoiceIds[Math.floor(nextUnitRandom(state) * projectileChoiceIds.length)];`
  - `attacks.ts:231`: `: speedChoicesTilesPerSecond[Math.floor(nextUnitRandom(state) * speedChoicesTilesPerSecond.length)];`
  - `spawning.ts:123`: `wave.patterns[Math.floor(nextUnitRandom(state) * wave.patterns.length)];`
- Fix: add `export function pickRandom<T>(state: SimulationState, items: readonly T[]): T { return items[Math.floor(nextUnitRandom(state) * items.length)]; }` to `app/src/game/simulation/state.ts` right under `nextUnitRandom`. Callers: the five sites above. It draws exactly one value per call, so the draw order and seed stream are unchanged. Not hot per frame (called once per volley or wave), and no closure is created.
- Tests covering the sites: `cadence-variable.test.ts`, `probabilistic-attack.test.ts`, `one-of.test.ts`, `spawn-waves.test.ts`, `random.property.test.ts`
- Size: S
- Confidence: high

## SIM-8: The live-minion count filter is copied between phases.ts and spawning.ts
- Principle: DRY
- Tags: HOT-PATH
- Sites: `app/src/game/simulation/phases.ts:91-94`, `app/src/game/simulation/spawning.ts:122-132` (also the `liveOwned` filter at `spawning.ts:123-128`)
- Evidence:
  - `phases.ts:91-94`: `const currentMinions = state.enemies.filter((enemy) => enemy.spawnedByEnemyId !== null).length;`
  - `spawning.ts:129-131`: `const liveMinions = state.enemies.filter((enemy) => enemy.spawnedByEnemyId !== null).length;`
  - Both then compare against `state.config.maxConcurrentMinions` (`phases.ts:96`, `spawning.ts:132`).
- Fix: add `export function liveMinionCount(state: SimulationState): number` to `app/src/game/simulation/enemies.ts` (both callers already import from it) with the body above, written as a plain loop to avoid the throwaway array. Callers: `resolveSpawn` in phases.ts, `updateSpawnWaves` in spawning.ts. Optionally add `minionCapRemaining(state)` = `Math.max(0, maxConcurrentMinions - liveMinionCount(state))` for phases.ts:95-98.
- Tests covering the sites: `phases.test.ts`, `spawn-waves.test.ts`, `spawning.mutation-kill.test.ts`
- Size: S
- Confidence: high

## SIM-9: Cooldown ramp shortening and burst position are computed inline in attacks.ts while a helper module exists
- Principle: DRY
- Tags: HOT-PATH
- Sites: `app/src/game/simulation/attacks.ts:142-153` (shorten formula), `attacks.ts:96-100` and `attacks.ts:130-133` (`volleysSinceEpoch`, `groupIndex`, `shotIndex`), `app/src/game/simulation/step-ramp.ts:1-23` (the helper module for the stepped half only)
- Evidence:
  - `attacks.ts:142-153`: `const shortenSeconds = cooldownStepRamp !== undefined ? steppedShortenSeconds(cooldownStepRamp, dueSeconds - clock.epochSeconds) : cooldownRamp === undefined ? 0 : Math.min(cooldownRamp.maxShortenSeconds, cooldownRamp.shortenSecondsPerSecond * Math.max(0, dueSeconds - clock.epochSeconds - cooldownRamp.startSeconds));`
  - `attacks.ts:96-98`: `const volleysSinceEpoch = clock.volleysFired - clock.volleysAtEpoch; const groupIndex = Math.floor(volleysSinceEpoch / shotsPerBurst); const shotIndex = volleysSinceEpoch % shotsPerBurst;`
  - `attacks.ts:130-133`: `const volleysSinceEpoch = clock.volleysFired - clock.volleysAtEpoch; const shotIndex = volleysSinceEpoch % shotsPerBurst; fireVolley(..., Math.floor(volleysSinceEpoch / shotsPerBurst));`
- Fix: in `step-ramp.ts` add `cooldownShortenSeconds(cadence: Pick<AttackCadence, "cooldownRamp" | "cooldownStepRamp">, sinceEpochSeconds: number): number` that holds the whole ternary (the linear branch moves next to the stepped one), and call it from `fireVariableCadence`. In attacks.ts add a private `burstPosition(clock, shotsPerBurst): { shotIndex: number; groupIndex: number }` used by `updateAttackClock` and `fireVariableCadence`; once per volley, so the object is acceptable, or return the two numbers through two tiny functions if the owner wants zero allocation.
- Tests covering the sites: `cadence-step-ramp.test.ts`, `step-ramp.test.ts`, `cadence-variable.test.ts`, `attacks.mutation-kill.test.ts`
- Size: S
- Confidence: medium

## SIM-10: `advanceSimulation` mixes the step pipeline with honey rules and the new-shard arrival check
- Principle: SOLID-S
- Tags: HOT-PATH
- Sites: `app/src/game/simulation/simulation.ts:296-319` (honey occupancy and damage), `simulation.ts:336-355` (arrival check of shards fired this step), `simulation.ts:76-142` (`createSimulation` drill option resolution, about 35 lines of legacy-alias logic)
- Evidence:
  - `simulation.ts:301-313`: `if (state.player.healthHp > 0 && currentPhase(state) === "playing" && honeyAt(state.config.arena, state.player.positionTiles)) { state.player.honeyContactSeconds += fixedStepSeconds; if (state.elapsedSeconds >= state.player.nextHoneyDamageAtSeconds) { applyAcceptedHit(state, 0, HONEY_DAMAGE_HP, true, [], acceptedHits); ...`
  - `simulation.ts:339-352`: `const existingCount = state.shards.length; updateAttacks(state); for (const shard of state.shards.slice(existingCount)) { if (shardOverlapsPlayer(state, shard.positionTiles, shard.positionTiles, ...)) registerShardHit(...)`
  - Both blocks hold rules (terrain damage, arrival hits) that terrain.ts and combat.ts already own the pieces of.
- Fix: move the honey block into `applyHoneyStep(state: SimulationState, stepSeconds: number, acceptedHits: AcceptedHit[]): void` exported from `terrain.ts`... or, to avoid terrain.ts importing combat.ts, into `combat.ts` next to `applyPlayerDamage`; move the arrival loop into `combat.ts` as `registerArrivalHits(state, firstNewShardIndex, acceptedHits)`; move the option normalisation into `resolveDrillStart(config, options): { drill, startPhaseIndex, rulesVersion }` in a new `app/src/game/simulation/drill-start.ts`. `advanceSimulation` then reads as the ordered list of step phases. Two plain calls per step, no closures, so benchmark only to confirm. `slice(existingCount)` allocates per step today; the extracted loop can iterate by index and remove that allocation.
- Tests covering the sites: `honey.test.ts`, `simulation.test.ts`, `simulation.property.test.ts`, `drill.test.ts`, `timed-hazards.test.ts`
- Size: M
- Confidence: medium

## SIM-11: `sweptConvexOverlap` and `sweptConvexOverlapPrepared` run the same separating-axis sweep loop twice; `validatedAxes` and `uncheckedAxes` build the same edge normals
- Principle: DRY
- Tags: HOT-PATH, NEEDS-DECISION
- Sites: `app/src/game/simulation/geometry.ts:172-218` (`sweptConvexOverlapPrepared`), `geometry.ts:260-313` (`sweptConvexOverlap`), `geometry.ts:31-75` and `geometry.ts:162-170` (axes)
- Evidence:
  - `geometry.ts:197-216` (prepared) and `geometry.ts:289-311` (full): both run `for (const axis of axes) { const first = project(firstStartVerticesTiles, axis, originTiles); const second = project(secondStartVerticesTiles, axis, originTiles); const displacement = relativeDisplacementTiles.x * axis.x + relativeDisplacementTiles.y * axis.y; if (displacement === 0) {...} ... entryFraction = Math.max(entryFraction, Math.min(firstFraction, secondFraction)); exitFraction = Math.min(exitFraction, Math.max(firstFraction, secondFraction)); if (entryFraction > exitFraction) return false; }`
  - `geometry.ts:42-52` and `164-168`: `const horizontal = end.x - start.x; const vertical = end.y - start.y; const lengthTiles = Math.hypot(horizontal, vertical);` ... `{ x: -vertical / lengthTiles, y: horizontal / lengthTiles }`
- Fix: have `sweptConvexOverlap` do its validation (axes via `validatedAxes`, finite checks, tolerance) and then call `sweptConvexOverlapPrepared(first, firstAxes, second, secondAxes, d1, d2, tolerance)`. Extract `edgeNormal(start, end, lengthTiles)` used by both axis builders. NEEDS-DECISION: the full version throws `RangeError("Projected displacement exceeds representable geometry")` when the projection is not finite, the prepared version does not; unifying means either adding that throw to the parts path (new exception path) or passing a `validate` flag. Pick one before editing. Run `npm run bench` and the geometry property tests.
- Tests covering the sites: `geometry.test.ts`, `geometry.property.test.ts`, `geometry.mutation-kill.test.ts`, `projectiles.property.test.ts`
- Size: M
- Confidence: medium

## SIM-12: Exports with no importer in production, tests or e2e
- Principle: YAGNI
- Tags: none
- Sites: `app/src/game/simulation/conditions.ts:~57` (`BLEEDING_TICK_UPDATES`), `conditions.ts:~214` (`EXPOSED_DEFENSE_PENALTY`), `app/src/game/simulation/terrain.ts:10` (`HONEY_SPEED_MULTIPLIER`), `terrain.ts:13` (`HONEY_RAMP_PER_SECOND`), `app/src/game/simulation/patterns.ts:43` (`ResolvedBearing`), `app/src/game/models.ts:23` (`EnemyDamagedEvent`), `models.ts:35` (`EnemyHealedEvent`), `models.ts:156` (`BleedingState`)
- Evidence:
  - `terrain.ts:10`: `export const HONEY_SPEED_MULTIPLIER = 0.75;` and `terrain.ts:13`: `export const HONEY_RAMP_PER_SECOND = 0.05;`; a word search for each name over `app/src`, `app/tests` and `app/e2e` finds only the defining file.
  - `models.ts:45`: `export type SimulationEvent = EnemyDamagedEvent | EnemyHealedEvent;` is the only user of the two event types, in the same file.
- Fix: drop the `export` keyword on all eight (they stay as module locals used inside their files), keeping the names and doc comments. Do not delete the constants: they are used within their own files. If `knip` or an `unused-exports` lint is not set up, none is needed; a single edit per symbol is enough. Types may be kept exported on purpose for readability; the owner should decide for the four types.
- Tests covering the sites: none needed (type check only: `npx tsc -b`)
- Size: S
- Confidence: medium
