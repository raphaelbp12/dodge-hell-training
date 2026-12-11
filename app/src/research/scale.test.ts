import { expect, test } from "vitest";
import { distanceTiles, overlayPromptOf, pointerFractions, tileWidthFractionOf } from "./scale";

const point = (xFraction: number, yFraction: number) => ({ xFraction, yFraction });

test("a horizontal drag of 0.2 of the width over a 2-tile body gives 0.1", () => {
  expect(tileWidthFractionOf(point(0.3, 0.5), point(0.5, 0.5), 2, 0.5625)).toBeCloseTo(0.1, 12);
});

test("a vertical drag is converted to width units by the aspect ratio", () => {
  // 0.4 of a height that is half the width is 0.2 of the width.
  expect(tileWidthFractionOf(point(0.5, 0.1), point(0.5, 0.5), 2, 0.5)).toBeCloseTo(0.1, 12);
});

test("distanceTiles of two points 0.1 apart horizontally with scale 0.1 is 1", () => {
  expect(distanceTiles(point(0.2, 0.4), point(0.3, 0.4), 0.1, 0.75)).toBeCloseTo(1, 12);
});

test("a zero-length drag, a non-positive body width and a non-positive scale are refused", () => {
  expect(() => tileWidthFractionOf(point(0.2, 0.2), point(0.2, 0.2), 2, 1)).toThrow(RangeError);
  expect(() => tileWidthFractionOf(point(0.2, 0.2), point(0.4, 0.2), 0, 1)).toThrow(RangeError);
  expect(() => distanceTiles(point(0.2, 0.2), point(0.4, 0.2), 0, 1)).toThrow(RangeError);
});

test("the overlay prompt names each armed gesture and is null when idle", () => {
  const pair = { throwSeconds: 1, detonationSeconds: 2 };
  expect(overlayPromptOf(null)).toBeNull();
  expect(overlayPromptOf({ kind: "scale" })).toBe("Drag across the monster's body.");
  expect(overlayPromptOf({ kind: "range-throw", trackId: "a", pairIndex: 0, pair })).toBe(
    "Click the monster's centre at this throw frame.",
  );
  expect(
    overlayPromptOf({ kind: "range-detonation", trackId: "a", pairIndex: 0, from: point(0.1, 0.1) }),
  ).toBe("Click the explosion's centre at this detonation frame.");
});

test("pointer fractions are relative to the rect and carry its aspect ratio", () => {
  const rect = { left: 100, top: 50, width: 400, height: 200 };
  expect(pointerFractions(rect, 300, 100)).toEqual({
    point: { xFraction: 0.5, yFraction: 0.25 },
    aspectRatio: 0.5,
  });
});
