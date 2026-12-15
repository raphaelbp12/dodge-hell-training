import type { ProjectileAppearanceSpec } from "../config/encounter";
import { uprightOrientation } from "./camera-upright";

/**
 * Drawn rotation of one projectile sprite: counter-rotated upright under the
 * camera, then turned by the shard heading unless the appearance opts out
 * (`rotatesWithHeading: false`), plus its authored clockwise offset.
 */
export function shardSpriteRotation(
  appearance: Pick<
    ProjectileAppearanceSpec,
    "rotatesWithHeading" | "rotationOffsetDegrees"
  >,
  headingRadians: number,
  cameraRotation: number,
): number {
  const heading =
    appearance.rotatesWithHeading === false ? undefined : headingRadians;
  const offsetRadians =
    ((appearance.rotationOffsetDegrees ?? 0) * Math.PI) / 180;
  return uprightOrientation(cameraRotation, heading) + offsetRadians;
}
