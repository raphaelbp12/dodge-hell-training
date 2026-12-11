import type { Vector2 } from "../models";
import { cameraRelativeMovement } from "./camera-relative-input";

/**
 * World aim angle for a pointer (plan V31 D-31-11): no Phaser, DOM or React.
 * `offsetFromPlayer` is the pointer's screen position minus the player's
 * screen position (the camera is centred on the player). A screen vector is
 * turned by the camera angle to give its world vector, the same mapping as
 * movement (`camera-relative-input.ts`). Returns radians clockwise on screen
 * from +x, or `null` when the pointer is exactly on the player.
 */
export function pointerAimRadians(
  offsetFromPlayer: Vector2,
  cameraAngleRadians: number,
): number | null {
  if (offsetFromPlayer.x === 0 && offsetFromPlayer.y === 0) return null;
  const world = cameraRelativeMovement(offsetFromPlayer, cameraAngleRadians);
  return Math.atan2(world.y, world.x);
}
