import { describe, expect, test } from "vitest";
import { pointerAimRadians } from "./camera-aim";
import { weaponHitZone } from "../simulation/geometry";
import { weaponZonePixels } from "./hit-zone-drawing";
import { pixelsPerTile } from "./presentation";

const QUARTER = Math.PI / 2;
const right = { x: 10, y: 0 };
const below = { x: 0, y: 10 };
const left = { x: -10, y: 0 };

describe("pointerAimRadians (plan V31 D-31-11)", () => {
  test("at camera rotation 0 the screen direction is the world direction", () => {
    expect(pointerAimRadians(right, 0)).toBeCloseTo(0);
    expect(pointerAimRadians(below, 0)).toBeCloseTo(QUARTER);
    expect(Math.abs(pointerAimRadians(left, 0)!)).toBeCloseTo(Math.PI);
  });

  test("a camera turned 90 degrees clockwise turns the world aim by 90 degrees", () => {
    expect(pointerAimRadians(right, QUARTER)).toBeCloseTo(QUARTER);
    expect(Math.abs(pointerAimRadians(below, QUARTER)!)).toBeCloseTo(Math.PI);
    expect(pointerAimRadians(left, QUARTER)).toBeCloseTo(-QUARTER);
  });

  test("a camera turned 180 degrees flips the aim", () => {
    expect(Math.abs(pointerAimRadians(right, Math.PI)!)).toBeCloseTo(Math.PI);
    expect(pointerAimRadians(below, Math.PI)).toBeCloseTo(-QUARTER);
    expect(pointerAimRadians(left, Math.PI)).toBeCloseTo(0);
  });

  test("a pointer exactly on the player has no direction", () => {
    expect(pointerAimRadians({ x: 0, y: 0 }, 1)).toBeNull();
  });
});

describe("weaponZonePixels (D-31-14)", () => {
  test("is the simulation's rectangle for the same angle, in pixels", () => {
    const centre = { x: 3, y: -2 };
    const sim = weaponHitZone(centre, 0.7, 4, 0.5);
    const drawn = weaponZonePixels(centre, 0.7, 4, 0.5);
    expect(drawn).toHaveLength(4);
    drawn.forEach((corner, index) => {
      expect(corner.x).toBeCloseTo(sim[index]!.x * pixelsPerTile);
      expect(corner.y).toBeCloseTo(sim[index]!.y * pixelsPerTile);
    });
  });
});
