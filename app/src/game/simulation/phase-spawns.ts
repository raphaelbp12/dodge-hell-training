import type { EnemyArchetype, PhaseSpawnSpec, PhaseSpec } from "../config/encounter/types";
import type { EnemyState, Vector2 } from "../models";
import {
  createEnemy,
  liveMinionCount,
  liveOwnedArchetypeCount,
} from "./enemies";
import { nextUnitRandom } from "./state";
import type { SimulationState } from "./state";
import { archetypeOf } from "../config/encounter/lookup";
import { arenaInradiusTiles, pointOnRing } from "./geometry";
import { currentPhaseOf, phaseSpawnsFor } from "./phase-queries";
import { degreesToRadians } from "../config/encounter/build";
import { roundingToleranceSeconds } from "./float-tolerance";

/** Removes `ownerId`'s minions of `phase`'s spawn archetypes, with every enemy they spawned in turn. */
export function despawnPhaseEntryMinions(state: SimulationState, ownerId: number, phase: PhaseSpec): void {
  const archetypeIds = new Set(
    [
      phase.spawns,
      ...(phase.variants ?? []).map((variant) => variant.spawns),
      ...(phase.subPhases ?? []).map((subPhase) => subPhase.spawns),
    ]
      .flatMap((specs) => specs ?? [])
      .map((spec) => spec.archetypeId),
  );
  const removed = new Set<number>();
  for (const enemy of state.enemies)
    if (enemy.spawnedByEnemyId === ownerId && archetypeIds.has(enemy.archetypeId))
      removed.add(enemy.id);
  // Spawners precede what they spawn in the list, so one pass reaches every descendant.
  for (const enemy of state.enemies)
    if (enemy.spawnedByEnemyId !== null && removed.has(enemy.spawnedByEnemyId)) removed.add(enemy.id);
  if (removed.size > 0) state.enemies = state.enemies.filter((enemy) => !removed.has(enemy.id));
}

/**
 * Removes every enemy `ownerId` spawned with `despawnOnExit` set (K: the
 * source's Killer Bees despawning when the Queen switches attacks). Their
 * already-fired shards are untouched - they expire on their own lifetimes,
 * exactly as the once-fired rules require.
 */
export function despawnExitedMinions(state: SimulationState, ownerId: number): void {
  state.enemies = state.enemies.filter(
    (enemy) => !(enemy.spawnedByEnemyId === ownerId && enemy.despawnOnExit),
  );
}

/** Normalizes an angle into [0, 2 pi), the application's clockwise heading range. */
function normalizedRadians(radians: number): number {
  const turn = 2 * Math.PI;
  return ((radians % turn) + turn) % turn;
}

/** The four cardinal directions of `random-cross-around-owner`, in draw order. */
const CROSS_DIRECTIONS_TILES: readonly Vector2[] = Object.freeze([
  { x: -1, y: 0 },
  { x: 0, y: -1 },
  { x: 0, y: 1 },
  { x: 1, y: 0 },
]);

function isScheduledSpawn(spec: PhaseSpawnSpec): boolean {
  return spec.everySeconds !== undefined || (spec.firstSpawnSeconds ?? 0) > 0;
}

/**
 * Resolves one spawn entry, spreading its count evenly around the chosen ring
 * and offsetting the whole group by the authored golden angle (keyed off the
 * ever-increasing `nextEnemyId`), or using the authored placement. Suppressed,
 * not queued, past `maxConcurrentMinions` or the spec's own live cap, and
 * counted per archetype on the owner for the current phase.
 */
function resolveSpawn(
  state: SimulationState,
  owner: EnemyState,
  spec: PhaseSpawnSpec,
): void {
  const globalRoom = Math.max(
    0,
    state.config.maxConcurrentMinions - liveMinionCount(state),
  );
  const ownerRoom =
    spec.maxConcurrent === undefined
      ? spec.count
      : Math.max(
          0,
          spec.maxConcurrent -
            liveOwnedArchetypeCount(state, owner.id, spec.archetypeId),
        );
  const toSpawn = Math.min(spec.count, ownerRoom, globalRoom);
  const { placement } = spec;
  const center =
    placement.kind === "arena-ring"
      ? state.config.arena.shape.centerTiles
      : owner.positionTiles;
  const radiusTiles =
    placement.kind === "ring-around-owner"
      ? placement.radiusTiles
      : placement.kind === "arena-ring"
        ? placement.ringRadiusFraction *
          arenaInradiusTiles(state.config.arena.shape)
        : 0;
  const baseBearingRadians =
    state.nextEnemyId * state.config.spawns.goldenAngleRadians;
  const counts = (owner.phaseSpawnSpawned ??= {});
  const spawnedArchetype = archetypeOf(state.config, spec.archetypeId);
  // A spawned minion that starts in a phase with variants draws its own choice
  // inside the loop below, once per actually created minion.
  const startPhase = spawnedArchetype.phases[spec.startPhaseIndex];
  for (let index = 0; index < toSpawn; index++) {
    const instance =
      placement.kind === "offsets-from-owner"
        ? placement.instances[index]
        : undefined;
    const startVariantIndex =
      startPhase?.variants === undefined
        ? undefined
        : chooseVariantIndex(state, startPhase);
    let spawnPosition: Vector2;
    if (instance !== undefined) {
      spawnPosition = {
        x: center.x + instance.offsetTiles.x,
        y: center.y + instance.offsetTiles.y,
      };
    } else if (placement.kind === "random-cross-around-owner") {
      const direction = CROSS_DIRECTIONS_TILES[index]!;
      const radiusTilesAt =
        placement.minRadiusTiles +
        (placement.maxRadiusTiles - placement.minRadiusTiles) *
          nextUnitRandom(state);
      spawnPosition = {
        x: center.x + radiusTilesAt * direction.x,
        y: center.y + radiusTilesAt * direction.y,
      };
    } else {
      const bearingRadians =
        baseBearingRadians + (index * 2 * Math.PI) / spec.count;
      spawnPosition = pointOnRing(center, radiusTiles, bearingRadians);
    }
    const minion = createEnemy(
      state.config,
      spec.archetypeId,
      state.nextEnemyId++,
      state.elapsedSeconds,
      spawnPosition,
      {
        startPhaseIndex: spec.startPhaseIndex,
        ...(startVariantIndex === undefined
          ? {}
          : { variantIndex: startVariantIndex }),
        spawnedByEnemyId: owner.id,
        despawnOnExit: spec.despawnOnExit,
        ownerPositionTiles: owner.positionTiles,
        spawnedAtClockTicks: state.surviveClockTicks,
        ...(instance?.initialAttackDelaySeconds === undefined
          ? {}
          : { initialAttackDelaySeconds: instance.initialAttackDelaySeconds }),
        ...(instance?.orbitPhaseDegrees === undefined
          ? {}
          : { orbitPhaseDegrees: instance.orbitPhaseDegrees }),
      },
    );
    if (instance?.headingDegrees !== undefined)
      minion.headingRadians = degreesToRadians(instance.headingDegrees);
    else if (
      instance !== undefined &&
      placement.kind === "offsets-from-owner" &&
      placement.headingFromOwnerBearingOffsetDegrees !== undefined
    ) {
      const bearingToOwnerRadians = Math.atan2(
        owner.positionTiles.y - minion.positionTiles.y,
        owner.positionTiles.x - minion.positionTiles.x,
      );
      minion.headingRadians = normalizedRadians(
        bearingToOwnerRadians +
          degreesToRadians(placement.headingFromOwnerBearingOffsetDegrees),
      );
    }
    state.enemies.push(minion);
    counts[spec.archetypeId] = (counts[spec.archetypeId] ?? 0) + 1;
    resolveEntrySpawns(state, minion, spawnedArchetype);
  }
}

/** Immediate entry spawns for a phase plus registration of its scheduled spawns. */
export function resolvePhaseEntrySpawns(
  state: SimulationState,
  owner: EnemyState,
  phase: PhaseSpec,
): void {
  const specs = phaseSpawnsFor(phase, owner);
  owner.phaseSpawnFired = specs === null ? [] : specs.map(() => 0);
  if (specs === null) return;
  for (const spec of specs)
    if (!isScheduledSpawn(spec)) resolveSpawn(state, owner, spec);
}

/**
 * Resolves the spawns authored by the (sub)phase an enemy starts in. Called
 * for every newly created enemy - both the primary/timed-spawn path and a
 * phase-driven minion - since `createEnemy` itself only anchors clocks and
 * cannot reach `state` to create further enemies.
 */
export function resolveEntrySpawns(
  state: SimulationState,
  enemy: EnemyState,
  archetype: EnemyArchetype,
): void {
  const phase = currentPhaseOf(archetype, enemy);
  resolvePhaseEntrySpawns(state, enemy, phase);
  const subPhase = phase.subPhases?.[enemy.subPhaseIndex];
  if (subPhase) resolveSpawns(state, enemy, subPhase.spawns);
  if (phase.retireOnEnter === true) enemy.retired = true;
}

export function resolveSpawns(
  state: SimulationState,
  owner: EnemyState,
  specs: readonly PhaseSpawnSpec[] | null,
): void {
  if (!specs) return;
  for (const spec of specs) resolveSpawn(state, owner, spec);
}

/**
 * Fires every due scheduled phase-level spawn of every live owner. Each due
 * time is `phaseEnteredAtSeconds + firstSpawnSeconds + k * everySeconds`; a
 * suppressed spawn is skipped, not queued, and the schedule keeps advancing.
 */
export function updatePhaseSpawns(state: SimulationState): void {
  for (const owner of [...state.enemies]) {
    if (owner.retired) continue;
    const archetype = archetypeOf(state.config, owner.archetypeId);
    const phase = currentPhaseOf(archetype, owner);
    const specs = phaseSpawnsFor(phase, owner);
    if (specs === null) continue;
    if (
      owner.phaseSpawnFired === undefined ||
      owner.phaseSpawnFired.length !== specs.length
    )
      owner.phaseSpawnFired = specs.map(() => 0);
    const fired = owner.phaseSpawnFired;
    for (let specIndex = 0; specIndex < specs.length; specIndex++) {
      const spec = specs[specIndex]!;
      if (!isScheduledSpawn(spec)) continue;
      const firstSpawnSeconds = spec.firstSpawnSeconds ?? 0;
      if (spec.everySeconds === undefined) {
        if (fired[specIndex]! > 0) continue;
        const dueSeconds = owner.phaseEnteredAtSeconds + firstSpawnSeconds;
        if (state.elapsedSeconds + roundingToleranceSeconds(dueSeconds) < dueSeconds)
          continue;
        fired[specIndex] = 1;
        resolveSpawn(state, owner, spec);
        continue;
      }
      const everySeconds = spec.everySeconds;
      for (;;) {
        const firedCount = fired[specIndex]!;
        const dueSeconds =
          owner.phaseEnteredAtSeconds + firstSpawnSeconds + firedCount * everySeconds;
        const tolerance = roundingToleranceSeconds(
          Math.max(state.elapsedSeconds, dueSeconds),
        );
        if (state.elapsedSeconds + tolerance < dueSeconds) break;
        fired[specIndex] = firedCount + 1;
        resolveSpawn(state, owner, spec);
      }
    }
  }
}

/** One seeded weighted draw selecting a phase variant index. */
export function chooseVariantIndex(state: SimulationState, phase: PhaseSpec): number {
  const variants = phase.variants!;
  const totalWeight = variants.reduce((sum, variant) => sum + variant.weight, 0);
  const draw = nextUnitRandom(state) * totalWeight;
  let cumulative = 0;
  for (let index = 0; index < variants.length; index++) {
    cumulative += variants[index]!.weight;
    if (draw < cumulative) return index;
  }
  return variants.length - 1;
}
