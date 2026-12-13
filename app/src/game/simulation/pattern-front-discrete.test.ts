import { expect, test } from "vitest";
import { resolveBearings, scatterDrawCount, type PatternContext } from "./patterns";
import type { RingPattern, ScatterPattern, SpreadPattern } from "../config/encounter";
import { validateAttack } from "../config/data";
import { CATALOG_IDS, VALID_ATTACK } from "../config/validate/test-support";

// Plan V45 phase 135, step 135.2: front-oriented rings and discrete scatter offsets.

const degrees = (value: number): number => (value * Math.PI) / 180;
const context = (extra: Partial<PatternContext> = {}): PatternContext => ({
  enemyPositionTiles: { x: 0, y: 0 },
  playerPositionTiles: { x: 5, y: 5 },
  ringPhaseRadians: 1.1,
  volleyIndexInBurst: 0,
  burstsFired: 0,
  secondsSinceEpoch: 0,
  ...extra,
});

const BLUE: RingPattern = {
  kind: "ring",
  arms: 3,
  emitterRadiusTiles: 0,
  initialPhaseRadians: 0.4,
  clockwiseDegreesPerSecond: 0,
  aim: "front",
  offsetDegrees: 90,
};

const bearingsOf = (pattern: RingPattern | ScatterPattern | SpreadPattern, extra: Partial<PatternContext>) =>
  resolveBearings(pattern, context(extra)).map((bearing) => bearing.bearingRadians);

test("a three-arm front ring sits at heading + 90 degrees, and follows a 90-degree turn", () => {
  for (const heading of [0, 90]) {
    const bearings = bearingsOf(BLUE, { enemyHeadingRadians: degrees(heading) });
    bearings.forEach((bearing, arm) =>
      expect(bearing).toBeCloseTo(degrees(heading + 90 + arm * 120), 12),
    );
  }
});

test("a front ring ignores the ring phase and applies per-burst advance on top of the heading", () => {
  const bearings = bearingsOf({ ...BLUE, perBurstAdvanceDegrees: 10 }, { enemyHeadingRadians: 0, burstsFired: 2 });
  expect(bearings[0]).toBeCloseTo(degrees(90 + 20), 12);
});

test("a ring without aim keeps its absolute phase whatever the heading", () => {
  const { aim: _aim, offsetDegrees: _offset, ...absolute } = BLUE;
  expect(bearingsOf(absolute, { enemyHeadingRadians: 2 })[0]).toBeCloseTo(1.1, 12);
});

const GREEN: ScatterPattern = {
  kind: "scatter",
  shots: 1,
  offsetChoicesDegrees: [0, -1, -2, -3],
  aim: "owner",
  emitterRadiusTiles: 0,
};
const ownerAt = { ownerPositionTiles: { x: 0, y: 10 } };

test("each discrete offset is picked by its equal-probability draw slice", () => {
  [0.0, 0.26, 0.51, 0.99].forEach((draw, index) =>
    expect(bearingsOf(GREEN, { ...ownerAt, drawnUnitRandoms: [draw] })[0]).toBeCloseTo(
      Math.PI / 2 + degrees([0, -1, -2, -3][index]),
      12,
    ),
  );
});

test("a discrete scatter consumes exactly one draw per shot and reads them in order", () => {
  const three: ScatterPattern = { ...GREEN, shots: 3 };
  expect(scatterDrawCount(three)).toBe(3);
  const bearings = bearingsOf(three, { ...ownerAt, drawnUnitRandoms: [0.9, 0.1, 0.6] });
  [-3, 0, -2].forEach((offset, shot) =>
    expect(bearings[shot]).toBeCloseTo(Math.PI / 2 + degrees(offset), 12),
  );
});

test("the gun's two front lasers leave at heading -90 and heading", () => {
  const gun: SpreadPattern = { kind: "spread", shots: 2, arcDegrees: 90, aim: "front", offsetDegrees: -45, emitterRadiusTiles: 0 };
  for (const heading of [0, 90, 180]) {
    const bearings = bearingsOf(gun, { enemyHeadingRadians: degrees(heading) });
    expect(bearings[0]).toBeCloseTo(degrees(heading - 90), 12);
    expect(bearings[1]).toBeCloseTo(degrees(heading), 12);
  }
});

const authored = (pattern: object) =>
  validateAttack({ ...VALID_ATTACK, pattern }, "attacks[0]", CATALOG_IDS, new Set());
const scatter = { kind: "scatter", shots: 2, aim: "owner", emitterRadiusTiles: 0 };
const ring = { kind: "ring", arms: 3, emitterRadiusTiles: 0, initialPhaseDegrees: 0, clockwiseDegreesPerSecond: 0 };

test("authored data accepts a front ring and a discrete scatter", () => {
  expect(authored({ ...ring, aim: "front", offsetDegrees: 90 }).pattern).toMatchObject({ aim: "front", offsetDegrees: 90 });
  expect(authored({ ...scatter, offsetChoicesDegrees: [0, -1] }).pattern).toMatchObject({
    offsetChoicesDegrees: [0, -1],
  });
});

test("authored data accepts a player-aimed ring (DC-V56-7)", () => {
  expect(authored({ ...ring, aim: "player" }).pattern).toMatchObject({ aim: "player" });
});

test("authored data rejects malformed front rings", () => {
  expect(() => authored({ ...ring, aim: "front" })).toThrow(/offsetDegrees/);
  expect(() => authored({ ...ring, aim: "front", offsetDegrees: Infinity })).toThrow(/offsetDegrees/);
  expect(() => authored({ ...ring, aim: "owner" })).toThrow(/aim/);
  expect(() => authored({ ...ring, aim: "player", offsetDegrees: 0 })).toThrow(/offsetDegrees/);
  expect(() => authored({ ...ring, offsetDegrees: 90 })).toThrow(/offsetDegrees/);
});

test("authored data rejects empty, non-finite or doubled scatter offset choices", () => {
  expect(() => authored({ ...scatter, offsetChoicesDegrees: [] })).toThrow(/offsetChoicesDegrees/);
  expect(() => authored({ ...scatter, offsetChoicesDegrees: [0, "x"] })).toThrow(/offsetChoicesDegrees/);
  expect(() => authored({ ...scatter, offsetChoicesDegrees: [0, NaN] })).toThrow(/offsetChoicesDegrees/);
  expect(() => authored({ ...scatter, coneDegrees: 30, offsetChoicesDegrees: [0] })).toThrow(/offsetChoicesDegrees/);
  expect(() => authored(scatter)).toThrow(/coneDegrees/);
});

test("authored data keeps owner aim and one-of flat", () => {
  expect(authored({ ...scatter, coneDegrees: 30 }).pattern).toMatchObject({ aim: "owner" });
  expect(() =>
    authored({ kind: "one-of", patterns: [{ kind: "one-of", patterns: [] }, ring] }),
  ).toThrow(/one-of/);
});
