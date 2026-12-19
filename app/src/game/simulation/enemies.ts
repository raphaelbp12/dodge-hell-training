import { degreesToRadians } from "../config/encounter/build";
import type { EncounterConfig } from "../config/encounter/types";
import type { AttackSpec, MovementSpec } from "../config/encounter/types";
import type { EnemyState, Vector2 } from "../models";
import { archetypeOf } from "../config/encounter/lookup";
import { convexPartsBoundingRadiusTiles, distanceBetween } from "./geometry";
import { createAttackClocks } from "./phase-queries";
import type { SimulationState } from "./state";

/** Count of live enemies spawned by another enemy (minions). */
export function liveMinionCount(state: SimulationState): number {
  let count = 0;
  for (const enemy of state.enemies) if (enemy.spawnedByEnemyId !== null) count++;
  return count;
}

/** Broadphase bound: player body plus the largest compound body across the projectile catalog. */
export function boundingRadiusTiles(config: EncounterConfig): number {
  const radius = (vertices: readonly Vector2[]): number =>
    Math.max(...vertices.map((vertex) => Math.hypot(vertex.x, vertex.y)));
  return (
    radius(config.player.verticesTiles) +
    Math.max(
      ...Object.values(config.projectiles).map((projectile) =>
        convexPartsBoundingRadiusTiles(projectile.collisionPartsTiles),
      ),
    )
  );
}

/**
 * The middle of an enemy's hit area when it stands at `positionTiles`: what the sword and contact touch and
 * what is drawn. Shots, movement, the arena walls, spawning and the survive zone keep to the position itself.
 */
export function bodyCenterOf(
  config: EncounterConfig,
  enemy: Pick<EnemyState, "archetypeId" | "positionTiles">,
  positionTiles: Vector2 = enemy.positionTiles,
): Vector2 {
  const offsetYTiles = archetypeOf(config, enemy.archetypeId).bodyOffsetYTiles;
  if (offsetYTiles === undefined) return positionTiles;
  return { x: positionTiles.x, y: positionTiles.y + offsetYTiles };
}

/**
 * Builds one enemy instance with one attack clock per authored attack, each
 * anchored at the enemy's spawn time, so a later arrival serves its own
 * initial cooldown. Clocks are built in authored order, which is also the
 * order shards are pushed in, so a fixed input sequence stays reproducible.
 */
export type CreateEnemyOptions = Readonly<{
  /** K18: the phase index a spawned minion begins in, instead of its archetype's phase 0. */
  startPhaseIndex?: number;
  spawnedByEnemyId?: number | null;
  despawnOnExit?: boolean;
  /** A phase-level minion with `despawnOnExit` that a change of sub-phase leaves in place. */
  staysThroughSubPhases?: boolean;
  /** The owner's position at spawn: the one reference for owner-distance gates and square-loop speed. */
  ownerPositionTiles?: Vector2;
  /** Replaces the initial delay of every cadence attack clock of this instance. */
  initialAttackDelaySeconds?: number;
  /** Replaces the orbit initial phase, in degrees, of this instance. */
  orbitPhaseDegrees?: number;
  /** The survive clock's tick count at spawn; absent at the start of an attempt. */
  spawnedAtClockTicks?: number;
}>;

export function createEnemy(
  config: EncounterConfig,
  archetypeId: string,
  id: number,
  spawnedAtSeconds: number,
  positionTiles?: Vector2,
  options: CreateEnemyOptions = {},
): EnemyState {
  const archetype = archetypeOf(config, archetypeId);
  const phaseIndex = options.startPhaseIndex ?? 0;
  const phase = archetype.phases[phaseIndex];
  // A phase with sub-phases is anchored as if the enemy had just entered its
  // first sub-phase (step 22.4), the same entry effects `enterSubPhase` would
  // apply; a phase with none behaves exactly as step 22.3 left it.
  const subPhase = phase.subPhases?.[0] ?? null;
  const attacks = subPhase ? [...phase.attacks, ...subPhase.attacks] : phase.attacks;
  const telegraphSeconds = subPhase?.telegraphSeconds ?? phase.telegraphSeconds;
  const invulnerableOnEnterSeconds =
    subPhase?.invulnerableOnEnterSeconds ?? phase.invulnerableOnEnterSeconds;
  const spawnPositionTiles = { ...(positionTiles ?? archetype.spawnTiles) };
  const attackClocks = createAttackClocks(
    attacks,
    spawnedAtSeconds + telegraphSeconds,
    spawnedAtSeconds,
  );
  const owner = options.ownerPositionTiles;
  const ownerDistanceTiles =
    owner === undefined
      ? undefined
      : distanceBetween(spawnPositionTiles, owner);
  const instanceDelay = options.initialAttackDelaySeconds;
  const instanceOrbitPhase = options.orbitPhaseDegrees;
  const movement = subPhase?.movement ?? phase.movement;
  const enemy: EnemyState = {
    id,
    archetypeId,
    positionTiles: spawnPositionTiles,
    spawnHomeTiles: { ...spawnPositionTiles },
    headingRadians: degreesToRadians(archetype.initialHeadingDegrees ?? 0),
    spawnedAtSeconds,
    attackClocks,
    nextContactEligibleSeconds: spawnedAtSeconds,
    movementPhaseRadians: 0,
    wanderTargetTiles: null,
    // Due immediately: the first movement tick after spawn draws a wander
    // enemy's opening target rather than leaving it stuck at null.
    wanderRetargetAtSeconds: spawnedAtSeconds,
    healthHp: archetype.health?.maxHealthHp ?? null,
    maxHealthHp: archetype.health?.maxHealthHp ?? null,
    invulnerableUntilSeconds: spawnedAtSeconds + invulnerableOnEnterSeconds,
    phaseIndex,
    phaseEnteredAtSeconds: spawnedAtSeconds,
    phaseEnteredAtClockTicks: options.spawnedAtClockTicks ?? 0,
    subPhaseIndex: 0,
    subPhaseEnteredAtSeconds: spawnedAtSeconds,
    spawnedByEnemyId: options.spawnedByEnemyId ?? null,
    despawnOnExit: options.despawnOnExit ?? false,
    ...(options.staysThroughSubPhases ? { staysThroughSubPhases: true } : {}),
    ...(ownerDistanceTiles === undefined ? {} : { ownerDistanceAtSpawnTiles: ownerDistanceTiles }),
    ...(instanceDelay === undefined ? {} : { instanceInitialAttackDelaySeconds: instanceDelay }),
    ...(instanceOrbitPhase === undefined ? {} : { instanceOrbitPhaseDegrees: instanceOrbitPhase }),
  };
  applyOwnerDerivedInstance(enemy, attacks, movement);
  return enemy;
}

/**
 * Applies the spawn-time owner-derived values to an enemy's freshly built
 * clocks: the instance's own initial delay, the owner-distance gate, and a
 * square loop's speed. Called at spawn and again on every phase or sub-phase
 * entry, which rebuilds the clocks and the active movement.
 */
export function applyOwnerDerivedInstance(
  enemy: EnemyState,
  attacks: readonly AttackSpec[],
  movement: MovementSpec,
): void {
  const distance = enemy.ownerDistanceAtSpawnTiles;
  attacks.forEach((attack, index) => {
    const clock = enemy.attackClocks[index];
    if (enemy.instanceInitialAttackDelaySeconds !== undefined && attack.cadence !== undefined)
      clock.initialDelaySeconds = enemy.instanceInitialAttackDelaySeconds;
    if (
      distance !== undefined &&
      attack.minimumOwnerDistanceTiles !== undefined &&
      !(distance > attack.minimumOwnerDistanceTiles)
    )
      clock.disabled = true;
  });
  if (movement.kind === "orbit") {
    const phaseDegrees = enemy.instanceOrbitPhaseDegrees ?? movement.initialPhaseDegrees;
    if (phaseDegrees !== undefined) enemy.movementPhaseRadians = degreesToRadians(phaseDegrees);
  }
  if (movement.kind === "square-loop" && distance !== undefined)
    enemy.squareLoopSpeedTilesPerSecond = distance * movement.speedFromInitialOwnerDistancePerSecond;
}
