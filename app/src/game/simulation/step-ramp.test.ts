import { expect, test } from "vitest";
import { steppedShortenSeconds } from "./step-ramp";

const RAMP = { startSeconds: 2, everySeconds: 3, shortenSeconds: 0.5, maxShortenSeconds: 2 };

test("nothing is shortened before the first step event", () => {
  expect(steppedShortenSeconds(RAMP, 0)).toBe(0);
  expect(steppedShortenSeconds(RAMP, 1.99)).toBe(0);
});

test("each step event adds one quantum, the first exactly at the start", () => {
  expect(steppedShortenSeconds(RAMP, 2)).toBe(0.5);
  expect(steppedShortenSeconds(RAMP, 4.99)).toBe(0.5);
  expect(steppedShortenSeconds(RAMP, 5)).toBe(1);
  expect(steppedShortenSeconds(RAMP, 8)).toBe(1.5);
});

test("a step landing on a float-accumulated time still counts as reached", () => {
  expect(steppedShortenSeconds(RAMP, 5 - 1e-10)).toBe(1);
});

test("the shortening never passes the maximum", () => {
  expect(steppedShortenSeconds(RAMP, 11)).toBe(2);
  expect(steppedShortenSeconds(RAMP, 1e6)).toBe(2);
});
