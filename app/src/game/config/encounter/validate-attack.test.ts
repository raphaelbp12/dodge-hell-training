import { describe, expect, it } from "vitest";
import { assertPositiveSafeInteger } from "./validate-attack";

describe("assertPositiveSafeInteger", () => {
  it("accepts a positive safe integer", () => {
    expect(() => assertPositiveSafeInteger(3, "n")).not.toThrow();
  });

  it("rejects zero before checking the integer rule", () => {
    expect(() => assertPositiveSafeInteger(0, "n")).toThrow("n must be positive");
  });

  it("rejects a fraction with the safe-integer message", () => {
    expect(() => assertPositiveSafeInteger(1.5, "n")).toThrow("n must be a safe integer");
  });
});
