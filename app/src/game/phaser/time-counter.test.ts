import { pixelsPerTile, presentation } from "./presentation";
import { describe, expect, test } from "vitest";
import {
  formatTimeCounter,
  nextTimeCounterLabel,
  timeCounterOffsetY,
} from "./time-counter";

describe("formatTimeCounter (plan V48 D-48-3, D-48-4, D-48-5)", () => {
  test.each([
    [0, "0.0s"],
    [5.94, "5.9s"],
    [18, "18.0s"],
    [59.99, "59.9s"],
    [60, "1m 0.0s"],
    [70.3, "1m 10.3s"],
    [4503.2, "75m 3.2s"],
    [59.9999999, "59.9s"],
    [59.99999999995, "59.9s"],
    [5.9, "5.9s"],
    [0.3, "0.3s"],
    [-1, "0.0s"],
    [Number.NaN, "0.0s"],
    [Number.POSITIVE_INFINITY, "0.0s"],
    [Number.NEGATIVE_INFINITY, "0.0s"],
  ])("formats %d seconds as %s", (seconds, label) => {
    expect(formatTimeCounter(seconds)).toBe(label);
  });
});

describe("timeCounterOffsetY (plan V48 D-48-6)", () => {
  const input = {
    topTiles: -0.5,
    pixelsPerTile,
    gapCssPixels: presentation.timeCounter.gapCssPixels,
  };

  test("sits above the body's top by the gap", () => {
    expect(timeCounterOffsetY({ ...input, zoom: 1 })).toBe(-0.5 * pixelsPerTile - presentation.timeCounter.gapCssPixels);
  });

  test("the gap scales with zoom as the health bar's does", () => {
    expect(timeCounterOffsetY({ ...input, zoom: 2 })).toBe(-0.5 * pixelsPerTile - presentation.timeCounter.gapCssPixels / 2);
  });
});

describe("nextTimeCounterLabel", () => {
  test("returns a label only when the string changes", () => {
    expect(nextTimeCounterLabel(null, 0)).toBe("0.0s");
    expect(nextTimeCounterLabel("0.0s", 0.04)).toBeNull();
    expect(nextTimeCounterLabel("0.0s", 0.1)).toBe("0.1s");
  });
});
