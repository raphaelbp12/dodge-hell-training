import { expect, test } from "vitest";
import { validateMovement } from "../data";
import { rejection } from "./test-support";

test.each([
  [{ kind: "move-to-point", target: "player", speedTilesPerSecond: 1 }, "m.target", 'must be "arena-center" or a point with x and y'],
  [{ kind: "move-to-point", speedTilesPerSecond: 1 }, "m.target", 'must be "arena-center" or a point with x and y'],
  [{ kind: "move-to-point", target: 3, speedTilesPerSecond: 1 }, "m.target", 'must be "arena-center" or a point with x and y'],
  [{ kind: "move-to-point", target: { x: 1 }, speedTilesPerSecond: 1 }, "m.target.y", "must be a finite number"],
  [{ kind: "move-to-point", target: { x: Number.NaN, y: 0 }, speedTilesPerSecond: 1 }, "m.target.x", "must be a finite number"],
  [{ kind: "move-to-point", target: { x: 0, y: Number.POSITIVE_INFINITY }, speedTilesPerSecond: 1 }, "m.target.y", "must be a finite number"],
  [{ kind: "orbit", radiusTiles: 8, degreesPerSecond: 20, direction: "up", approachSpeedTilesPerSecond: 3 }, "m.direction", 'must be "cw" or "ccw"'],
  [{ kind: "teleport" }, "m.kind", 'must be "chase", "stationary", "move-to-point", "orbit", "wander", "square-orbit", "square-loop", "chase-return-cycle", "drift-rest-orbit-cycle" or "waypoint-loop"'],
  [{ kind: "waypoint-loop", speedTilesPerSecond: 1 }, "m.offsetsTiles", "must be a nonempty array of points"],
  [{ kind: "waypoint-loop", speedTilesPerSecond: 1, offsetsTiles: [] }, "m.offsetsTiles", "must be a nonempty array of points"],
  [{ kind: "waypoint-loop", speedTilesPerSecond: 1, offsetsTiles: [{ x: 0, y: 0 }] }, "m.offsetsTiles", "must leave the spawn position"],
] as const)("validateMovement rejects %o at %s", (movement, path, reason) => {
  expect(() => validateMovement(movement, "m")).toThrow(rejection(path, reason));
});

test("validateMovement keeps a move-to-point target, the arena centre or a point", () => {
  const toCentre = { kind: "move-to-point", target: "arena-center", speedTilesPerSecond: 2 };
  expect(validateMovement(toCentre, "m")).toEqual(toCentre);
  const toPoint = { kind: "move-to-point", target: { x: -4.7631, y: -2.75 }, speedTilesPerSecond: 4 };
  expect(validateMovement(toPoint, "m")).toEqual(toPoint);
  expect(() => validateMovement({ ...toPoint, speedTilesPerSecond: 0 }, "m")).toThrow("m.speedTilesPerSecond");
});

test("validateMovement accepts an orbit above the Paladin's speed and keeps its authored values", () => {
  const orbit = { kind: "orbit", radiusTiles: 16, degreesPerSecond: 34.6154, direction: "cw", approachSpeedTilesPerSecond: 3 };
  expect(validateMovement(orbit, "m")).toEqual(orbit);
  expect(() => validateMovement({ ...orbit, radiusTiles: 200, degreesPerSecond: 200 }, "m")).not.toThrow();
});

test.each([
  ["radiusTiles", 0],
  ["radiusTiles", Number.NaN],
  ["degreesPerSecond", 0],
  ["degreesPerSecond", Number.POSITIVE_INFINITY],
  ["direction", "up"],
  ["direction", undefined],
  ["approachSpeedTilesPerSecond", 0],
  ["approachSpeedTilesPerSecond", Number.NaN],
])("validateMovement still rejects an orbit with %s = %s", (field, value) => {
  const orbit = { kind: "orbit", radiusTiles: 16, degreesPerSecond: 34.6154, direction: "cw", approachSpeedTilesPerSecond: 3 };
  expect(() => validateMovement({ ...orbit, [field]: value }, "m")).toThrow(`m.${field}`);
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

const orbitBase = { kind: "orbit", radiusTiles: 16, degreesPerSecond: 34.6154, direction: "cw", approachSpeedTilesPerSecond: 3 };

test("validateMovement accepts a drift-rest-orbit cycle and keeps its authored values", () => {
  const cycle = {
    kind: "drift-rest-orbit-cycle",
    driftSpeedTilesPerSecond: 1.5,
    driftSeconds: 3,
    restSeconds: 2,
    orbitSeconds: 4,
    orbitDegreesPerSecond: 27,
    direction: "ccw",
    orbitRadiusTiles: 4.5,
  };
  expect(validateMovement(cycle, "m")).toEqual(cycle);
  expect(validateMovement({ ...cycle, restSeconds: 0 }, "m")).toEqual({ ...cycle, restSeconds: 0 });
  expect(validateMovement({ ...cycle, holdSeconds: 3 }, "m")).toEqual({ ...cycle, holdSeconds: 3 });
});

test("validateMovement accepts a waypoint loop and needs a speed and whole points", () => {
  // Either coordinate alone is enough to leave the spawn position.
  for (const offset of [{ x: 0, y: -7 }, { x: 4, y: 0 }]) {
    const loop = { kind: "waypoint-loop", speedTilesPerSecond: 7.5, offsetsTiles: [offset] };
    expect(validateMovement(loop, "m")).toEqual(loop);
  }
  // A path may pass through the spawn position again, but not stay on it.
  const through = { kind: "waypoint-loop", speedTilesPerSecond: 7.5, offsetsTiles: [{ x: 4, y: 0 }, { x: 0, y: 0 }, { x: -4, y: 0 }] };
  expect(validateMovement(through, "m")).toEqual(through);
  expect(() => validateMovement({ ...through, offsetsTiles: [{ x: 0, y: 0 }] }, "m")).toThrow("m.offsetsTiles");
  const loop = { kind: "waypoint-loop", speedTilesPerSecond: 7.5, offsetsTiles: [{ x: 4, y: 4 }] };
  expect(() => validateMovement({ ...loop, speedTilesPerSecond: 0 }, "m")).toThrow("m.speedTilesPerSecond");
  expect(() => validateMovement({ ...loop, offsetsTiles: [{ x: 4 }] }, "m")).toThrow("m.offsetsTiles[0]");
});

test.each([
  ["driftSpeedTilesPerSecond", 0],
  ["driftSeconds", 0],
  ["restSeconds", -1],
  ["holdSeconds", -1],
  ["orbitSeconds", 0],
  ["orbitDegreesPerSecond", 0],
  ["orbitRadiusTiles", 0],
  ["direction", "sideways"],
])("validateMovement rejects a drift-rest-orbit cycle with %s = %s", (field, value) => {
  const cycle = {
    kind: "drift-rest-orbit-cycle",
    driftSpeedTilesPerSecond: 1.5,
    driftSeconds: 3,
    restSeconds: 2,
    orbitSeconds: 4,
    orbitDegreesPerSecond: 27,
    direction: "ccw",
    orbitRadiusTiles: 4.5,
    [field]: value,
  };
  expect(() => validateMovement(cycle, "m")).toThrow(`m.${field}`);
});

test("validateMovement keeps an orbit's start delay and initial phase", () => {
  const authored = { ...orbitBase, startAfterSeconds: 1.5, initialPhaseDegrees: 270 };
  expect(validateMovement(authored, "m")).toEqual(authored);
  expect(validateMovement({ ...orbitBase, startAfterSeconds: 0, initialPhaseDegrees: -90 }, "m")).toMatchObject({
    startAfterSeconds: 0,
    initialPhaseDegrees: -90,
  });
  expect(validateMovement(orbitBase, "m")).toEqual(orbitBase);
});

test("validateMovement keeps chasesCirclingPoint on an orbit", () => {
  expect(validateMovement({ ...orbitBase, initialPhaseDegrees: 0, chasesCirclingPoint: true }, "m")).toMatchObject({ chasesCirclingPoint: true });
});

test.each([
  [{ ...orbitBase, startAfterSeconds: -1 }, "m.startAfterSeconds"],
  [{ ...orbitBase, initialPhaseDegrees: Number.NaN }, "m.initialPhaseDegrees"],
  [{ ...orbitBase, initialPhaseDegrees: Number.POSITIVE_INFINITY }, "m.initialPhaseDegrees"],
  [{ kind: "chase", speedTilesPerSecond: 1, initialPhaseDegrees: 5 }, "m.initialPhaseDegrees"],
  [{ kind: "chase", speedTilesPerSecond: 1, startAfterSeconds: 5 }, "m.startAfterSeconds"],
  [{ kind: "stationary", initialPhaseDegrees: 5 }, "m.initialPhaseDegrees"],
  [{ kind: "chase", speedTilesPerSecond: 1, chasesCirclingPoint: true }, "m.chasesCirclingPoint"],
  [{ ...orbitBase, chasesCirclingPoint: "yes" }, "m.chasesCirclingPoint"],
])("validateMovement rejects %o at %s", (movement, path) => {
  expect(() => validateMovement(movement, "m")).toThrow(path);
});
