import { expect, test } from "vitest";
import { bossHealthPercent, formatMultiplier, formatSeconds, formatZoom, healthPercent } from "./format";

test("formatSeconds keeps the caller's digit count", () => {
  expect(formatSeconds(1.234, 2)).toBe("1.23 s");
  expect(formatSeconds(1.25, 1)).toBe("1.3 s");
});

test("bossHealthPercent rounds up", () => {
  expect(bossHealthPercent(0.501)).toBe(51);
  expect(bossHealthPercent(0)).toBe(0);
});

test("healthPercent clamps to 0..100", () => {
  expect(healthPercent(50, 200)).toBe(25);
  expect(healthPercent(-5, 200)).toBe(0);
  expect(healthPercent(300, 200)).toBe(100);
});

test("formatZoom trims trailing zeros", () => {
  expect(formatZoom(1)).toBe("1");
  expect(formatZoom(1.5)).toBe("1.5");
  expect(formatZoom(0.125)).toBe("0.125");
});

test("formatMultiplier prints at most two decimals without trailing zeros", () => {
  expect([2, 5 / 3, 10 / 9, 1.5].map(formatMultiplier)).toEqual(["x2", "x1.67", "x1.11", "x1.5"]);
});
