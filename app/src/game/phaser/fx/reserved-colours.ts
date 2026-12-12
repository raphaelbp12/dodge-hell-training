import appearances from "../../data/projectile-appearances.json";
import { hexToNumber, palette } from "../../config/palette";

/**
 * Colours the browser tests count on the canvas to find the player, the
 * enemies, shots, the floor, the health bar and hit numbers
 * (`renderedPixels` in `tests/helpers.ts`). A decoration or effect drawn in
 * one of them is miscounted as that thing, so every effect palette is checked
 * against `reservedColourReason` in its own unit test.
 */
const EXACT = new Set<number>([
  hexToNumber(palette.arena.ground),
  hexToNumber(palette.health.fill),
  hexToNumber(palette.health.empty),
  hexToNumber(palette.entity.shard),
  hexToNumber(palette.entity.spentShard),
  ...Object.values(
    appearances.appearances as Record<string, { palette: Record<string, string> }>,
  ).flatMap((appearance) => Object.values(appearance.palette).map(hexToNumber)),
]);

/** Why `colour` (0xRRGGBB) must not be drawn by an effect, or null when it is free. */
export function reservedColourReason(colour: number): string | null {
  const red = (colour >> 16) & 0xff;
  const green = (colour >> 8) & 0xff;
  const blue = colour & 0xff;
  if (red > 225 && green > 235 && blue > 225) return "counted as the player";
  if (red > 200 && green > 70 && green < 160 && blue < 150)
    return "counted as an enemy";
  if (red > 130 && green > 50 && green < 160 && blue > green && blue < red)
    return "counted as a hit number";
  if (EXACT.has(colour)) return "an exact floor, health-bar or shot colour";
  return null;
}
