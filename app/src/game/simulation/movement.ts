import type { EnemyState, SimulationInput, Vector2 } from "../models";
import type { EnemyArchetype, MovementSpec } from "../config/encounter/types";
import { fullTurnRadians, nextUnitRandom } from "./state";
import type { SimulationState } from "./state";
import { activeMovement } from "./phase-queries";
import { archetypeOf } from "../config/encounter/lookup";
import { constrainBodyToArena, distanceBetween, pointOnRing, pursueBody } from "./geometry";
import { degreesToRadians } from "../config/encounter/build";
import { effectiveInput, playerTravelTiles } from "./conditions";
import { movementSpeedTilesPerSecond } from "../config/encounter/validate";

/** Point-based travel toward a target: not body-aware, and a zero remaining
 * distance travels zero (the retired `chaseArenaCenter` inline block's exact
 * semantics, preserved for `move-to-point`, `orbit`'s approach and `wander`). */
function movePointToward(
  start: Vector2,
  target: Vector2,
  maxTravelTiles: number,
): Vector2 {
  const deltaX = target.x - start.x;
  const deltaY = target.y - start.y;
  const length = Math.hypot(deltaX, deltaY);
  const fraction = length === 0 ? 0 : Math.min(1, maxTravelTiles / length);
  return { x: start.x + deltaX * fraction, y: start.y + deltaY * fraction };
}

const orbitRingToleranceTiles = 1e-9;

/**
 * Advances one `orbit` enemy: moves toward its nearest ring point at the
 * approach speed while off the ring, then holds the ring and advances
 * `movementPhaseRadians` in closed form at the authored rate. `cw` increases
 * the bearing angle and `ccw` decreases it.
 */
function advanceOrbitMovement(
  enemy: EnemyState,
  movement: Extract<MovementSpec, { kind: "orbit" }>,
  arenaCenterTiles: Vector2,
  stepSeconds: number,
): Vector2 {
  const offsetX = enemy.positionTiles.x - arenaCenterTiles.x;
  const offsetY = enemy.positionTiles.y - arenaCenterTiles.y;
  const distanceTiles = Math.hypot(offsetX, offsetY);
  const onRing = Math.abs(distanceTiles - movement.radiusTiles) <= orbitRingToleranceTiles;
  // An authored phase (instance override or archetype default) is the bearing
  // while the enemy holds the ring; without one the bearing is read from the
  // position, which keeps every phase-less orbit exactly as before.
  const phaseAuthored =
    enemy.instanceOrbitPhaseDegrees !== undefined || movement.initialPhaseDegrees !== undefined;
  const bearingRadians =
    distanceTiles === 0 || (onRing && phaseAuthored)
      ? enemy.movementPhaseRadians
      : Math.atan2(offsetY, offsetX);
  if (!onRing && movement.chasesCirclingPoint === true && phaseAuthored) {
    // The point the dancer chases already circles: its bearing advances while she walks, and she holds it on landing.
    const turn = degreesToRadians(movement.direction === "cw" ? movement.degreesPerSecond : -movement.degreesPerSecond);
    enemy.movementPhaseRadians += turn * stepSeconds;
    return movePointToward(
      enemy.positionTiles,
      pointOnRing(arenaCenterTiles, movement.radiusTiles, enemy.movementPhaseRadians),
      movement.approachSpeedTilesPerSecond * stepSeconds,
    );
  }
  if (!onRing) {
    enemy.movementPhaseRadians = bearingRadians;
    return movePointToward(
      enemy.positionTiles,
      pointOnRing(arenaCenterTiles, movement.radiusTiles, bearingRadians),
      movement.approachSpeedTilesPerSecond * stepSeconds,
    );
  }
  const signedDegreesPerSecond =
    movement.direction === "cw"
      ? movement.degreesPerSecond
      : -movement.degreesPerSecond;
  enemy.movementPhaseRadians =
    bearingRadians + degreesToRadians(signedDegreesPerSecond) * stepSeconds;
  return pointOnRing(arenaCenterTiles, movement.radiusTiles, enemy.movementPhaseRadians);
}

/** Unit tangents of the four sides in perimeter order, clockwise on screen. */
const SQUARE_SIDE_TANGENTS: readonly Vector2[] = [
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
  { x: 0, y: -1 },
];

/**
 * Advances one `square-orbit` enemy along the axis-aligned square around the
 * arena centre whose half-side is its own Chebyshev distance. The way round
 * comes from the heading, so no direction is stored. The perimeter coordinate
 * `s` runs clockwise from the north-west corner; a step that crosses a corner
 * just continues in `s`.
 */
function advanceSquareOrbitMovement(
  enemy: EnemyState,
  movement: Extract<MovementSpec, { kind: "square-orbit" }>,
  arenaCenterTiles: Vector2,
  stepSeconds: number,
): Vector2 {
  const dx = enemy.positionTiles.x - arenaCenterTiles.x;
  const dy = enemy.positionTiles.y - arenaCenterTiles.y;
  const d = Math.max(Math.abs(dx), Math.abs(dy));
  if (d === 0) return enemy.positionTiles;
  const side = d * 2;
  const perimeter = d * 8;
  let s: number;
  if (dy === -d) s = dx + d;
  else if (dx === d) s = side + (dy + d);
  else if (dy === d) s = side * 2 + (d - dx);
  else s = side * 3 + (d - dy);
  const forward = SQUARE_SIDE_TANGENTS[Math.floor(s / side) % 4];
  const backward = SQUARE_SIDE_TANGENTS[(((Math.ceil(s / side) - 1) % 4) + 4) % 4];
  const hx = Math.cos(enemy.headingRadians);
  const hy = Math.sin(enemy.headingRadians);
  const alongForward = hx * forward.x + hy * forward.y;
  const alongBackward = -(hx * backward.x + hy * backward.y);
  const travel = movement.speedTilesPerSecond * stepSeconds;
  s = (((s + (alongForward >= alongBackward ? travel : -travel)) % perimeter) + perimeter) % perimeter;
  const k = Math.min(3, Math.floor(s / side));
  const t = s - k * side;
  const [x, y] =
    k === 0 ? [t - d, -d] : k === 1 ? [d, t - d] : k === 2 ? [d - t, d] : [-d, d - t];
  return { x: arenaCenterTiles.x + x, y: arenaCenterTiles.y + y };
}

/**
 * Advances one `drift-rest-orbit-cycle` enemy in closed form from spawn age:
 * an opening straight drift in a bearing drawn once, a rest, then repeating
 * orbits around the spawn home separated by rests. Angles are our clockwise
 * bearings; a ccw orbit decreases the bearing at the authored rate. An authored
 * `holdSeconds` keeps it at home first, and the whole cycle counts from its end.
 */
function advanceDriftRestOrbitCycle(
  state: SimulationState,
  enemy: EnemyState,
  movement: Extract<MovementSpec, { kind: "drift-rest-orbit-cycle" }>,
  stepSeconds: number,
): Vector2 {
  if (enemy.movementDriftBearingRadians === undefined)
    enemy.movementDriftBearingRadians = nextUnitRandom(state) * fullTurnRadians;
  const bearing = enemy.movementDriftBearingRadians;
  const home = enemy.spawnHomeTiles;
  const age =
    state.elapsedSeconds + stepSeconds - enemy.spawnedAtSeconds - (movement.holdSeconds ?? 0);
  if (age <= 0) return { ...home };
  if (age <= movement.driftSeconds) {
    const travelled = movement.driftSpeedTilesPerSecond * age;
    return {
      x: home.x + Math.cos(bearing) * travelled,
      y: home.y + Math.sin(bearing) * travelled,
    };
  }
  const driftEnd = {
    x:
      home.x +
      Math.cos(bearing) * movement.driftSpeedTilesPerSecond * movement.driftSeconds,
    y:
      home.y +
      Math.sin(bearing) * movement.driftSpeedTilesPerSecond * movement.driftSeconds,
  };
  const afterDrift = age - movement.driftSeconds;
  if (afterDrift <= movement.restSeconds) return driftEnd;
  const orbited = afterDrift - movement.restSeconds;
  const period = movement.orbitSeconds + movement.restSeconds;
  const cycle = Math.floor(orbited / period);
  const within = orbited - cycle * period;
  const signedDegreesPerSecond =
    movement.direction === "cw"
      ? movement.orbitDegreesPerSecond
      : -movement.orbitDegreesPerSecond;
  const orbitAge =
    cycle * movement.orbitSeconds + Math.min(within, movement.orbitSeconds);
  const angle =
    bearing + degreesToRadians(signedDegreesPerSecond) * orbitAge;
  return {
    x: home.x + Math.cos(angle) * movement.orbitRadiusTiles,
    y: home.y + Math.sin(angle) * movement.orbitRadiusTiles,
  };
}

/**
 * Advances one `waypoint-loop` enemy in closed form from spawn age: a constant
 * speed along the closed path from its spawn position through every authored
 * corner and back, so a long fight never drifts off the path.
 */
function advanceWaypointLoop(
  state: SimulationState,
  enemy: EnemyState,
  movement: Extract<MovementSpec, { kind: "waypoint-loop" }>,
  stepSeconds: number,
): Vector2 {
  const home = enemy.spawnHomeTiles;
  const corners = [{ x: 0, y: 0 }, ...movement.offsetsTiles, { x: 0, y: 0 }];
  const legs = corners
    .slice(1)
    .map((corner, index) => distanceBetween(corners[index], corner));
  const perimeterTiles = legs.reduce((sum, leg) => sum + leg, 0);
  let remainingTiles =
    ((state.elapsedSeconds + stepSeconds - enemy.spawnedAtSeconds) *
      movement.speedTilesPerSecond) %
    perimeterTiles;
  let leg = 0;
  while (leg < legs.length - 1 && remainingTiles > legs[leg]) remainingTiles -= legs[leg++];
  const offset = movePointToward(corners[leg], corners[leg + 1], remainingTiles);
  return { x: home.x + offset.x, y: home.y + offset.y };
}

/** Absorbs the rounding of tick-multiple times against authored second values; not a gameplay value. */
const SQUARE_LOOP_TIME_TOLERANCE_SECONDS = 1e-9;

/** Turns that have taken effect at `ageSeconds`: one at the first turn time, then one per interval. */
function squareLoopTurnsAt(
  movement: Extract<MovementSpec, { kind: "square-loop" }>,
  ageSeconds: number,
): number {
  const sinceFirst =
    ageSeconds + SQUARE_LOOP_TIME_TOLERANCE_SECONDS - movement.firstTurnAfterSeconds;
  return sinceFirst < 0
    ? 0
    : Math.floor(sinceFirst / movement.turnIntervalSeconds) + 1;
}

/**
 * Advances one `square-loop` enemy over the step starting at the simulation
 * clock: still until `startAfterSeconds`, then straight at the speed resolved
 * at spawn, turning +90 degrees at `firstTurnAfterSeconds + n * interval`, all
 * measured from spawn. A step that crosses a turn spends its remainder on the
 * new heading. The heading is stored with every turn that has taken effect by
 * the end of the step, so this step's attacks read the post-turn heading.
 */
function advanceSquareLoopMovement(
  state: SimulationState,
  enemy: EnemyState,
  movement: Extract<MovementSpec, { kind: "square-loop" }>,
  stepSeconds: number,
): Vector2 {
  const speed = enemy.squareLoopSpeedTilesPerSecond ?? 0;
  const startAge = state.elapsedSeconds - enemy.spawnedAtSeconds;
  const endAge = startAge + stepSeconds;
  let turns = squareLoopTurnsAt(movement, Math.max(startAge, movement.startAfterSeconds));
  let age = Math.max(startAge, movement.startAfterSeconds);
  let x = enemy.positionTiles.x;
  let y = enemy.positionTiles.y;
  // The first turn is after the start, so the heading at `age` is the stored one.
  let heading = enemy.headingRadians;
  while (age < endAge) {
    const nextTurnAge = movement.firstTurnAfterSeconds + turns * movement.turnIntervalSeconds;
    const turnsInside = nextTurnAge < endAge - SQUARE_LOOP_TIME_TOLERANCE_SECONDS;
    const legEnd = turnsInside ? nextTurnAge : endAge;
    const travel = speed * (legEnd - age);
    x += Math.cos(heading) * travel;
    y += Math.sin(heading) * travel;
    age = legEnd;
    if (!turnsInside) break;
    turns++;
    heading += Math.PI / 2;
  }
  enemy.headingRadians =
    enemy.headingRadians +
    (squareLoopTurnsAt(movement, endAge) - squareLoopTurnsAt(movement, startAge)) *
      (Math.PI / 2);
  return { x, y };
}

/**
 * Advances one `chase-return-cycle` enemy, a pure function of whole fixed
 * steps since spawn (`spawnedAtSeconds` and the one simulation clock). With
 * durations converted to steps (Patience: 360 / 300 / 194 / 110), the schedule
 * from spawn age is: hold through the lead-in (steps 0-359); then repeating
 * every 604 steps, chase (360-659), return (660-853) and stop (854-963); the
 * next chase starts at 964. A chase step moves toward only the player, and
 * only while the centre distance is strictly below `chaseWithinTiles`. A
 * return step covers `distance / remainingReturnSteps` straight toward home,
 * which is the constant speed `distanceAtEntry / returnSeconds`, and the last
 * return step snaps exactly home. Attack clocks are untouched: they never read
 * this schedule.
 */
function advanceChaseReturnMovement(
  state: SimulationState,
  enemy: EnemyState,
  archetype: EnemyArchetype,
  movement: Extract<MovementSpec, { kind: "chase-return-cycle" }>,
  stepSeconds: number,
): Vector2 {
  const toSteps = (seconds: number) => Math.round(seconds / stepSeconds);
  const leadInSteps = toSteps(movement.leadInSeconds);
  const chaseSteps = toSteps(movement.chaseSeconds);
  const returnSteps = toSteps(movement.returnSeconds);
  const cycleSteps = chaseSteps + returnSteps + toSteps(movement.stopSeconds);
  const ageSteps = Math.round(
    (state.elapsedSeconds - enemy.spawnedAtSeconds) / stepSeconds,
  );
  if (ageSteps < leadInSteps) return enemy.positionTiles;
  const cycleStep = (ageSteps - leadInSteps) % cycleSteps;
  if (cycleStep < chaseSteps) {
    const playerTiles = state.player.positionTiles;
    const distanceTiles = distanceBetween(enemy.positionTiles, playerTiles);
    if (!(distanceTiles < movement.chaseWithinTiles)) return enemy.positionTiles;
    return pursueBody(
      archetype.verticesTiles,
      enemy.positionTiles,
      state.config.player.verticesTiles,
      playerTiles,
      movement.chaseSpeedTilesPerSecond * stepSeconds,
    );
  }
  const remainingReturnSteps = chaseSteps + returnSteps - cycleStep;
  if (remainingReturnSteps <= 0) return enemy.positionTiles;
  if (remainingReturnSteps === 1) return { ...enemy.spawnHomeTiles };
  const home = enemy.spawnHomeTiles;
  const remainingTiles = distanceBetween(home, enemy.positionTiles);
  return movePointToward(
    enemy.positionTiles,
    home,
    remainingTiles / remainingReturnSteps,
  );
}

const wanderArrivalToleranceTiles = 1e-9;

/**
 * Advances one `wander` enemy toward a target drawn from the injected seeded
 * generator within `radiusTiles` of the arena centre, redrawing on schedule
 * or on arrival. The only randomness `wander` draws: one angle, then one
 * radius fraction, per redraw - see the draw-order comment on `updateMovement`.
 */
function advanceWanderMovement(
  state: SimulationState,
  enemy: EnemyState,
  movement: Extract<MovementSpec, { kind: "wander" }>,
  arenaCenterTiles: Vector2,
  stepSeconds: number,
): Vector2 {
  const arrived =
    enemy.wanderTargetTiles !== null &&
    distanceBetween(enemy.positionTiles, enemy.wanderTargetTiles) <= wanderArrivalToleranceTiles;
  if (
    enemy.wanderTargetTiles === null ||
    arrived ||
    state.elapsedSeconds >= enemy.wanderRetargetAtSeconds
  ) {
    const angleRadians = nextUnitRandom(state) * fullTurnRadians;
    const radiusTiles = nextUnitRandom(state) * movement.radiusTiles;
    enemy.wanderTargetTiles = pointOnRing(arenaCenterTiles, radiusTiles, angleRadians);
    enemy.wanderRetargetAtSeconds =
      state.elapsedSeconds + movement.retargetSeconds;
  }
  return movePointToward(
    enemy.positionTiles,
    enemy.wanderTargetTiles,
    movement.speedTilesPerSecond * stepSeconds,
  );
}

/**
 * The least displacement that turns an enemy's heading. A numerical tolerance
 * (matching `orbitRingToleranceTiles`), not a gameplay value.
 */
const HEADING_MIN_DISPLACEMENT_TILES = 1e-9;

/** Resolves one enemy's unconstrained next position under its active movement kind. */
function advanceEnemyMovement(
  state: SimulationState,
  enemy: EnemyState,
  archetype: EnemyArchetype,
  stepSeconds: number,
): Vector2 {
  const config = state.config;
  const phaseMovement = activeMovement(archetype, enemy);
  // The `chaseArenaCenter` debug toggle swaps the active movement for
  // `move-to-point` at the arena centre, at the archetype's own speed,
  // rather than branching inline on every movement kind.
  const movement: MovementSpec = state.debugSettings.chaseArenaCenter
    ? {
        kind: "move-to-point",
        target: "arena-center",
        speedTilesPerSecond: movementSpeedTilesPerSecond(phaseMovement),
      }
    : phaseMovement;
  switch (movement.kind) {
    case "chase":
      return pursueBody(
        archetype.verticesTiles,
        enemy.positionTiles,
        config.player.verticesTiles,
        state.player.positionTiles,
        movement.speedTilesPerSecond * stepSeconds,
      );
    case "stationary":
      return enemy.positionTiles;
    case "move-to-point":
      return movePointToward(
        enemy.positionTiles,
        movement.target === "arena-center"
          ? config.arena.shape.centerTiles
          : {
              x: config.arena.shape.centerTiles.x + movement.target.x,
              y: config.arena.shape.centerTiles.y + movement.target.y,
            },
        movement.speedTilesPerSecond * stepSeconds,
      );
    case "orbit":
      // Held in place until whole fixed steps since spawn reach the start
      // delay (step counting as in `chase-return-cycle`).
      if (
        movement.startAfterSeconds !== undefined &&
        Math.round((state.elapsedSeconds - enemy.spawnedAtSeconds) / stepSeconds) <
          Math.round(movement.startAfterSeconds / stepSeconds)
      )
        return enemy.positionTiles;
      return advanceOrbitMovement(
        enemy,
        movement,
        config.arena.shape.centerTiles,
        stepSeconds,
      );
    case "square-orbit":
      return advanceSquareOrbitMovement(
        enemy,
        movement,
        config.arena.shape.centerTiles,
        stepSeconds,
      );
    case "square-loop":
      return advanceSquareLoopMovement(state, enemy, movement, stepSeconds);
    case "chase-return-cycle":
      return advanceChaseReturnMovement(
        state,
        enemy,
        archetype,
        movement,
        stepSeconds,
      );
    case "drift-rest-orbit-cycle":
      return advanceDriftRestOrbitCycle(state, enemy, movement, stepSeconds);
    case "waypoint-loop":
      return advanceWaypointLoop(state, enemy, movement, stepSeconds);
    case "wander":
      return advanceWanderMovement(
        state,
        enemy,
        movement,
        config.arena.shape.centerTiles,
        stepSeconds,
      );
  }
}

/**
 * Advances the player, then every enemy in insertion order. The full per-tick
 * randomness draw order (K11), fixed by this step: player movement draws
 * nothing; enemy movement draws here, per enemy in insertion order, only for
 * a `wander` kind; then shard advance and hit resolution; then timed spawns
 * (the opening-bearing fallback); then attacks, in enemy order and then
 * authored attack order (a `one-of` pattern's selection draw first, then the
 * selected `scatter` pattern's draws). Every generator draw
 * happens in exactly this order, so a fixed seed and input sequence stay
 * reproducible regardless of step rate.
 */
export function updateMovement(state: SimulationState, input: SimulationInput): void {
  const config = state.config;
  const stepSeconds = config.simulation.fixedStepSeconds;
  const conditionedInput = effectiveInput(state.player, input);
  const vector = conditionedInput.moveVector;
  // A non-finite vector component means no analogue direction: stand still.
  const vectorUsable =
    vector !== undefined && Number.isFinite(vector.x) && Number.isFinite(vector.y);
  const directionX = vector
    ? vectorUsable
      ? vector.x
      : 0
    : Number(conditionedInput.east) - Number(conditionedInput.west);
  const directionY = vector
    ? vectorUsable
      ? vector.y
      : 0
    : Number(conditionedInput.south) - Number(conditionedInput.north);
  // Scale by the largest component first so a finite huge vector cannot
  // overflow Math.hypot to Infinity.
  const directionScale =
    Math.max(Math.abs(directionX), Math.abs(directionY)) || 1;
  const unitX = directionX / directionScale;
  const unitY = directionY / directionScale;
  const directionLength = Math.hypot(unitX, unitY) || 1;
  const playerTravel = playerTravelTiles(state.player, stepSeconds);
  state.player.positionTiles = constrainBodyToArena(
    config.player.verticesTiles,
    {
      x:
        state.player.positionTiles.x +
        (unitX / directionLength) * playerTravel,
      y:
        state.player.positionTiles.y +
        (unitY / directionLength) * playerTravel,
    },
    config.arena,
  );

  for (const enemy of state.enemies) {
    const archetype = archetypeOf(config, enemy.archetypeId);
    const startTiles = enemy.positionTiles;
    const moved = advanceEnemyMovement(state, enemy, archetype, stepSeconds);
    enemy.positionTiles = archetype.ignoresWalls
      ? moved
      : constrainBodyToArena(archetype.verticesTiles, moved, config.arena);
    // A square loop owns its heading: turns change it without displacement.
    if (
      !state.debugSettings.chaseArenaCenter &&
      activeMovement(archetype, enemy).kind === "square-loop"
    )
      continue;
    // N17: the heading follows movement only, and holds when the enemy stops.
    const displacementX = enemy.positionTiles.x - startTiles.x;
    const displacementY = enemy.positionTiles.y - startTiles.y;
    if (Math.hypot(displacementX, displacementY) > HEADING_MIN_DISPLACEMENT_TILES)
      enemy.headingRadians = Math.atan2(displacementY, displacementX);
  }
}
