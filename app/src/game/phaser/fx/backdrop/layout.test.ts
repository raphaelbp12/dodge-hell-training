import { describe, expect, it } from "vitest";
import type { ArenaShape } from "../../../models";
import { pixelsPerTile } from "../../presentation";
import { reservedColourReason } from "../reserved-colours";
import {
  allBackdropColours, animationAt, bakeScale, buildScenery, edgeFadeTiles, distanceOutsideArena, insideArena, maxAnimatedPrims, maxTextureSidePixels,
  rimPrims, seededRandom, themeFor,
} from "./layout";

const c = { x: 10, y: 10 };
const shapes: ArenaShape[] = [
  { kind: "circle", centerTiles: c, radiusTiles: 12 },
  { kind: "square", centerTiles: c, halfWidthTiles: 12 },
  { kind: "octagon", centerTiles: c, flatHalfWidthTiles: 12, cornerSumTiles: 18 },
];
const ids = ["killer-bee-queen", "crystal-worm-child-head", "loom-core", "miasma-cube", "patience-king", "celestial-prism", "orrery-core"];

describe("backdrop layout", () => {
  it("seeds deterministically", () => {
    const a = seededRandom(5);
    const b = seededRandom(5);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
  it("maps ids to themes with a neutral default", () => {
    expect(ids.map(themeFor)).toEqual(["hive", "crystal", "loom", "miasma", "patience", "celestial", "patience"]);
    // Orrery has no theme of its own until phase 166, so it gets the neutral default.
    expect(themeFor("nope")).toBe("patience");
  });
  it("uses no reserved colour", () => {
    for (const colour of allBackdropColours()) expect(reservedColourReason(colour)).toBeNull();
  });
  it("places nothing inside the arena and fills past the spread", () => {
    for (const shape of shapes) {
      for (const id of ids) {
        const scenery = buildScenery(shape, id);
        expect(scenery.baseHalfTiles * 2 * pixelsPerTile * bakeScale).toBeLessThanOrEqual(maxTextureSidePixels);
        expect(scenery.animated.length).toBeLessThanOrEqual(maxAnimatedPrims);
        for (const prim of [...scenery.still.slice(1, scenery.still.length - rimPrims(shape).length - 4 * edgeFadeTiles), ...scenery.animated]) {
          const n = prim.pts.length;
          const mx = prim.shape === "circle" ? prim.pts[0]! : (prim.pts[0]! + prim.pts[n - 2]!) / 2;
          const my = prim.shape === "circle" ? prim.pts[1]! : (prim.pts[1]! + prim.pts[n - 1]!) / 2;
          expect(insideArena(shape, mx, my, 0)).toBe(false);
        }
        expect(scenery.still.length).toBeGreaterThan(20);
        expect(scenery.animated.length).toBeGreaterThan(0);
      }
    }
  });
  it("measures clearance by true distance", () => {
    expect(distanceOutsideArena(shapes[0]!, 10 + 15, 10)).toBeCloseTo(3);
    expect(distanceOutsideArena(shapes[1]!, 10 + 15, 10 + 16)).toBeCloseTo(5);
    expect(distanceOutsideArena(shapes[2]!, 10 + 12, 10 + 12)).toBeCloseTo(6 / Math.SQRT2);
    expect(distanceOutsideArena(shapes[2]!, 10, 10)).toBe(0);
  });
  it("is identical on every build", () => {
    expect(buildScenery(shapes[0]!, ids[0]!)).toEqual(buildScenery(shapes[0]!, ids[0]!));
  });
  it("rim grows outward of the floor", () => {
    const square = rimPrims(shapes[1]!);
    expect(square[0]!.pts[0]).toBeLessThan(10 - 12);
  });
  it("animates deterministically from the clock", () => {
    const anim = { kind: "pulse", phase: 0, periodSeconds: 4, amountTiles: 0 } as const;
    expect(animationAt(anim, 1).alpha).toBeCloseTo(1);
    expect(animationAt(anim, 1)).toEqual(animationAt(anim, 1));
    expect(animationAt({ ...anim, kind: "drift", amountTiles: 2 }, 0).dx).toBe(0);
  });
});
