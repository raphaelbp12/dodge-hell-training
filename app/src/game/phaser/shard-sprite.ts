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

/** The colour a shard's sprite is multiplied by at `ageSeconds`; white, which changes nothing, without a `tintCycle`. */
export function shardSpriteTint(
  appearance: Pick<ProjectileAppearanceSpec, "tintCycle">,
  ageSeconds: number,
): number {
  const { tintCycle } = appearance;
  if (tintCycle === undefined) return 0xffffff;
  const { colors, secondsPerColor } = tintCycle;
  const color = colors[Math.floor(ageSeconds / secondsPerColor) % colors.length]!;
  return Number.parseInt(color.slice(1), 16);
}
