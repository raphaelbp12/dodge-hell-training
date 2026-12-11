import { describe, expect, it } from "vitest";
import {
  frozenList,
  nonnegativeNumber,
  oneOf,
  optionalField,
  rejectAuthoredFields,
  ringRadiusFraction,
} from "./primitives";

describe("primitives helpers", () => {
  it("optionalField omits an absent key and reads a present one", () => {
    expect(optionalField({}, "a", "p", nonnegativeNumber)).toEqual({});
    expect("a" in optionalField({ a: undefined }, "a", "p", nonnegativeNumber)).toBe(false);
    expect(optionalField({ a: 2 }, "a", "p", nonnegativeNumber)).toEqual({ a: 2 });
    expect(() => optionalField({ a: -1 }, "a", "p", nonnegativeNumber)).toThrow(
      "Authored data p.a must be nonnegative",
    );
  });

  it("rejectAuthoredFields rejects a present field only", () => {
    expect(() => rejectAuthoredFields({ x: 1 }, "p", ["y"], "no")).not.toThrow();
    expect(() => rejectAuthoredFields({ y: 1 }, "p", ["y"], "no")).toThrow(
      "Authored data p.y no",
    );
  });

  it("frozenList checks shape, emptiness and indexes item paths", () => {
    expect(() => frozenList(1, "p", "arr", "empty", Number)).toThrow("Authored data p arr");
    expect(() => frozenList([], "p", "arr", "empty", Number)).toThrow("Authored data p empty");
    expect(() => frozenList([1, -1], "p", "arr", "empty", nonnegativeNumber)).toThrow(
      "Authored data p[1] must be nonnegative",
    );
    const list = frozenList([1, 2], "p", "arr", "empty", nonnegativeNumber);
    expect(list).toEqual([1, 2]);
    expect(Object.isFrozen(list)).toBe(true);
  });

  it("ringRadiusFraction accepts (0, 1) only", () => {
    expect(ringRadiusFraction(0.5, "p")).toBe(0.5);
    expect(() => ringRadiusFraction(1, "p")).toThrow(
      "Authored data p must be inside the arena, below 1",
    );
    expect(() => ringRadiusFraction(0, "p")).toThrow("must be positive");
  });

  it("oneOf returns an allowed value and rejects others", () => {
    expect(oneOf("a", "p", ["a", "b"], "bad")).toBe("a");
    expect(() => oneOf("c", "p", ["a", "b"], "bad")).toThrow("Authored data p bad");
  });
});
