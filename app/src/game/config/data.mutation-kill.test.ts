import { describe, expect, test } from "vitest";
import { validateMovement, validateProgression } from "./data";

// -------------------------------------------------------------------- movement

describe("validateMovement and validateProgression results", () => {
  test("return the exact authored shape", () => {
    expect(validateMovement({ kind: "chase", speedTilesPerSecond: 2 }, "m")).toEqual({
      kind: "chase",
      speedTilesPerSecond: 2,
    });
    expect(
      validateMovement(
        { kind: "move-to-point", target: "arena-center", speedTilesPerSecond: 3 },
        "m",
      ),
    ).toEqual({ kind: "move-to-point", target: "arena-center", speedTilesPerSecond: 3 });
    expect(validateProgression({ kind: "none" }, "p")).toEqual({ kind: "none" });
  });
});
