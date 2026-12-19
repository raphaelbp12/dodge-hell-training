import type {
  AttackCadence,
  AttackSpec,
  MarkedAttackSpec,
  ProbabilisticAttackSpec,
  ProjectileSpec,
} from "../config/encounter/types";
import type { AttackClockState, EnemyState, Vector2 } from "../models";
import { nextUnitRandom, pickRandom } from "./state";
import type { SimulationState } from "./state";
import { seedFromUnit, unitAt } from "./random";
import { wrapDegrees } from "../math";
import { activeAttacks } from "./phase-queries";
import { archetypeOf, projectileOf } from "../config/encounter/lookup";
import { createBomb } from "./bombs";
import { roundingToleranceSeconds } from "./float-tolerance";
import { createShard } from "./projectiles";
import { markedVolleysBetween } from "./marks";
import { cooldownShortenSeconds } from "./step-ramp";
import {
  resolveBearings,
  ringPhaseRadiansAt,
  scatterDrawCount,
  shotSpawnTiles,
} from "./patterns";
import type { ResolvedBearing } from "./patterns";

/**
 * Advances every enemy's attack clocks and fires each one's volley when due.
 * Iterates enemies, then each enemy's attacks in authored order, so shard ids
 * stay stable and a fixed input sequence stays reproducible (G: step 20.2).
 */
export function updateAttacks(state: SimulationState): void {
  const config = state.config;
  for (const enemy of state.enemies) {
    const archetype = archetypeOf(config, enemy.archetypeId);
    const attacks = activeAttacks(archetype, enemy);
    for (let index = 0; index < attacks.length; index++) {
      updateAttackClock(state, enemy, attacks[index], enemy.attackClocks[index]);
    }
  }
}

/**
 * User decision 2026-11-19 (finding F100-1): a segment's exit runs before
 * this step's attacks, so every marked volley already due on an outgoing
 * clock fires first, a mark on the segment's last frame included. A clock
 * entered at this very time has nothing due yet and is left alone.
 */
export function fireDueMarkedVolleys(state: SimulationState, enemy: EnemyState): void {
  const attacks = activeAttacks(archetypeOf(state.config, enemy.archetypeId), enemy);
  enemy.attackClocks.forEach((clock, index) => {
    const attack = attacks[index];
    if (attack?.marks !== undefined && clock.marks && clock.marks.entrySeconds < state.elapsedSeconds)
      updateAttackClock(state, enemy, attack, clock);
  });
}

/** Advances one attack's rotation and fires its volley when its clock is due. */
function updateAttackClock(
  state: SimulationState,
  enemy: EnemyState,
  attack: AttackSpec,
  clock: AttackClockState,
): void {
  if (clock.disabled) return;
  const { pattern } = attack;
  // Only a `ring` pattern rotates; every other kind leaves ringPhaseRadians
  // at its fixed, deterministic starting value (see createEnemy).
  if (pattern.kind === "ring") {
    clock.ringPhaseRadians = ringPhaseRadiansAt(
      pattern,
      clock.rotationPhaseAtEpoch,
      state.elapsedSeconds - clock.rotationEpochSeconds,
    );
  }
  if (attack.marks !== undefined) {
    fireMarkedVolleys(state, enemy, attack, clock);
    return;
  }
  const { cadence } = attack;
  if (cadence.kind === "probabilistic") {
    fireProbabilistic(state, enemy, attack as ProbabilisticAttackSpec, clock);
    return;
  }
  const { shotsPerBurst, shotIntervalSeconds } = cadence;
  if (
    cadence.cooldownChoicesSeconds !== undefined ||
    cadence.cooldownRamp !== undefined ||
    cadence.cooldownStepRamp !== undefined
  ) {
    fireVariableCadence(state, enemy, attack, cadence, clock);
    return;
  }
  const fixedCooldownSeconds = cadence.cooldownAfterLastShotSeconds ?? 0;
  const burstGroupSeconds =
    (shotsPerBurst - 1) * shotIntervalSeconds +
    fixedCooldownSeconds;
  const volleysSinceEpoch = clock.volleysFired - clock.volleysAtEpoch;
  const groupIndex = Math.floor(volleysSinceEpoch / shotsPerBurst);
  const shotIndex = volleysSinceEpoch % shotsPerBurst;
  const nextShotSeconds =
    clock.epochSeconds +
    clock.initialDelaySeconds +
    groupIndex * burstGroupSeconds +
    shotIndex * shotIntervalSeconds;
  const shotToleranceSeconds =
    // Stryker disable next-line MethodExpression: equivalent: elapsed and due differ by less than 16 ulp when the tolerance decides, so max and min give the same tolerance to within a float step no time can represent; any larger gap decides the comparison alone.
    roundingToleranceSeconds(Math.max(state.elapsedSeconds, nextShotSeconds));
  if (state.elapsedSeconds + shotToleranceSeconds < nextShotSeconds) return;
  fireVolley(state, enemy, attack, clock, shotIndex, groupIndex);
}

/**
 * A cadence with a cooldown list or a ramp keeps its next shot time on the
 * clock, because each wait depends on the draw and on when it starts. The
 * wait after a burst is picked (one draw, after the volley's own draws, K11),
 * then shortened by the ramp measured from the last shot on the attack's own
 * clock.
 */
function fireVariableCadence(
  state: SimulationState,
  enemy: EnemyState,
  attack: AttackSpec,
  cadence: AttackCadence,
  clock: AttackClockState,
): void {
  clock.nextShotSeconds ??= clock.epochSeconds + clock.initialDelaySeconds;
  const dueSeconds = clock.nextShotSeconds;
  // Stryker disable next-line MethodExpression: equivalent: elapsed and due differ by less than 16 ulp when the tolerance decides, so max and min give the same tolerance to within a float step no time can represent; any larger gap decides the comparison alone.
  const toleranceSeconds = roundingToleranceSeconds(Math.max(state.elapsedSeconds, dueSeconds));
  if (state.elapsedSeconds + toleranceSeconds < dueSeconds) return;
  const { shotsPerBurst, shotIntervalSeconds, cooldownChoicesSeconds } = cadence;
  const volleysSinceEpoch = clock.volleysFired - clock.volleysAtEpoch;
  const shotIndex = volleysSinceEpoch % shotsPerBurst;
  fireVolley(state, enemy, attack, clock, shotIndex, Math.floor(volleysSinceEpoch / shotsPerBurst));
  if (shotIndex < shotsPerBurst - 1) {
    clock.nextShotSeconds = dueSeconds + shotIntervalSeconds;
    return;
  }
  const cooldownSeconds =
    cooldownChoicesSeconds === undefined
      ? (cadence.cooldownAfterLastShotSeconds ?? 0)
      : pickRandom(state, cooldownChoicesSeconds);
  const shortenSeconds = cooldownShortenSeconds(cadence, dueSeconds - clock.epochSeconds);
  clock.nextShotSeconds = dueSeconds + cooldownSeconds - shortenSeconds;
}

/**
 * Plan V23 Q03, Q08: fires, in order, every marked volley due since the last
 * step, counted from the segment's entry, each with its own burst and shot.
 */
function fireMarkedVolleys(
  state: SimulationState,
  enemy: EnemyState,
  attack: MarkedAttackSpec,
  clock: AttackClockState,
): void {
  const marked = clock.marks!;
  const offsetSeconds = state.elapsedSeconds - marked.entrySeconds;
  // Plan V30 D-30-6, D-30-7: the period was resolved at the segment's entry.
  const volleys = markedVolleysBetween(
    marked.resolved,
    marked.throughOffsetSeconds,
    offsetSeconds,
  );
  marked.throughOffsetSeconds = offsetSeconds;
  for (const volley of volleys)
    fireVolley(state, enemy, attack, clock, volley.shotIndex, volley.burstIndex);
}

/** True once `dueSeconds` has been reached, within the float tolerance every cadence uses. */
function isDue(state: SimulationState, dueSeconds: number): boolean {
  // Stryker disable next-line MethodExpression: equivalent: elapsed and due differ by less than 16 ulp when the tolerance decides, so max and min give the same tolerance to within a float step no time can represent; any larger gap decides the comparison alone.
  const toleranceSeconds = roundingToleranceSeconds(Math.max(state.elapsedSeconds, dueSeconds));
  return state.elapsedSeconds + toleranceSeconds >= dueSeconds;
}

/**
 * DC-V47-11: one seeded decision at the initial delay and every attempt
 * interval after it, each due time counted from the clock's epoch rather than
 * from the tick that noticed it. A success stores one pending emission due
 * exactly the shot delay later; the projectile and speed are drawn only then
 * (DC-V47-16). The shot delay is below the interval, so the pending slot is
 * always emptied before the next decision.
 */
function fireProbabilistic(
  state: SimulationState,
  enemy: EnemyState,
  attack: ProbabilisticAttackSpec,
  clock: AttackClockState,
): void {
  const { cadence } = attack;
  for (;;) {
    if (clock.pendingEmissionSeconds !== undefined) {
      if (!isDue(state, clock.pendingEmissionSeconds)) return;
      clock.pendingEmissionSeconds = undefined;
      emitSelected(state, enemy, attack, clock);
      continue;
    }
    const decisions = clock.decisionsMade ?? 0;
    const dueSeconds = clock.epochSeconds + clock.initialDelaySeconds + decisions * cadence.attemptEverySeconds;
    if (!isDue(state, dueSeconds)) return;
    clock.decisionsMade = decisions + 1;
    if (nextUnitRandom(state) < cadence.successChance)
      clock.pendingEmissionSeconds = dueSeconds + cadence.shotDelaySeconds;
  }
}

/** Draws projectile choice, then speed choice, and fires the attack's pattern with them. */
function emitSelected(
  state: SimulationState,
  enemy: EnemyState,
  attack: AttackSpec,
  clock: AttackClockState,
): void {
  const { projectileChoiceIds, speedChoicesTilesPerSecond } = attack;
  const projectileId =
    projectileChoiceIds === undefined
      ? attack.projectileId
      : pickRandom(state, projectileChoiceIds);
  const speedTilesPerSecond =
    speedChoicesTilesPerSecond === undefined
      ? undefined
      : pickRandom(state, speedChoicesTilesPerSecond);
  fireVolley(state, enemy, attack, clock, 0, clock.volleysFired, {
    projectile: projectileOf(state.config, projectileId),
    speedTilesPerSecond,
  });
}

type RandomSets = NonNullable<NonNullable<AttackSpec["volleyOrigins"]>["randomSets"]>;

/** The number of the set that `unit`, a value in [0, 1), picks in proportion to the weights, never the set `skip`. */
function weightedSet(randomSets: RandomSets, unit: number, skip = -1): number {
  const weightOf = (index: number) => (index === skip ? 0 : randomSets[index].weight);
  let left = unit * randomSets.reduce((sum, _set, index) => sum + weightOf(index), 0);
  let drawn = 0;
  while (drawn < randomSets.length - 1 && left >= weightOf(drawn)) left -= weightOf(drawn++);
  return drawn;
}

const weightedIndices = (randomSets: RandomSets, unit: number): readonly number[] => randomSets[weightedSet(randomSets, unit)].indices;

/**
 * Gap E16: the set beat `beat` of a `neverRepeats` group draws, from the group's seed alone: beat 0 among all sets,
 * every later beat among all but the one before. Replayed from beat 0 on each call, so the answer never depends on
 * which attack asks first. shortcut: O(beat) per volley, fine for a fight's few dozen beats; memoise if one runs thousands.
 */
function neverRepeatingSet(randomSets: RandomSets, seed: number, beat: number): readonly number[] {
  let drawn = weightedSet(randomSets, unitAt(seed, 0));
  for (let n = 1; n <= beat; n++) drawn = weightedSet(randomSets, unitAt(seed, n), drawn);
  return randomSets[drawn].indices;
}

/**
 * The seed of one `drawGroup`, kept on the marks of the group's first attack and drawn by whichever
 * of its volleys fires first. A seed and not a list of draws, so beats may overlap, end early or run
 * for ever; the marks carry it across sub-phases and into every copy of the state.
 */
function drawGroupSeed(state: SimulationState, enemy: EnemyState, drawGroup: string): number {
  const attacks = activeAttacks(archetypeOf(state.config, enemy.archetypeId), enemy);
  const first = attacks.findIndex((attack) => attack.volleyOrigins?.drawGroup === drawGroup);
  return (enemy.attackClocks[first].marks!.drawGroupSeed ??= seedFromUnit(nextUnitRandom(state)));
}

/**
 * DC-V51-3: which entries of `positionsTiles` this volley fires from. A cycling
 * origin uses `volleysFired mod positionsTiles.length` and draws nothing. A
 * random origin draws once per burst group: the primary index, then the
 * companion chance (if authored), then the companion step choice when it
 * succeeds; the drawn indices are reused by every volley of that group.
 * `randomSets` also draws once per group: one set, in proportion to its weight.
 * With a `drawGroup` that set belongs to the beat, the burst's index, for every
 * attack of the group.
 */
function volleyOriginIndices(
  state: SimulationState,
  enemy: EnemyState,
  attack: AttackSpec,
  clock: AttackClockState,
  groupIndex: number,
): readonly number[] {
  const origins = attack.volleyOrigins!;
  const count = origins.positionsTiles.length;
  const { randomSets, drawGroup } = origins;
  if (origins.selection !== "random" && randomSets === undefined)
    return [clock.volleysFired % count];
  if (randomSets !== undefined && drawGroup !== undefined)
    return origins.neverRepeats
      ? neverRepeatingSet(randomSets, drawGroupSeed(state, enemy, drawGroup), groupIndex)
      : weightedIndices(randomSets, unitAt(drawGroupSeed(state, enemy, drawGroup), groupIndex));
  if (
    clock.volleyOriginGroupIndex !== groupIndex ||
    clock.volleyOriginIndices === undefined
  ) {
    if (randomSets !== undefined) {
      clock.volleyOriginGroupIndex = groupIndex;
      clock.volleyOriginIndices = weightedIndices(randomSets, nextUnitRandom(state));
      return clock.volleyOriginIndices;
    }
    const primary = Math.min(count - 1, Math.floor(nextUnitRandom(state) * count));
    const indices = [primary];
    if (origins.companion !== undefined && nextUnitRandom(state) < origins.companion.chance) {
      const choices = origins.companion.stepChoices;
      const step = choices[Math.min(choices.length - 1, Math.floor(nextUnitRandom(state) * choices.length))]!;
      indices.push((((primary + step) % count) + count) % count);
    }
    clock.volleyOriginGroupIndex = groupIndex;
    clock.volleyOriginIndices = Object.freeze(indices);
  }
  return clock.volleyOriginIndices;
}

/**
 * Where this volley fires from: each chosen arena-relative position plus two
 * jitter draws (x then y) of an integer in [-jitterSteps, jitterSteps] scaled
 * by `jitterTiles / jitterSteps`. Without `volleyOrigins` the enemy's own
 * position, drawing nothing.
 */
function volleyOriginTilesList(
  state: SimulationState,
  enemy: EnemyState,
  attack: AttackSpec,
  clock: AttackClockState,
  groupIndex: number,
): readonly Vector2[] {
  const origins = attack.volleyOrigins;
  if (origins === undefined) return [enemy.positionTiles];
  const { positionsTiles, jitterTiles, jitterSteps } = origins;
  const centre = state.config.arena.shape.centerTiles;
  const drawStep = () =>
    Math.floor(nextUnitRandom(state) * (2 * jitterSteps + 1)) - jitterSteps;
  const scale = jitterTiles / jitterSteps;
  return volleyOriginIndices(state, enemy, attack, clock, groupIndex).map((index) => {
    const position = positionsTiles[index]!;
    const jitterX = drawStep();
    const jitterY = drawStep();
    return {
      x: centre.x + position.x + jitterX * scale,
      y: centre.y + position.y + jitterY * scale,
    };
  });
}

/**
 * Whether a `playerWithinDegrees` attack may fire this volley. The gate is read at every shot of a burst,
 * and once it is false the burst is over. The cadence and the random draws go on as if it had fired.
 */
function playerGateOpen(
  clock: AttackClockState,
  shotIndex: number,
  withinDegrees: number,
  playerTiles: Vector2,
  originTiles: Vector2,
  bearings: readonly ResolvedBearing[],
): boolean {
  const open =
    (shotIndex === 0 || !clock.burstEnded) &&
    bearings.every((bearing) => {
      const from = shotSpawnTiles(originTiles, bearing);
      const toPlayerRadians = Math.atan2(playerTiles.y - from.y, playerTiles.x - from.x);
      const heading = bearing.headingRadians ?? bearing.bearingRadians;
      const turnDegrees = wrapDegrees(((toPlayerRadians - heading) * 180) / Math.PI);
      return Math.min(turnDegrees, 360 - turnDegrees) <= withinDegrees;
    });
  clock.burstEnded = !open;
  return open;
}

/** Fires one volley of `attack` from `enemy` at the current simulation time. */
function fireVolley(
  state: SimulationState,
  enemy: EnemyState,
  attack: AttackSpec,
  clock: AttackClockState,
  shotIndex: number,
  groupIndex: number,
  selected?: Readonly<{ projectile: ProjectileSpec; speedTilesPerSecond?: number }>,
): void {
  const projectile = selected?.projectile ?? projectileOf(state.config, attack.projectileId);
  // A `one-of` first draws one number that picks its entry (equal chance),
  // before the picked entry's own scatter draws below (K11).
  const { pattern } =
    attack.pattern.kind === "one-of"
      ? {
          pattern: pickRandom(state, attack.pattern.patterns),
        }
      : attack;
  // A volley draws one unit-random value per final scatter shot (a top-level
  // scatter or a scatter inside a ring's arms), in depth-first arm order,
  // advancing the shared generator cursor - the only place this attack's
  // randomness enters, so draw order across attacks and enemies stays fixed
  // by the authored/enemy-insertion order the caller already iterates in
  // (K11). A pattern with no scatter draws nothing. `resolveBearings` itself
  // never draws; it only consumes these.
  const drawCount = scatterDrawCount(pattern);
  const drawnUnitRandoms =
    drawCount > 0
      ? Array.from({ length: drawCount }, () => nextUnitRandom(state))
      : undefined;
  const ownerPositionTiles =
    enemy.spawnedByEnemyId === null
      ? undefined
      : state.enemies.find((candidate) => candidate.id === enemy.spawnedByEnemyId)?.positionTiles;
  // An owner-aimed volley whose owner is gone has no bearing: it fires nothing
  // and never aims elsewhere. Its draws above are already consumed.
  if (ownerPositionTiles === undefined && "aim" in pattern && pattern.aim === "owner") {
    clock.volleysFired++;
    return;
  }
  const originTilesList = volleyOriginTilesList(
    state,
    enemy,
    attack,
    clock,
    groupIndex,
  );
  for (const originTiles of originTilesList) {
    const bearings = resolveBearings(pattern, {
      ownerPositionTiles,
      enemyPositionTiles: originTiles,
      playerPositionTiles: state.player.positionTiles,
      enemyHeadingRadians: enemy.headingRadians,
      arenaCenterTiles: state.config.arena.shape.centerTiles,
      ringPhaseRadians: clock.ringPhaseRadians,
      volleyIndexInBurst: shotIndex,
      burstsFired: groupIndex,
      volleyIndex: clock.volleysFired,
      // Arm spread is measured from this clock's epoch, not the simulation's,
      // so a re-entered phase starts its spread over instead of inheriting it.
      secondsSinceEpoch: Math.max(0, state.elapsedSeconds - clock.epochSeconds),
      drawnUnitRandoms,
    });
    if (
      attack.playerWithinDegrees !== undefined &&
      !playerGateOpen(clock, shotIndex, attack.playerWithinDegrees, state.player.positionTiles, originTiles, bearings)
    )
      continue;
    for (const bearing of bearings) {
      const spawnTiles = shotSpawnTiles(originTiles, bearing);
      const headingRadians = bearing.headingRadians ?? bearing.bearingRadians;
      if (projectile.type === "bomb")
        state.bombs.push(
          createBomb(
            projectile,
            state.nextShardId++,
            spawnTiles,
            headingRadians,
            attack.target === "player" ? state.player.positionTiles : undefined,
          ),
        );
      else
        state.shards.push(
          createShard(
            projectile,
            state.nextShardId++,
            spawnTiles,
            headingRadians,
            selected?.speedTilesPerSecond,
          ),
        );
    }
  }
  clock.volleysFired++;
}
