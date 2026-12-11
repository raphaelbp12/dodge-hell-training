import { describe, expect, test } from "vitest";
import { createGuards } from "./guards";

const guards = createGuards("Thing");

describe("createGuards", () => {
  test("accepts valid values and returns them", () => {
    const object = { a: 1 };
    const list = [1];
    expect(guards.record(object, "x")).toBe(object);
    expect(guards.array(list, "x")).toBe(list);
    expect(guards.nonEmptyString("a", "x")).toBe("a");
    expect(guards.string("", "x")).toBe("");
    expect(guards.finite(-1, "x")).toBe(-1);
    expect(guards.positiveFinite(0.5, "x")).toBe(0.5);
    expect(guards.nonNegativeFinite(0, "x")).toBe(0);
    expect(guards.nonNegativeInteger(0, "x")).toBe(0);
    expect(guards.positiveInteger(2, "x")).toBe(2);
  });

  test("rejects with the subject, path and reason", () => {
    const cases: readonly [() => unknown, string][] = [
      [() => guards.reject("a.b", "is wrong"), "Thing a.b is wrong"],
      [() => guards.record([], "p"), "Thing p must be an object"],
      [() => guards.record(null, "p"), "Thing p must be an object"],
      [() => guards.array({}, "p"), "Thing p must be an array"],
      [() => guards.nonEmptyString("  ", "p"), "Thing p must be a nonempty string"],
      [() => guards.string(1, "p"), "Thing p must be a string"],
      [() => guards.finite(Infinity, "p"), "Thing p must be a finite number"],
      [() => guards.positiveFinite(0, "p"), "Thing p must be a positive finite number"],
      [() => guards.nonNegativeFinite(-1, "p"), "Thing p must be a nonnegative finite number"],
      [() => guards.nonNegativeInteger(1.5, "p"), "Thing p must be an integer"],
      [() => guards.positiveInteger(1.5, "p"), "Thing p must be an integer"],
    ];
    for (const [call, message] of cases) {
      expect(call).toThrow(RangeError);
      expect(call).toThrow(message);
    }
  });
});
