import {
  primaryArchetype,
  type AttackPattern,
  type EncounterConfig,
  type ProjectileAppearanceSpec,
  type ProjectileSpec,
} from "../game/config/encounter";
import { wrapDegrees } from "../game/math";
import type { ArenaShape, Vector2 } from "../game/models";
import { resolveBombDestination } from "../game/simulation/bombs";
import { scatterDrawCount } from "../game/simulation/patterns";
import {
  acceleratingDistanceAtAge,
  curvedShardOrientationAtAge,
  curvedShardPositionAtAge,
  resolveShardLifetime,
  stepDistanceAtAge,
} from "../game/simulation/projectiles";
import { pathPoseAtAge } from "../game/simulation/path-motion";
import { assertSeed, nextSeed, unitFromSeed } from "../game/simulation/random";

export type PreviewProjectile = Readonly<{
  /** The index of the drawn track in the study, for the highlight (step 86.4). */
  tagIndex: number;
  appearance: ProjectileAppearanceSpec;
  /** Seconds since the shard was fired: the drawing's spin runs on it. */
  ageSeconds: number;
  positionTiles: Vector2;
  orientationRadians: number;
}>;

export type PreviewDetonation = Readonly<{
  tagIndex: number;
  positionTiles: Vector2;
  radiusTiles: number;
}>;

export type PreviewFrame = Readonly<{
  timeSeconds: number;
  arena: ArenaShape;
  emitterTiles: Vector2;
  playerTiles: Vector2;
  /** N20: the enemy-rotation slider, in radians; shown as an arrow on the emitter. */
  headingRadians: number;
  projectiles: readonly PreviewProjectile[];
  detonations: readonly PreviewDetonation[];
}>;

/**
 * Where the primary enemy stands at the start of a fight: the arena centre
 * under the `arena-center` spawn rule, as `resolveSpawnPosition` places it,
 * otherwise the archetype's authored spawn. The archetype's `spawnTiles` alone
 * can lie outside the arena (Killer Bee Queen), which hid every projectile.
 */
export function emitterTilesOf(config: EncounterConfig): Vector2 {
  return config.spawns.placement.rule === "arena-center"
    ? config.arena.shape.centerTiles
    : primaryArchetype(config).spawnTiles;
}

/**
 * N20: where the heading slider starts: the primary archetype's
 * `initialHeadingDegrees`, or 0, normalised into the slider's 0-360 range.
 */
export function initialHeadingSliderDegrees(config: EncounterConfig): number {
  const degrees = primaryArchetype(config).initialHeadingDegrees ?? 0;
  return wrapDegrees(degrees);
}

type PoseAtAge = Readonly<{
  positionTiles: Vector2;
  orientationRadians: number;
}> | null;

export function poseAtAge(
  projectile: ProjectileSpec,
  spawnTiles: Vector2,
  bearingRadians: number,
  ageSeconds: number,
  targetTiles?: Vector2,
): PoseAtAge {
  if (projectile.type === "bomb") {
    if (ageSeconds < 0 || ageSeconds >= projectile.travelSeconds) return null;
    const target = resolveBombDestination(
      projectile,
      spawnTiles,
      bearingRadians,
      targetTiles,
    );
    const fraction = ageSeconds / projectile.travelSeconds;
    return {
      positionTiles: {
        x: spawnTiles.x + (target.x - spawnTiles.x) * fraction,
        y: spawnTiles.y + (target.y - spawnTiles.y) * fraction,
      },
      orientationRadians: bearingRadians,
    };
  }
  const { lifetimeSeconds, reversalAgeSeconds } =
    resolveShardLifetime(projectile);
  if (ageSeconds < 0 || ageSeconds >= lifetimeSeconds) return null;
  const { motion, speedTilesPerSecond: speed } = projectile;
  if (motion.kind === "turning" || motion.kind === "wavy")
    return {
      positionTiles: curvedShardPositionAtAge(
        motion,
        speed,
        spawnTiles,
        bearingRadians,
        ageSeconds,
      ),
      orientationRadians: curvedShardOrientationAtAge(
        motion,
        speed,
        bearingRadians,
        ageSeconds,
      ),
    };
  if (motion.kind === "path")
    return pathPoseAtAge(motion.legs, speed, spawnTiles, bearingRadians, ageSeconds);
  const travelledTiles =
    motion.kind === "accelerating"
      ? acceleratingDistanceAtAge(motion, speed, ageSeconds)
      : motion.kind === "step"
        ? stepDistanceAtAge(motion, speed, ageSeconds)
        : speed *
          (ageSeconds < reversalAgeSeconds
            ? ageSeconds
            : 2 * reversalAgeSeconds - ageSeconds);
  return {
    positionTiles: {
      x: spawnTiles.x + Math.cos(bearingRadians) * travelledTiles,
      y: spawnTiles.y + Math.sin(bearingRadians) * travelledTiles,
    },
    orientationRadians: bearingRadians,
  };
}

/**
 * Every scatter draw a volley of `pattern` takes, from the game's generator
 * started at `seed`. The game fires scatter at random, so the preview does too
 * (study-parity P08, user decision 2026-12-07, reversing plan V14 M09): an even
 * fan here made `scatter` look like `spread`, which the game fires differently.
 */
export function scatterDrawsFor(pattern: AttackPattern, seed: number): number[] {
  let state = assertSeed(seed);
  return Array.from({ length: scatterDrawCount(pattern) }, () => unitFromSeed((state = nextSeed(state))));
}

/** How long after firing a projectile can still be drawn: in flight, or exploding. */
export function drawnLifetimeSeconds(projectile: ProjectileSpec, explosionSeconds: number): number {
  return projectile.type === "bomb"
    ? projectile.travelSeconds + explosionSeconds
    : resolveShardLifetime(projectile).lifetimeSeconds;
}
