import { describe, expect, test } from "vitest";
import { validateMovement } from "../data";

// -------------------------------------------------------------------- movement

describe("validateMovement and validateProgression results", () => {
  test("an orbit faster than the Paladin is accepted: data decides orbit speed", () => {
    expect(() =>
      validateMovement(
        {
          kind: "orbit",
          radiusTiles: 16,
          degreesPerSecond: 400,
          direction: "cw",
          approachSpeedTilesPerSecond: 1,
        },
        "m",
      ),
    ).not.toThrow();
  });
});
