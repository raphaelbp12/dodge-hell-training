import { describe, expect, test } from "vitest";
import { validateArenaMap } from "../data";
import { type Json, expectRejectedAt } from "./test-support";

// --------------------------------------------------------------------- arenas

describe("validateArenaMap hazards", () => {
  const arena = (region: Json) => ({
    arenas: {
      a: {
        kind: "circle",
        centerTiles: { x: 0, y: 0 },
        radiusTiles: 10,
        hazards: [{ kind: "honey", region }],
      },
    },
  });

  const annulus = (innerRadiusTiles: number, outerRadiusTiles: number) =>
    arena({ shape: "annulus", innerRadiusTiles, outerRadiusTiles });

  test("accepts an inner radius of exactly 0 and an outer radius equal to the circle radius", () => {
    expect(() => validateArenaMap(annulus(0, 10))).not.toThrow();
  });

  test("rejects a negative inner radius at the inner radius", () => {
    expectRejectedAt(
      () => validateArenaMap(annulus(-1, 5)),
      "arena.arenas.a.hazards[0].region.innerRadiusTiles",
    );
  });

  test("rejects a band wider than a circular arena's own radius", () => {
    expectRejectedAt(
      () => validateArenaMap(annulus(1, 10.5)),
      "arena.arenas.a.hazards[0].region.outerRadiusTiles",
    );
  });
});
