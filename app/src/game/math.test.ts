import { describe, expect, it } from "vitest";
import { clampUnit, wrapDegrees } from "./math";

describe("clampUnit", () => {
  it("keeps a value inside [0, 1] and clamps the rest", () => {
    expect(clampUnit(0.25)).toBe(0.25);
    expect(clampUnit(-0.5)).toBe(0);
    expect(clampUnit(1.5)).toBe(1);
  });
});

describe("wrapDegrees", () => {
  it("wraps into [0, 360), for negative input too", () => {
    expect(wrapDegrees(45)).toBe(45);
    expect(wrapDegrees(360)).toBe(0);
    expect(wrapDegrees(725)).toBe(5);
    expect(wrapDegrees(-90)).toBe(270);
  });
});
