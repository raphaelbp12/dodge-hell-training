import { describe, expect, it } from "vitest";
import { ENCOUNTER_CONFIG } from "../../../config/encounter";
import {
  BLINK_PERIOD_SECONDS,
  bodyExtentsOf,
  DecorClock,
  DETAIL_MARGIN_FRACTION,
  insideDistanceTiles,
  isBlinking,
  localDirection,
  STILL_FRAME_SECONDS,
} from "./geometry";

const octagon = [
  { x: -0.3, y: -0.5 }, { x: 0.3, y: -0.5 }, { x: 0.5, y: -0.3 }, { x: 0.5, y: 0.3 },
  { x: 0.3, y: 0.5 }, { x: -0.3, y: 0.5 }, { x: -0.5, y: 0.3 }, { x: -0.5, y: -0.3 },
];

describe("bodyExtentsOf", () => {
  const bodies = [
    octagon,
    ENCOUNTER_CONFIG.player.verticesTiles,
    ...Object.values(ENCOUNTER_CONFIG.archetypes).map((archetype) => archetype.verticesTiles),
  ];

  it.each(bodies.map((body, index) => [index, body] as const))(
    "keeps the detail box %i clear of the outline and its extreme points",
    (_, body) => {
      const extents = bodyExtentsOf(body);
      const margin = DETAIL_MARGIN_FRACTION * Math.min(extents.halfWidthTiles, extents.halfHeightTiles);
      for (const sx of [-1, 1])
        for (const sy of [-1, 1])
          expect(
            insideDistanceTiles(body, { x: sx * extents.detailHalfWidthTiles, y: sy * extents.detailHalfHeightTiles }),
          ).toBeGreaterThanOrEqual(margin - 1e-12);
      expect(extents.detailHalfWidthTiles).toBeLessThan(extents.halfWidthTiles);
      expect(extents.detailHalfHeightTiles).toBeLessThan(extents.halfHeightTiles);
    },
  );

  it("leaves a usable detail box in the octagon", () => {
    const extents = bodyExtentsOf(octagon);
    expect(extents.halfWidthTiles).toBe(0.5);
    expect(extents.detailHalfWidthTiles).toBeGreaterThan(0.3);
  });
});

describe("insideDistanceTiles", () => {
  it("is positive inside, negative outside, either winding", () => {
    expect(insideDistanceTiles(octagon, { x: 0, y: 0 })).toBeCloseTo(0.5);
    expect(insideDistanceTiles([...octagon].reverse(), { x: 0, y: 0 })).toBeCloseTo(0.5);
    expect(insideDistanceTiles(octagon, { x: 0.6, y: 0 })).toBeCloseTo(-0.1);
  });
});

describe("localDirection", () => {
  it("turns a world direction into the body's drawn frame", () => {
    const out = { x: 0, y: 0 };
    localDirection(3, 0, 0, out);
    expect(out).toEqual({ x: 1, y: 0 });
    // Body drawn turned by +90 degrees: world +x is local -y.
    localDirection(2, 0, Math.PI / 2, out);
    expect(out.x).toBeCloseTo(0);
    expect(out.y).toBeCloseTo(-1);
    localDirection(0, 0, 1, out);
    expect(out).toEqual({ x: 0, y: 0 });
  });
});

describe("DecorClock", () => {
  it("follows the simulation clock and creeps while it stands still", () => {
    const clock = new DecorClock();
    expect(clock.advance(0)).toBeCloseTo(STILL_FRAME_SECONDS);
    expect(clock.advance(0)).toBeCloseTo(2 * STILL_FRAME_SECONDS);
    expect(clock.advance(0.5)).toBeCloseTo(0.5 + 2 * STILL_FRAME_SECONDS);
    // A restarted attempt rewinds the simulation clock; decoration time never runs back.
    expect(clock.advance(0)).toBeCloseTo(0.5 + 3 * STILL_FRAME_SECONDS);
  });
});

describe("isBlinking", () => {
  it("shuts the eyes briefly once per period", () => {
    const samples = 1000;
    let shut = 0;
    for (let i = 0; i < samples; i++) if (isBlinking((i / samples) * BLINK_PERIOD_SECONDS, 3)) shut++;
    expect(shut).toBeGreaterThan(0);
    expect(shut / samples).toBeLessThan(0.05);
  });
});
