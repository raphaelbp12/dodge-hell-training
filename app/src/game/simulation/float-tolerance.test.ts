import { expect, test } from "vitest";
import { roundingToleranceSeconds } from "./float-tolerance";

test("the tolerance is 16 ulp of the magnitude", () => {
  expect(roundingToleranceSeconds(1)).toBe(Number.EPSILON * 16);
  expect(roundingToleranceSeconds(8)).toBe(8 * Number.EPSILON * 16);
  expect(roundingToleranceSeconds(0)).toBe(0);
});
