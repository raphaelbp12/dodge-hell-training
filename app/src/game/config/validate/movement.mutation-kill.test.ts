import { describe, expect, test } from "vitest";
import { PALADIN_DERIVED_STATS } from "../stats";
import { validateMovement } from "../data";
import { expectRejectedAt } from "./test-support";

// -------------------------------------------------------------------- movement

describe("validateMovement and validateProgression results", () => {
  test("an orbit whose tangential speed equals the Paladin's is rejected", () => {
    const speed = PALADIN_DERIVED_STATS.speedTilesPerSecond;
    // Search a radius and turn rate whose product is exactly the Paladin's speed.
    let found: { radius: number; degrees: number } | undefined;
    for (let degrees = 1; degrees <= 400 && !found; degrees++) {
      const rate = (degrees * Math.PI) / 180;
      for (let k = -64; k <= 64 && !found; k++) {
        const radius = (speed / rate) * (1 + k * Number.EPSILON);
        if (radius * rate === speed) found = { radius, degrees };
      }
    }
    expect(found).toBeDefined();
    const orbit = (radiusTiles: number) => () =>
      validateMovement(
        {
          kind: "orbit",
          radiusTiles,
          degreesPerSecond: found!.degrees,
          direction: "cw",
          approachSpeedTilesPerSecond: 1,
        },
        "m",
      );
    expectRejectedAt(orbit(found!.radius), "m");
    expect(orbit(found!.radius * 0.99)).not.toThrow();
  });
});
