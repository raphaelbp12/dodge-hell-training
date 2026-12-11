import { describe, expect, it } from "vitest";
import { formatSeconds, formatTiles } from "./formatUnits";

describe("formatUnits", () => {
  it("labels seconds and tiles to three decimals", () => {
    expect(formatSeconds(1.25)).toBe("1.250 s");
    expect(formatTiles(2.5)).toBe("2.500 tiles");
  });
});
