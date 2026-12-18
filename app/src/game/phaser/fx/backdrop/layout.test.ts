import { describe, expect, it } from "vitest";
import type { ArenaShape } from "../../../models";
import { pixelsPerTile } from "../../presentation";
import { reservedColourReason } from "../reserved-colours";
import {
  allBackdropColours, animationAt, bakeScale, buildScenery, edgeFadeTiles, distanceOutsideArena, insideArena, maxAnimatedPrims, maxTextureSidePixels,
  rimPrims, seededRandom, themeFor, themePalettes,
} from "./layout";

const c = { x: 10, y: 10 };
const shapes: ArenaShape[] = [
  { kind: "circle", centerTiles: c, radiusTiles: 12 },
  { kind: "square", centerTiles: c, halfWidthTiles: 12 },
  { kind: "octagon", centerTiles: c, flatHalfWidthTiles: 12, cornerSumTiles: 18 },
  { kind: "rectangle", centerTiles: c, halfWidthTiles: 12, halfHeightTiles: 14 },
];
const ids = ["killer-bee-queen", "crystal-worm-child-head", "loom-core", "miasma-cube", "patience-king", "celestial-prism", "orrery-core", "leucoryx-cylinder", "foundry-crucible", "switchyard-shunter"];

describe("backdrop layout", () => {
  it("seeds deterministically", () => {
    const a = seededRandom(5);
    const b = seededRandom(5);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
  it("maps ids to themes with a neutral default", () => {
    expect(ids.map(themeFor)).toEqual(["hive", "crystal", "loom", "miasma", "patience", "celestial", "orrery", "celestial", "foundry", "switchyard"]);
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
        // The Orrery dial is the one deliberate floor mark (DC-V59-6); it is tested below.
        const marks = [...scenery.still.slice(1, scenery.still.length - rimPrims(shape).length - 4 * edgeFadeTiles), ...scenery.animated];
        const exempt = (mark: (typeof marks)[number]) => themeFor(id) === "orrery" && mark.colour === themePalettes.orrery.brass;
        for (const prim of marks.filter((mark) => !exempt(mark))) {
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
  describe("orrery floor dial", () => {
    const arena: ArenaShape = { kind: "circle", centerTiles: { x: 0, y: 0 }, radiusTiles: 11.5 };
    const dial = buildScenery(arena, "orrery-core").still.filter((prim) => prim.colour === themePalettes.orrery.brass);
    const lines = dial.filter((prim) => prim.shape === "line");
    const radii = (prim: (typeof lines)[number]) => [Math.hypot(prim.pts[0]!, prim.pts[1]!), Math.hypot(prim.pts[2]!, prim.pts[3]!)];
    const rings = lines.filter((prim) => Math.abs(radii(prim)[0]! - radii(prim)[1]!) < 1e-9);
    const ticks = lines.filter((prim) => !rings.includes(prim));

    it("is deterministic for the seed", () => {
      expect(buildScenery(arena, "orrery-core")).toEqual(buildScenery(arena, "orrery-core"));
    });
    it("draws rings at the Lamp's and the Wanderer's orbits and one round the hub", () => {
      const ringRadii = new Set(rings.map((prim) => Math.round(radii(prim)[0]! * 1000) / 1000));
      expect(ringRadii.has(4)).toBe(true);
      expect(ringRadii.has(7)).toBe(true);
      expect([...ringRadii].filter((r) => r < 3)).toHaveLength(1);
      expect(ringRadii.size).toBe(3);
    });
    it("draws twelve short ticks inside the rim at the rim posts' bearings", () => {
      expect(ticks).toHaveLength(12);
      const bearings = ticks.map((prim) => {
        const degrees = (Math.atan2(prim.pts[1]!, prim.pts[0]!) * 180) / Math.PI;
        return Math.round((degrees + 360) % 360);
      }).sort((a, b) => a - b);
      expect(bearings).toEqual([0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330]);
      for (const tick of ticks) {
        expect(Math.max(...radii(tick))).toBeLessThan(11.5);
        expect(Math.max(...radii(tick)) - Math.min(...radii(tick))).toBeLessThan(1);
      }
    });
    it("keeps every dial mark thin and faint", () => {
      for (const prim of dial) {
        expect(prim.widthTiles!).toBeLessThanOrEqual(0.12);
        expect(prim.alpha).toBeLessThanOrEqual(0.3);
      }
    });
    it("leaves the dial still and drifts only the outside arcs", () => {
      const scenery = buildScenery(arena, "orrery-core");
      expect(scenery.animated.length).toBe(2);
      for (const prim of scenery.animated) {
        expect(prim.anim?.kind).toBe("drift");
        expect(distanceOutsideArena(arena, prim.pts[0]!, prim.pts[1]!)).toBeGreaterThan(3);
      }
    });
  });
  describe("foundry scenery", () => {
    const arena: ArenaShape = { kind: "octagon", centerTiles: { x: 0, y: 0 }, flatHalfWidthTiles: 12.5, cornerSumTiles: 17 };
    const scenery = buildScenery(arena, "foundry-crucible");

    it("is deterministic for the seed", () => {
      expect(buildScenery(arena, "foundry-crucible")).toEqual(scenery);
    });
    it("draws only gear outlines in motion, far outside the floor, drifting slowly", () => {
      expect(scenery.animated.length).toBeGreaterThanOrEqual(6);
      for (const prim of scenery.animated) {
        expect(prim.anim?.kind).toBe("drift");
        expect(prim.anim!.periodSeconds).toBeGreaterThanOrEqual(60);
        expect(prim.anim!.amountTiles).toBeLessThanOrEqual(1);
        expect(distanceOutsideArena(arena, prim.pts[0]!, prim.pts[1]!)).toBeGreaterThan(3);
      }
    });
    // The renderer draws every theme at clock 0 under reduced motion (backdrop.ts `draw`), so the gears hold one fixed pose.
    it("holds one fixed pose inside its drift range at clock 0, which is what reduced motion draws", () => {
      for (const prim of scenery.animated) {
        const pose = animationAt(prim.anim!, 0);
        expect(animationAt(prim.anim!, 0)).toEqual(pose);
        expect(pose.alpha).toBe(1);
        expect(Math.abs(pose.dx)).toBeLessThanOrEqual(prim.anim!.amountTiles);
        expect(Math.abs(pose.dy)).toBeLessThanOrEqual(prim.anim!.amountTiles);
        expect(animationAt(prim.anim!, prim.anim!.periodSeconds / 4)).not.toEqual(pose);
      }
    });
  });
  describe("switchyard scenery", () => {
    const arena: ArenaShape = { kind: "octagon", centerTiles: { x: 0, y: 0 }, flatHalfWidthTiles: 11.5, cornerSumTiles: 16 };
    const scenery = buildScenery(arena, "switchyard-shunter");
    // The base, the rim and the edge fade are the shared frame; what lies between them is the theme's own.
    const marks = scenery.still.slice(1, scenery.still.length - rimPrims(arena).length - 4 * edgeFadeTiles);
    const points = (prim: (typeof marks)[number]) =>
      prim.shape === "circle" ? [[prim.pts[0]!, prim.pts[1]!]] : prim.pts.flatMap((_, i) => (i % 2 ? [] : [[prim.pts[i]!, prim.pts[i + 1]!]]));

    it("is deterministic for the seed", () => {
      expect(buildScenery(arena, "switchyard-shunter")).toEqual(scenery);
    });
    it("draws pairs of rails with sleepers, all lines", () => {
      expect(marks.length).toBeGreaterThan(100);
      expect(marks.every((prim) => prim.shape === "line")).toBe(true);
      expect(marks.every((prim) => prim.colour === themePalettes.switchyard.steel)).toBe(true);
    });
    it("keeps every end of every mark outside the floor and its rim", () => {
      for (const prim of [...marks, ...scenery.animated])
        for (const [x, y] of points(prim)) expect(distanceOutsideArena(arena, x!, y!)).toBeGreaterThan(2);
    });
    it("keeps every mark faint", () => {
      for (const prim of marks) expect(prim.alpha).toBeLessThanOrEqual(0.4);
    });
    it("pulses only a few small teal lights, which hold one pose at clock 0 as under reduced motion", () => {
      expect(scenery.animated.length).toBeGreaterThanOrEqual(6);
      for (const prim of scenery.animated) {
        expect(prim.shape).toBe("circle");
        expect(prim.colour).toBe(themePalettes.switchyard.light);
        expect(prim.pts[2]!).toBeLessThanOrEqual(0.3);
        expect(prim.anim?.kind).toBe("pulse");
        expect(prim.anim!.periodSeconds).toBeGreaterThanOrEqual(4);
        expect(animationAt(prim.anim!, 0)).toEqual(animationAt(prim.anim!, 0));
      }
    });
    it("follows the arena it is given: another floor gets its own rails, still outside it", () => {
      const other: ArenaShape = { kind: "circle", centerTiles: { x: 3, y: -2 }, radiusTiles: 9 };
      const built = buildScenery(other, "switchyard-shunter");
      expect(built).not.toEqual(scenery);
      const otherMarks = built.still.slice(1, built.still.length - rimPrims(other).length - 4 * edgeFadeTiles);
      expect(otherMarks.length).toBeGreaterThan(100);
      for (const prim of otherMarks) for (const [x, y] of points(prim)) expect(distanceOutsideArena(other, x!, y!)).toBeGreaterThan(2);
    });
  });
  it("measures clearance by true distance", () => {
    expect(distanceOutsideArena(shapes[0]!, 10 + 15, 10)).toBeCloseTo(3);
    expect(distanceOutsideArena(shapes[1]!, 10 + 15, 10 + 16)).toBeCloseTo(5);
    expect(distanceOutsideArena(shapes[2]!, 10 + 12, 10 + 12)).toBeCloseTo(6 / Math.SQRT2);
    expect(distanceOutsideArena(shapes[2]!, 10, 10)).toBe(0);
    expect(distanceOutsideArena(shapes[3]!, 10, 10)).toBe(0);
    expect(distanceOutsideArena(shapes[3]!, 10 + 11, 10 + 13)).toBe(0);
    expect(distanceOutsideArena(shapes[3]!, 10 + 15, 10 + 18)).toBeCloseTo(5);
  });
  it("is identical on every build", () => {
    expect(buildScenery(shapes[0]!, ids[0]!)).toEqual(buildScenery(shapes[0]!, ids[0]!));
  });
  it("rim grows outward of the floor", () => {
    const square = rimPrims(shapes[1]!);
    expect(square[0]!.pts[0]).toBeLessThan(10 - 12);
    const rectangle = rimPrims(shapes[3]!);
    expect(rectangle[0]!.pts[0]).toBeLessThan(10 - 12);
    expect(rectangle[0]!.pts[1]).toBeLessThan(10 - 14);
    expect(rectangle[0]!.pts[2]).toBeGreaterThan(10 + 12);
    expect(rectangle[0]!.pts[3]).toBeLessThan(10 - 14);
  });
  it("animates deterministically from the clock", () => {
    const anim = { kind: "pulse", phase: 0, periodSeconds: 4, amountTiles: 0 } as const;
    expect(animationAt(anim, 1).alpha).toBeCloseTo(1);
    expect(animationAt(anim, 1)).toEqual(animationAt(anim, 1));
    expect(animationAt({ ...anim, kind: "drift", amountTiles: 2 }, 0).dx).toBe(0);
  });
});
