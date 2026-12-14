import { expect, test } from "vitest";
import { replayNickname } from "./replayNames";

test("the same seed always gives the same name", () => {
  expect(replayNickname(18234)).toBe(replayNickname(18234));
});

test("small seeds give several different names", () => {
  const names = new Set([1, 2, 3, 4, 5, 6, 7, 8].map(replayNickname));
  expect(names.size).toBeGreaterThan(4);
});

test.each([0, 7, -5, 3.7, 4294967295, -1.5, Number.MAX_SAFE_INTEGER])(
  "seed %s gives two capitalised words",
  (seed) => {
    expect(replayNickname(seed)).toMatch(/^[A-Z][a-z]+ [A-Z][a-z]+$/);
  },
);
