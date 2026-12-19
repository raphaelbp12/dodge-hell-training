import type { Arena, EnemyState, Vector2 } from "../models";
import { fullTurnRadians, nextUnitRandom, pickRandom } from "./state";
import type { SimulationState } from "./state";
import type { SpawnRule } from "../config/encounter/types";
import { archetypeOf } from "../config/encounter/lookup";
import { constrainBodyToArena, pointOnRing } from "./geometry";
import { createEnemy, liveMinionCount } from "./enemies";
import { roundingToleranceSeconds } from "./float-tolerance";
import { resolveEntrySpawns } from "./phases";
import { isResting } from "./phase-queries";

/**
 * Resolves where the encounter's opening spawn (and every later repeat of
 * it) should appear, dispatching on the encounter's authored placement rule
 * (step 40.1). Shared by `spawnEnemy` and, reused rather than recomputed, by
 * `applyDrill`'s live-switch reposition (step 40.2).
 */
export function resolveSpawnPosition(
  state: SimulationState,
  spawns: SpawnRule,
  arena: Arena,
): Vector2 {
  if (spawns.placement.rule === "arena-center") return arena.shape.centerTiles;
  if (spawns.placement.rule === "arena-offset")
    return {
      x: arena.shape.centerTiles.x + spawns.placement.offsetTiles.x,
      y: arena.shape.centerTiles.y + spawns.placement.offsetTiles.y,
    };
  const offsetX = state.player.positionTiles.x - arena.shape.centerTiles.x;
  const offsetY = state.player.positionTiles.y - arena.shape.centerTiles.y;
  const distanceTiles = Math.hypot(offsetX, offsetY);
  // Stryker disable ArithmeticOperator: equivalent, a bearing of -pi and one of +pi differ by a full turn and give the same ring point.
  const awayBearing =
    distanceTiles === 0
      ? nextUnitRandom(state) * fullTurnRadians
      : Math.atan2(offsetY, offsetX) + Math.PI;
  // Stryker restore ArithmeticOperator
  const bearing =
    awayBearing + state.enemies.length * spawns.goldenAngleRadians;
  return pointOnRing(
    arena.shape.centerTiles,
    spawns.placement.ringRadiusTiles,
    bearing,
  );
}

export function spawnEnemy(state: SimulationState): EnemyState | null {
  const { spawns, arena } = state.config;
  if (state.enemies.length >= spawns.maxConcurrent) return null;
  const enemy = createEnemy(
    state.config,
    spawns.archetypeId,
    state.nextEnemyId++,
    state.elapsedSeconds,
    resolveSpawnPosition(state, spawns, arena),
    { spawnedAtClockTicks: state.surviveClockTicks },
  );
  state.enemies.push(enemy);
  resolveEntrySpawns(state, enemy, archetypeOf(state.config, spawns.archetypeId));
  return enemy;
}

/**
 * Repositions the primary enemy to the encounter's spawn-placement
 * resolution (step 40.2), used when a live drill switch forces a phase on a
 * running attempt. Minions are despawned/respawned by phase machinery
 * already and must not be touched here.
 */
export function repositionPrimaryEnemy(state: SimulationState): void {
  const enemy = state.enemies.find(
    (candidate) => candidate.archetypeId === state.config.primaryArchetypeId,
  );
  if (!enemy) return;
  const resolved = resolveSpawnPosition(state, state.config.spawns, state.config.arena);
  const archetype = archetypeOf(state.config, enemy.archetypeId);
  enemy.positionTiles = archetype.ignoresWalls
    ? resolved
    : constrainBodyToArena(archetype.verticesTiles, resolved, state.config.arena);
}

/**
 * Resolves due spawns. A suppressed spawn is skipped rather than deferred: the
 * schedule keeps advancing, so lowering the cap does not bank arrivals.
 */
export function updateSpawns(state: SimulationState): void {
  const { everySeconds } = state.config.spawns;
  // `null` means the opening spawn (schedule index 0) is never repeated (K10).
  if (everySeconds === null) return;
  const toleranceSeconds =
    // Stryker disable next-line MethodExpression: equivalent: elapsed and due differ by less than 16 ulp when the tolerance decides, so max and min give the same tolerance to within a float step no time can represent; any larger gap decides the comparison alone.
    roundingToleranceSeconds(Math.max(state.elapsedSeconds, state.nextSpawnSeconds));
  while (state.elapsedSeconds + toleranceSeconds >= state.nextSpawnSeconds) {
    spawnEnemy(state);
    state.nextSpawnSeconds += everySeconds;
  }
}

/**
 * Fires every due spawn wave (plan V51 DC-V51-5). Wave k of a spawner is due
 * at `spawnedAtSeconds + firstSpawnSeconds + k * everySeconds`, computed from
 * the authored interval so it cannot drift. Each wave draws one pattern and
 * spawns one minion per position, skipping positions past the wave's live cap
 * or the shared minion cap rather than queueing them.
 */
export function updateSpawnWaves(state: SimulationState): void {
  const { centerTiles } = state.config.arena.shape;
  for (const owner of [...state.enemies]) {
    const waves = archetypeOf(state.config, owner.archetypeId).spawnWaves;
    if (!waves || isResting(owner)) continue;
    const fired = (owner.spawnWavesFired ??= waves.map(() => 0));
    for (let waveIndex = 0; waveIndex < waves.length; waveIndex++) {
      const wave = waves[waveIndex]!;
      // Defence in depth behind the validator's minimum: an interval below one step
      // (or one lost to float rounding) must still advance the catch-up.
      const everySeconds = Math.max(wave.everySeconds, state.config.simulation.fixedStepSeconds);
      for (;;) {
        const firedCount = fired[waveIndex]!;
        const dueSeconds =
          owner.spawnedAtSeconds +
          wave.firstSpawnSeconds +
          firedCount * everySeconds;
        if (state.elapsedSeconds + roundingToleranceSeconds(dueSeconds) < dueSeconds) break;
        fired[waveIndex] = firedCount + 1;
        const pattern =
          wave.patternSelection === "cycle"
            ? wave.patterns[firedCount % wave.patterns.length]!
            : pickRandom(state, wave.patterns);
        for (const offset of pattern) {
          const liveOwned = state.enemies.filter(
            (enemy) =>
              enemy.spawnedByEnemyId === owner.id && enemy.archetypeId === wave.archetypeId,
          ).length;
          if (
            liveOwned >= wave.maxConcurrent ||
            liveMinionCount(state) >= state.config.maxConcurrentMinions
          )
            break;
          const minion = createEnemy(
            state.config,
            wave.archetypeId,
            state.nextEnemyId++,
            state.elapsedSeconds,
            { x: centerTiles.x + offset.x, y: centerTiles.y + offset.y },
            {
              spawnedByEnemyId: owner.id,
              ownerPositionTiles: owner.positionTiles,
              spawnedAtClockTicks: state.surviveClockTicks,
            },
          );
          state.enemies.push(minion);
          resolveEntrySpawns(state, minion, archetypeOf(state.config, wave.archetypeId));
        }
      }
    }
  }
}

/**
 * Removes every enemy whose spawn age has reached its archetype's
 * `despawnAfterSeconds` (plan V51 DC-V51-5). Age only: no health, death event
 * or owner-phase change is involved, and shards already fired stay in flight.
 */
export function despawnAgedEnemies(state: SimulationState): void {
  state.enemies = state.enemies.filter((enemy) => {
    const limit = archetypeOf(state.config, enemy.archetypeId).despawnAfterSeconds;
    if (limit === undefined) return true;
    const dueSeconds = enemy.spawnedAtSeconds + limit;
    return state.elapsedSeconds + roundingToleranceSeconds(dueSeconds) < dueSeconds;
  });
}
