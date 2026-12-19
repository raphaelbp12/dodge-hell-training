import type { PathLeg } from "../config/encounter/types";
import type { Vector2 } from "../models";

/** Sum of the legs: the age at which a `path` bullet expires. */
export function pathLifetimeSeconds(legs: readonly PathLeg[]): number {
  return legs.reduce((total, leg) => total + leg.seconds, 0);
}

/**
 * Position and heading of a `path` bullet at `ageSeconds`, from the spawn pose
 * alone (DC-V61-3): each leg is a closed-form arc with a linear speed ramp, and
 * the legs before the current one are summed whole. Past the last leg the pose
 * stays at the end of it.
 */
export function pathPoseAtAge(
  legs: readonly PathLeg[],
  speedTilesPerSecond: number,
  spawnPositionTiles: Vector2,
  spawnOrientationRadians: number,
  ageSeconds: number,
): { positionTiles: Vector2; orientationRadians: number } {
  let x = spawnPositionTiles.x;
  let y = spawnPositionTiles.y;
  let heading = spawnOrientationRadians;
  let speed = speedTilesPerSecond;
  let remaining = ageSeconds;
  for (const leg of legs) {
    heading += ((leg.turnDegrees ?? 0) * Math.PI) / 180;
    speed = leg.speedTilesPerSecond ?? speed;
    const endSpeed = leg.endSpeedTilesPerSecond ?? speed;
    const turnRate = ((leg.turnRateDegreesPerSecond ?? 0) * Math.PI) / 180;
    const acceleration = (endSpeed - speed) / leg.seconds;
    const flown = Math.min(remaining, leg.seconds);
    if (turnRate === 0) {
      const distance = speed * flown + (acceleration * flown * flown) / 2;
      x += Math.cos(heading) * distance;
      y += Math.sin(heading) * distance;
    } else {
      const antiderivative = (t: number): Vector2 => {
        const angle = heading + turnRate * t;
        const speedNow = speed + acceleration * t;
        return {
          x:
            (speedNow * Math.sin(angle)) / turnRate +
            (acceleration * Math.cos(angle)) / (turnRate * turnRate),
          y:
            (-speedNow * Math.cos(angle)) / turnRate +
            (acceleration * Math.sin(angle)) / (turnRate * turnRate),
        };
      };
      const end = antiderivative(flown);
      const start = antiderivative(0);
      x += end.x - start.x;
      y += end.y - start.y;
    }
    if (remaining <= leg.seconds)
      return { positionTiles: { x, y }, orientationRadians: heading + turnRate * flown };
    remaining -= leg.seconds;
    heading += turnRate * leg.seconds;
    speed = endSpeed;
  }
  return { positionTiles: { x, y }, orientationRadians: heading };
}
