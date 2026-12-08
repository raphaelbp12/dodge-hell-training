import { expect, test } from "vitest";
import { validateMovement } from "../data";
import { rejection } from "./test-support";

test.each([
  [{ kind: "move-to-point", target: "player", speedTilesPerSecond: 1 }, "m.target", 'must be "arena-center"'],
  [{ kind: "orbit", radiusTiles: 8, degreesPerSecond: 20, direction: "up", approachSpeedTilesPerSecond: 3 }, "m.direction", 'must be "cw" or "ccw"'],
  [{ kind: "orbit", radiusTiles: 8, degreesPerSecond: 200, direction: "cw", approachSpeedTilesPerSecond: 3 }, "m", "orbit tangential speed must stay below the Paladin's"],
  [{ kind: "teleport" }, "m.kind", 'must be "chase", "stationary", "move-to-point", "orbit" or "wander"'],
] as const)("validateMovement rejects %o at %s", (movement, path, reason) => {
  expect(() => validateMovement(movement, "m")).toThrow(rejection(path, reason));
});

test("validateMovement keeps each kind's authored values", () => {
  expect(validateMovement({ kind: "stationary" }, "m")).toEqual({ kind: "stationary" });
  expect(
    validateMovement({ kind: "orbit", radiusTiles: 8, degreesPerSecond: 20, direction: "ccw", approachSpeedTilesPerSecond: 3 }, "m"),
  ).toEqual({ kind: "orbit", radiusTiles: 8, degreesPerSecond: 20, direction: "ccw", approachSpeedTilesPerSecond: 3 });
  expect(validateMovement({ kind: "wander", speedTilesPerSecond: 2, retargetSeconds: 1.5, radiusTiles: 4 }, "m")).toEqual({
    kind: "wander",
    speedTilesPerSecond: 2,
    retargetSeconds: 1.5,
    radiusTiles: 4,
  });
});
