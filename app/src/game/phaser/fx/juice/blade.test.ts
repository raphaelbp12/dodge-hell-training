import { expect, test } from "vitest";
import { shimmerFraction } from "./blade";

test("the shimmer travels outward and wraps, with the streaks evenly spread", () => {
  expect(shimmerFraction(0, 0)).toBe(0);
  expect(shimmerFraction(0.1, 0)).toBeGreaterThan(shimmerFraction(0, 0));
  expect(shimmerFraction(0, 1)).toBeCloseTo(1 / 3);
  for (const t of [0, 0.3, 5.9]) expect(shimmerFraction(t, 2)).toBeLessThan(1);
});
