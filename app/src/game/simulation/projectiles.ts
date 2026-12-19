import {
  sweptConvexPartsOverlap,
  transformBodyParts,
  transformBodyVertices,
} from "./geometry";
import { bulletOf, projectileOf } from "../config/encounter/lookup";
import { type BulletSpec, type EncounterConfig } from "../config/encounter/types";
import type { ShardState, Vector2 } from "../models";
import { clampUnit } from "../math";
import { pathLifetimeSeconds, pathPoseAtAge } from "./path-motion";

/** The two fields shard motion and collision need from SimulationState. */
export type ShardCollisionContext = Readonly<{
  config: EncounterConfig;
  collisionBoundingRadiusTiles: number;
}>;

type AcceleratingMotion = Extract<BulletSpec["motion"], { kind: "accelerating" }>;
type StepMotion = Extract<BulletSpec["motion"], { kind: "step" }>;

/** Distance an `accelerating` shard has travelled at `ageSeconds` (plan V59 Target Data Shapes). */
export function acceleratingDistanceAtAge(
  motion: AcceleratingMotion,
  initialSpeedTilesPerSecond: number,
  ageSeconds: number,
): number {
  const v0 = initialSpeedTilesPerSecond;
  const { delaySeconds, accelerationTilesPerSecondSquared: a } = motion;
  if (ageSeconds <= delaySeconds) return v0 * ageSeconds;
  const vf = motion.finalSpeedTilesPerSecond;
  const sign = Math.sign(vf - v0);
  const rampSeconds = Math.abs(vf - v0) / a;
  const sinceDelay = ageSeconds - delaySeconds;
  if (sinceDelay <= rampSeconds)
    return v0 * ageSeconds + (sign * a * sinceDelay * sinceDelay) / 2;
  return v0 * delaySeconds + ((v0 + vf) * rampSeconds) / 2 + vf * (sinceDelay - rampSeconds);
}

/** The age at which an `accelerating` shard has travelled its range. */
export function acceleratingLifetimeSeconds(
  motion: AcceleratingMotion,
  initialSpeedTilesPerSecond: number,
): number {
  const v0 = initialSpeedTilesPerSecond;
  const { delaySeconds, accelerationTilesPerSecondSquared: a, rangeTiles } = motion;
  const vf = motion.finalSpeedTilesPerSecond;
  const delayEndTiles = v0 * delaySeconds;
  if (rangeTiles <= delayEndTiles) return rangeTiles / v0;
  const sign = Math.sign(vf - v0);
  const rampSeconds = Math.abs(vf - v0) / a;
  const rampEndTiles = delayEndTiles + ((v0 + vf) * rampSeconds) / 2;
  if (rangeTiles <= rampEndTiles) {
    const rampTiles = rangeTiles - delayEndTiles;
    return (
      delaySeconds +
      (Math.sqrt(v0 * v0 + 2 * sign * a * rampTiles) - v0) / (sign * a)
    );
  }
  return delaySeconds + rampSeconds + (rangeTiles - rampEndTiles) / vf;
}

/** Position of an `accelerating` shard: a straight line along its spawn heading. */
export function acceleratingShardPositionAtAge(
  motion: AcceleratingMotion,
  initialSpeedTilesPerSecond: number,
  spawnPositionTiles: Vector2,
  spawnOrientationRadians: number,
  ageSeconds: number,
): Vector2 {
  const distance = acceleratingDistanceAtAge(motion, initialSpeedTilesPerSecond, ageSeconds);
  return {
    x: spawnPositionTiles.x + Math.cos(spawnOrientationRadians) * distance,
    y: spawnPositionTiles.y + Math.sin(spawnOrientationRadians) * distance,
  };
}

/** Distance a `step` shard has travelled at `ageSeconds`: initial speed until the switch, then the second speed. */
export function stepDistanceAtAge(
  motion: StepMotion,
  initialSpeedTilesPerSecond: number,
  ageSeconds: number,
): number {
  const { stepAfterSeconds: switchSeconds, speedAfterTilesPerSecond: afterSpeed } = motion;
  if (ageSeconds <= switchSeconds) return initialSpeedTilesPerSecond * ageSeconds;
  return (
    initialSpeedTilesPerSecond * switchSeconds +
    afterSpeed * (ageSeconds - switchSeconds)
  );
}

/** The age at which a `step` shard has travelled its range. */
export function stepLifetimeSeconds(
  motion: StepMotion,
  initialSpeedTilesPerSecond: number,
): number {
  const { stepAfterSeconds: switchSeconds, speedAfterTilesPerSecond: afterSpeed, rangeTiles } =
    motion;
  const beforeTiles = initialSpeedTilesPerSecond * switchSeconds;
  if (rangeTiles <= beforeTiles) return rangeTiles / initialSpeedTilesPerSecond;
  return switchSeconds + (rangeTiles - beforeTiles) / afterSpeed;
}

/** Position of a `step` shard: a straight line along its spawn heading. */
export function stepShardPositionAtAge(
  motion: StepMotion,
  initialSpeedTilesPerSecond: number,
  spawnPositionTiles: Vector2,
  spawnOrientationRadians: number,
  ageSeconds: number,
): Vector2 {
  const distance = stepDistanceAtAge(motion, initialSpeedTilesPerSecond, ageSeconds);
  return {
    x: spawnPositionTiles.x + Math.cos(spawnOrientationRadians) * distance,
    y: spawnPositionTiles.y + Math.sin(spawnOrientationRadians) * distance,
  };
}

/**
 * Resolves a shard's lifetime and reversal age from its projectile's motion
 * kind. `linear`'s range is published speed times lifetime (ROTMG's rule for
 * every straight-line projectile), so its lifetime derives from the range
 * rather than being authored a second time; its reversal age is set to
 * `Infinity` so the existing reversal branch in `advanceShard` can never fire,
 * which keeps `linear` on the same code path as `boomerang` with no second
 * branch to maintain.
 */
export function resolveShardLifetime(
  projectile: BulletSpec,
  speedTilesPerSecond: number = projectile.speedTilesPerSecond,
): { lifetimeSeconds: number; reversalAgeSeconds: number } {
  const { motion } = projectile;
  if (motion.kind === "boomerang") {
    return {
      lifetimeSeconds: motion.lifetimeSeconds,
      reversalAgeSeconds: motion.reversalAgeSeconds,
    };
  }
  if (motion.kind === "accelerating") {
    return {
      lifetimeSeconds: acceleratingLifetimeSeconds(motion, speedTilesPerSecond),
      reversalAgeSeconds: Infinity,
    };
  }
  if (motion.kind === "step") {
    return {
      lifetimeSeconds: stepLifetimeSeconds(motion, speedTilesPerSecond),
      reversalAgeSeconds: Infinity,
    };
  }
  if (motion.kind === "staged") {
    return {
      lifetimeSeconds: motion.firstStageSeconds,
      reversalAgeSeconds: Infinity,
    };
  }
  if (motion.kind === "path") {
    return { lifetimeSeconds: pathLifetimeSeconds(motion.legs), reversalAgeSeconds: Infinity };
  }
  return {
    lifetimeSeconds: motion.rangeTiles / speedTilesPerSecond,
    reversalAgeSeconds: Infinity,
  };
}

/**
 * Closed-form position of a `turning` or `wavy` shard at age `t`, evaluated
 * directly from its spawn pose rather than integrated incrementally - an
 * incremental integral's error would depend on how many fixed steps a single
 * update executed, which would break determinism (K11). The collision test
 * sweeps a straight chord between the exact positions at a step's start and
 * end ages, which is why this is the only place either path is evaluated.
 */
export type CurvedProjectileMotion = Extract<
  BulletSpec["motion"],
  { kind: "turning" | "wavy" }
>;

export function curvedShardPositionAtAge(
  motion: CurvedProjectileMotion,
  speedTilesPerSecond: number,
  spawnPositionTiles: Vector2,
  spawnOrientationRadians: number,
  ageSeconds: number,
): Vector2 {
  if (motion.kind === "turning") {
    const turnRateRadiansPerSecond =
      (motion.turnRateDegreesPerSecond * Math.PI) / 180;
    const headingRadians =
      spawnOrientationRadians + turnRateRadiansPerSecond * ageSeconds;
    const radiusTiles = speedTilesPerSecond / turnRateRadiansPerSecond;
    return {
      x:
        spawnPositionTiles.x +
        radiusTiles * (Math.sin(headingRadians) - Math.sin(spawnOrientationRadians)),
      y:
        spawnPositionTiles.y -
        radiusTiles * (Math.cos(headingRadians) - Math.cos(spawnOrientationRadians)),
    };
  }
  const angularFrequency = 2 * Math.PI * motion.frequencyHz;
  const lateralOffsetTiles =
    motion.amplitudeTiles * Math.sin(angularFrequency * ageSeconds);
  const forwardTiles = speedTilesPerSecond * ageSeconds;
  const forwardX = Math.cos(spawnOrientationRadians);
  const forwardY = Math.sin(spawnOrientationRadians);
  // Perpendicular to the spawn heading, rotated +90 degrees.
  const lateralX = -forwardY;
  const lateralY = forwardX;
  return {
    x: spawnPositionTiles.x + forwardTiles * forwardX + lateralOffsetTiles * lateralX,
    y: spawnPositionTiles.y + forwardTiles * forwardY + lateralOffsetTiles * lateralY,
  };
}

/** Heading a `turning` or `wavy` shard's body should face at age `t`. */
export function curvedShardOrientationAtAge(
  motion: CurvedProjectileMotion,
  speedTilesPerSecond: number,
  spawnOrientationRadians: number,
  ageSeconds: number,
): number {
  if (motion.kind === "turning") {
    const turnRateRadiansPerSecond =
      (motion.turnRateDegreesPerSecond * Math.PI) / 180;
    return spawnOrientationRadians + turnRateRadiansPerSecond * ageSeconds;
  }
  const angularFrequency = 2 * Math.PI * motion.frequencyHz;
  const forwardX = Math.cos(spawnOrientationRadians);
  const forwardY = Math.sin(spawnOrientationRadians);
  const lateralX = -forwardY;
  const lateralY = forwardX;
  const lateralVelocity =
    motion.amplitudeTiles * angularFrequency * Math.cos(angularFrequency * ageSeconds);
  return Math.atan2(
    speedTilesPerSecond * forwardY + lateralVelocity * lateralY,
    speedTilesPerSecond * forwardX + lateralVelocity * lateralX,
  );
}

/** Body angle of a spinning `linear` shard at age `t`, whatever its heading; undefined for every other shard. */
export function spinOrientationAtAge(
  motion: BulletSpec["motion"],
  ageSeconds: number,
): number | undefined {
  if ((motion.kind !== "linear" && motion.kind !== "accelerating") || motion.spinDegreesPerSecond === undefined) return undefined;
  return ((motion.spinDegreesPerSecond * Math.PI) / 180) * ageSeconds;
}

function isCurvedMotion(
  motion: BulletSpec["motion"],
): motion is Extract<BulletSpec["motion"], { kind: "turning" | "wavy" }> {
  return motion.kind === "turning" || motion.kind === "wavy";
}

/**
 * Builds one shard fired from `positionTiles` along `orientationRadians`.
 * `speedTilesPerSecond` is an attack's selected speed (DC-V47-16); it replaces
 * the catalog speed for velocity and the range-derived lifetime.
 */
export function createShard(
  projectile: BulletSpec,
  id: number,
  positionTiles: Vector2,
  orientationRadians: number,
  speedTilesPerSecond: number = projectile.speedTilesPerSecond,
): ShardState {
  const { lifetimeSeconds, reversalAgeSeconds } =
    resolveShardLifetime(projectile, speedTilesPerSecond);
  const velocityTilesPerSecond = {
    x: Math.cos(orientationRadians) * speedTilesPerSecond,
    y: Math.sin(orientationRadians) * speedTilesPerSecond,
  };
  return {
    id,
    projectileId: projectile.id,
    orientationRadians: spinOrientationAtAge(projectile.motion, 0) ?? orientationRadians,
    positionTiles: { ...positionTiles },
    velocityTilesPerSecond,
    ageSeconds: 0,
    damageHp: projectile.damageHp,
    reversalAgeSeconds,
    lifetimeSeconds,
    hasReversed: false,
    hasHitPlayer: false,
    spawnPositionTiles: { ...positionTiles },
    spawnOrientationRadians: orientationRadians,
  };
}

/**
 * Re-applies a weapon's fired-with values to shards already in flight and drops
 * any that the new lifetime has already expired.
 *
 * Damage, reversal age and lifetime are one category - values a shard was fired
 * with - so one rule governs all three (G09). This is the single write site for
 * that category outside shard creation, which is why it is a named operation
 * here rather than inline in the debug setter.
 */
export function restampLiveShards(
  shards: readonly ShardState[],
  projectile: BulletSpec,
): ShardState[] {
  const { lifetimeSeconds, reversalAgeSeconds } =
    resolveShardLifetime(projectile);
  return shards.filter((shard) => {
    shard.damageHp = projectile.damageHp;
    shard.reversalAgeSeconds = reversalAgeSeconds;
    shard.lifetimeSeconds = lifetimeSeconds;
    if (shard.ageSeconds >= shard.reversalAgeSeconds) shard.hasReversed = true;
    const speed =
      projectile.speedTilesPerSecond * (shard.hasReversed ? -1 : 1);
    shard.velocityTilesPerSecond = {
      x: Math.cos(shard.orientationRadians) * speed,
      y: Math.sin(shard.orientationRadians) * speed,
    };
    return shard.ageSeconds < shard.lifetimeSeconds;
  });
}

/**
 * Whether the segment passes through the open square |x|, |y| < `half` around the origin. As in the recreation's client
 * (a miss when |dx| >= half or |dy| >= half), the edge and the corners miss. The client samples once a frame; the sweep
 * over our fixed step stays.
 */
function segmentTouchesSquare(start: Vector2, end: Vector2, half: number): boolean {
  let entry = -Infinity;
  let exit = Infinity;
  for (const axis of ["x", "y"] as const) {
    const from = start[axis];
    const travel = end[axis] - from;
    if (travel === 0) {
      if (Math.abs(from) >= half) return false;
      continue;
    }
    const a = (-half - from) / travel;
    const b = (half - from) / travel;
    entry = Math.max(entry, Math.min(a, b));
    exit = Math.min(exit, Math.max(a, b));
  }
  // The open interval (entry, exit) must meet [0, 1].
  return entry < exit && exit > 0 && entry < 1;
}

/** Whether the segment passes through the open disk of `radius` around the origin; its edge misses. */
function segmentTouchesCircle(start: Vector2, end: Vector2, radius: number): boolean {
  const x = end.x - start.x;
  const y = end.y - start.y;
  const lengthSquared = x * x + y * y;
  const along = lengthSquared === 0 ? 0 : clampUnit(-(start.x * x + start.y * y) / lengthSquared);
  return Math.hypot(start.x + along * x, start.y + along * y) < radius;
}

export function shardOverlapsPlayer(
  context: ShardCollisionContext,
  shardStart: Vector2,
  shardEnd: Vector2,
  playerStart: Vector2,
  playerEnd: Vector2,
  shard: ShardState,
): boolean {
  const relativeStart = {
    x: shardStart.x - playerStart.x,
    y: shardStart.y - playerStart.y,
  };
  const relativeEnd = {
    x: shardEnd.x - playerEnd.x,
    y: shardEnd.y - playerEnd.y,
  };
  const bound =
    context.collisionBoundingRadiusTiles +
    Number.EPSILON *
      64 *
      Math.max(
        1,
        Math.abs(shardStart.x),
        Math.abs(shardStart.y),
        Math.abs(playerStart.x),
        Math.abs(playerStart.y),
      );
  if (
    Math.min(relativeStart.x, relativeEnd.x) > bound ||
    Math.max(relativeStart.x, relativeEnd.x) < -bound ||
    Math.min(relativeStart.y, relativeEnd.y) > bound ||
    Math.max(relativeStart.y, relativeEnd.y) < -bound
  )
    return false;
  const projectile = projectileOf(context.config, shard.projectileId);
  // A staged shard's first stage is harmless; it only starts colliding after transforming.
  if (projectile.type === "bullet") {
    if (projectile.motion.kind === "staged") return false;
    // The shot is a point, as in the source: its body, its heading and the player's outline play no part.
    if (projectile.hitSquareHalfTiles !== undefined)
      return segmentTouchesSquare(relativeStart, relativeEnd, projectile.hitSquareHalfTiles);
    if (projectile.hitCircleRadiusTiles !== undefined)
      return segmentTouchesCircle(relativeStart, relativeEnd, projectile.hitCircleRadiusTiles);
  }
  return sweptConvexPartsOverlap(
    transformBodyParts(
      projectile.collisionPartsTiles,
      shardStart,
      shard.orientationRadians,
    ),
    { x: shardEnd.x - shardStart.x, y: shardEnd.y - shardStart.y },
    transformBodyVertices(context.config.player.verticesTiles, playerStart),
    { x: playerEnd.x - playerStart.x, y: playerEnd.y - playerStart.y },
  );
}

export function interpolatePosition(
  start: Vector2,
  end: Vector2,
  fraction: number,
): Vector2 {
  return {
    x: start.x + (end.x - start.x) * fraction,
    y: start.y + (end.y - start.y) * fraction,
  };
}

function moveShard(
  context: ShardCollisionContext,
  projectile: BulletSpec,
  shard: ShardState,
  elapsedSeconds: number,
  playerStart: Vector2,
  playerEnd: Vector2,
): boolean {
  const shardStart = shard.positionTiles;
  if (projectile.motion.kind === "staged") {
    shard.positionTiles = {
      x: shard.positionTiles.x + shard.velocityTilesPerSecond.x * elapsedSeconds,
      y: shard.positionTiles.y + shard.velocityTilesPerSecond.y * elapsedSeconds,
    };
    return false;
  }
  if (isCurvedMotion(projectile.motion)) {
    const ageAtSegmentEndSeconds = shard.ageSeconds + elapsedSeconds;
    shard.positionTiles = curvedShardPositionAtAge(
      projectile.motion,
      projectile.speedTilesPerSecond,
      shard.spawnPositionTiles,
      shard.spawnOrientationRadians,
      ageAtSegmentEndSeconds,
    );
    shard.orientationRadians = curvedShardOrientationAtAge(
      projectile.motion,
      projectile.speedTilesPerSecond,
      shard.spawnOrientationRadians,
      ageAtSegmentEndSeconds,
    );
  } else if (projectile.motion.kind === "accelerating") {
    shard.positionTiles = acceleratingShardPositionAtAge(
      projectile.motion,
      projectile.speedTilesPerSecond,
      shard.spawnPositionTiles,
      shard.spawnOrientationRadians,
      shard.ageSeconds + elapsedSeconds,
    );
    const spin = spinOrientationAtAge(projectile.motion, shard.ageSeconds + elapsedSeconds);
    if (spin !== undefined) shard.orientationRadians = spin;
  } else if (projectile.motion.kind === "path") {
    const pose = pathPoseAtAge(
      projectile.motion.legs,
      projectile.speedTilesPerSecond,
      shard.spawnPositionTiles,
      shard.spawnOrientationRadians,
      shard.ageSeconds + elapsedSeconds,
    );
    shard.positionTiles = pose.positionTiles;
    shard.orientationRadians = pose.orientationRadians;
  } else if (projectile.motion.kind === "step") {
    shard.positionTiles = stepShardPositionAtAge(
      projectile.motion,
      projectile.speedTilesPerSecond,
      shard.spawnPositionTiles,
      shard.spawnOrientationRadians,
      shard.ageSeconds + elapsedSeconds,
    );
  } else {
    shard.positionTiles = {
      x: shard.positionTiles.x + shard.velocityTilesPerSecond.x * elapsedSeconds,
      y: shard.positionTiles.y + shard.velocityTilesPerSecond.y * elapsedSeconds,
    };
    const spin = spinOrientationAtAge(projectile.motion, shard.ageSeconds + elapsedSeconds);
    if (spin !== undefined) shard.orientationRadians = spin;
  }
  return (
    !shard.hasHitPlayer &&
    shardOverlapsPlayer(
      context,
      shardStart,
      shard.positionTiles,
      playerStart,
      playerEnd,
      shard,
    )
  );
}

export function advanceShard(
  context: ShardCollisionContext,
  shard: ShardState,
  elapsedSeconds: number,
  playerStart: Vector2,
  playerEnd: Vector2,
): { alive: boolean; hitPlayer: boolean } {
  // One lookup per step: a second one made the advance-shard benchmark 47 percent slower.
  const projectile = bulletOf(context.config, shard.projectileId);
  const initialAgeSeconds = shard.ageSeconds;
  let hitPlayer = false;
  let segmentPlayerStart = playerStart;
  function moveSegment(segmentSeconds: number): void {
    const endFraction =
      (shard.ageSeconds - initialAgeSeconds + segmentSeconds) / elapsedSeconds;
    const segmentPlayerEnd = interpolatePosition(
      playerStart,
      playerEnd,
      endFraction,
    );
    const segmentHit = moveShard(
      context,
      projectile,
      shard,
      segmentSeconds,
      segmentPlayerStart,
      segmentPlayerEnd,
    );
    hitPlayer = hitPlayer || segmentHit;
    segmentPlayerStart = segmentPlayerEnd;
  }
  // Inline, not roundingToleranceSeconds: the call here made the advance-shard benchmark 20 percent slower.
  const boundaryToleranceSeconds = shard.lifetimeSeconds * Number.EPSILON * 16;
  let targetAgeSeconds = Math.min(
    shard.ageSeconds + elapsedSeconds,
    shard.lifetimeSeconds,
  );
  for (const boundarySeconds of [
    shard.reversalAgeSeconds,
    shard.lifetimeSeconds,
  ]) {
    if (
      Math.abs(targetAgeSeconds - boundarySeconds) <= boundaryToleranceSeconds
    )
      targetAgeSeconds = boundarySeconds;
  }
  if (!shard.hasReversed && targetAgeSeconds >= shard.reversalAgeSeconds) {
    moveSegment(shard.reversalAgeSeconds - shard.ageSeconds);
    shard.ageSeconds = shard.reversalAgeSeconds;
    shard.velocityTilesPerSecond = {
      x: -shard.velocityTilesPerSecond.x,
      y: -shard.velocityTilesPerSecond.y,
    };
    shard.hasReversed = true;
  }
  moveSegment(targetAgeSeconds - shard.ageSeconds);
  shard.ageSeconds = targetAgeSeconds;
  if (shard.ageSeconds < shard.lifetimeSeconds) return { alive: true, hitPlayer };
  const { motion } = projectile;
  if (motion.kind !== "staged") return { alive: false, hitPlayer };
  transformStagedShard(context, shard, motion.nextProjectileId);
  return { alive: true, hitPlayer };
}

/** Replaces a finished staged shard in place with its second-stage projectile. */
function transformStagedShard(
  context: ShardCollisionContext,
  shard: ShardState,
  nextProjectileId: string,
): void {
  const next = bulletOf(context.config, nextProjectileId);
  Object.assign(shard, createShard(next, shard.id, shard.positionTiles, shard.orientationRadians));
}
