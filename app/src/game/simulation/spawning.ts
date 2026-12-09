import type { Arena, EnemyState, Vector2 } from "../models";
import { fullTurnRadians, nextUnitRandom } from "./state";
import type { SimulationState } from "./state";
import type { SpawnRule } from "../config/encounter/types";
import { archetypeOf } from "../config/encounter/lookup";
import { constrainBodyToArena, pointOnRing } from "./geometry";
import { createEnemy } from "./enemies";
import { resolveEntrySpawns } from "./phases";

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
  enemy.positionTiles = constrainBodyToArena(
    archetypeOf(state.config, enemy.archetypeId).verticesTiles,
    resolved,
    state.config.arena,
  );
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
    Math.max(state.elapsedSeconds, state.nextSpawnSeconds) *
    Number.EPSILON *
    16;
  while (state.elapsedSeconds + toleranceSeconds >= state.nextSpawnSeconds) {
    spawnEnemy(state);
    state.nextSpawnSeconds += everySeconds;
  }
}
