import { expect, test } from "vitest";
import { weaponHitZone } from "../simulation/geometry";
import { weaponZonePixels } from "./hit-zone-drawing";
import { pixelsPerTile } from "./presentation";

test("the drawn hit zone is the simulation's zone scaled to world pixels", () => {
  const center = { x: 3, y: 4 };
  const tiles = weaponHitZone(center, 0.7, 1.5, 0.5);
  const pixels = weaponZonePixels(center, 0.7, 1.5, 0.5);
  expect(pixels).toHaveLength(tiles.length);
  tiles.forEach((corner, index) => {
    expect(pixels[index]?.x).toBeCloseTo(corner.x * pixelsPerTile, 9);
    expect(pixels[index]?.y).toBeCloseTo(corner.y * pixelsPerTile, 9);
  });
});
