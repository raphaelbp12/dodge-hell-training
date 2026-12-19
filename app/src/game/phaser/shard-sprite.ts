import type { ProjectileAppearanceSpec } from "../config/encounter";
import { uprightOrientation } from "./camera-upright";

/**
 * Drawn rotation of one projectile sprite: counter-rotated upright under the
 * camera, then turned by the shard heading unless the appearance opts out
 * (`rotatesWithHeading: false`), plus its authored clockwise offset and its
 * spin over the shard's age (the extract object's `Rotation`; drawing only).
 */
export function shardSpriteRotation(
  appearance: Pick<
    ProjectileAppearanceSpec,
    "rotatesWithHeading" | "rotationOffsetDegrees" | "spinDegreesPerSecond"
  >,
  headingRadians: number,
  cameraRotation: number,
  ageSeconds = 0,
): number {
  const heading =
    appearance.rotatesWithHeading === false ? undefined : headingRadians;
  const offsetRadians =
    ((appearance.rotationOffsetDegrees ?? 0) * Math.PI) / 180;
  const spinRadians = (((appearance.spinDegreesPerSecond ?? 0) * ageSeconds) * Math.PI) / 180;
  return uprightOrientation(cameraRotation, heading) + offsetRadians + spinRadians;
}

/** The colour a shard's sprite is multiplied by at `ageSeconds`; white, which changes nothing, without a `tintCycle` or `tintChoices`. */
export function shardSpriteTint(
  appearance: Pick<ProjectileAppearanceSpec, "tintCycle" | "tintChoices">,
  ageSeconds: number,
  shardId = 0,
): number {
  const { tintCycle, tintChoices } = appearance;
  if (tintChoices !== undefined) {
    // An integer hash of the id: the picks look random and never touch the simulation's random stream.
    const pick = Math.imul(shardId + 1, 2654435761) >>> 16;
    return Number.parseInt(tintChoices[pick % tintChoices.length]!.slice(1), 16);
  }
  if (tintCycle === undefined) return 0xffffff;
  const { colors, secondsPerColor } = tintCycle;
  const color = colors[Math.floor(ageSeconds / secondsPerColor) % colors.length]!;
  return Number.parseInt(color.slice(1), 16);
}
