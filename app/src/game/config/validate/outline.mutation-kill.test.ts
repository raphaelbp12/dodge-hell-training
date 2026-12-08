import { describe, expect, test } from "vitest";
import { validateOutline } from "../data";
import { expectRejectedAt } from "./test-support";

describe("validateOutline vertex count", () => {
  const ring = (count: number) => {
    const base = [
      [0, 0],
      [0.5, 0],
      [1, 0],
      [1, 0.5],
      [1, 1],
      [0.5, 1],
      [0, 1],
      [0, 0.5],
      [0.25, 0.25],
    ];
    return base.slice(0, count).map(([x, y]) => ({ x, y }));
  };

  const triangle = [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 0, y: 1 },
  ];

  test("accepts exactly 3 and exactly 8 vertices", () => {
    expect(validateOutline(triangle, "t")).toHaveLength(3);
    expect(validateOutline(ring(8), "e")).toHaveLength(8);
  });

  test("rejects 2 and 9 vertices", () => {
    expectRejectedAt(
      () =>
        validateOutline(
          [
            { x: 0, y: 0 },
            { x: 1, y: 1 },
          ],
          "two",
        ),
      "shapes.two",
    );
    expectRejectedAt(() => validateOutline(ring(9), "nine"), "shapes.nine");
  });
});
