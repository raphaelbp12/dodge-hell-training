import { expect, test } from "vitest";
import { resolveBearings, type PatternContext } from "./patterns";
import type { RingPattern } from "../config/encounter";
import { validateAttack } from "../config/data";
import { CATALOG_IDS, VALID_ATTACK } from "../config/validate/test-support";

// Plan V56 phase 161, step 161.1 (DC-V56-7): a ring aimed at the player.

const degrees = (value: number): number => (value * Math.PI) / 180;
const context = (player: { x: number; y: number }): PatternContext => ({
  enemyPositionTiles: { x: 0, y: 0 },
  playerPositionTiles: player,
  ringPhaseRadians: 1.1,
  volleyIndexInBurst: 0,
  burstsFired: 0,
  secondsSinceEpoch: 0,
});

const STINGER: RingPattern = {
  kind: "ring",
  arms: 3,
  emitterRadiusTiles: 0,
  initialPhaseRadians: 0.4,
  clockwiseDegreesPerSecond: 0,
  aim: "player",
  armPattern: { kind: "spread", shots: 2, arcDegrees: 11 },
};

const bearingsDegrees = (pattern: RingPattern, player: { x: number; y: number }) =>
  resolveBearings(pattern, context(player)).map((b) => (b.bearingRadians * 180) / Math.PI);

test("a 3-arm player-aimed ring with a 2-shot 11-degree arm resolves 6 bearings in pairs 120 degrees apart", () => {
  const bearings = bearingsDegrees(STINGER, { x: 4, y: 0 });
  expect(bearings).toHaveLength(6);
  [0, 120, 240].forEach((centre, arm) => {
    expect(bearings[arm * 2]).toBeCloseTo(centre - 5.5, 9);
    expect(bearings[arm * 2 + 1]).toBeCloseTo(centre + 5.5, 9);
  });
});

test("the bearings follow the player's position", () => {
  const bearings = bearingsDegrees(STINGER, { x: 0, y: 3 });
  expect(bearings[0]).toBeCloseTo(90 - 5.5, 9);
  expect(bearings[2]).toBeCloseTo(90 + 120 - 5.5, 9);
});

test("a player on the enemy falls back to the ring phase, as a player-aimed spread does", () => {
  const bearings = resolveBearings({ ...STINGER, armPattern: undefined }, context({ x: 0, y: 0 })).map(
    (b) => b.bearingRadians,
  );
  expect(bearings[0]).toBeCloseTo(1.1, 12);
  expect(bearings[1]).toBeCloseTo(1.1 + degrees(120), 12);
});

const RING = {
  kind: "ring",
  arms: 3,
  emitterRadiusTiles: 0,
  initialPhaseDegrees: 0,
  clockwiseDegreesPerSecond: 0,
  armPattern: { kind: "spread", shots: 2, arcDegrees: 11 },
};
const validate = (pattern: object) =>
  validateAttack({ ...VALID_ATTACK, pattern }, "a", CATALOG_IDS, new Set());

test("the validator accepts aim player on a ring and rejects offsetDegrees with it", () => {
  expect(validate({ ...RING, aim: "player" }).pattern).toMatchObject({ kind: "ring", aim: "player" });
  expect(() => validate({ ...RING, aim: "player", offsetDegrees: 0 })).toThrow(RangeError);
  expect(() => validate({ ...RING, aim: "fixed" })).toThrow(RangeError);
});
