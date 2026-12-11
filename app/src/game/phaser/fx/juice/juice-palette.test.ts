import { describe, expect, it } from "vitest";
import { reservedColourReason } from "../reserved-colours";
import { allJuiceColours } from "./juice-palette";

const FLOOR = 0x1e1a26;

function blend(colour: number, alpha: number): number {
  const channel = (shift: number) =>
    Math.round(
      ((colour >> shift) & 0xff) * alpha + ((FLOOR >> shift) & 0xff) * (1 - alpha),
    );
  return (channel(16) << 16) | (channel(8) << 8) | channel(0);
}

describe("juice palette", () => {
  it("has colours", () => {
    expect(allJuiceColours().length).toBeGreaterThan(20);
  });

  it("never draws a reserved colour, at any alpha over the floor", () => {
    for (const colour of allJuiceColours())
      for (let alpha = 0.05; alpha <= 1.001; alpha += 0.05)
        expect(
          reservedColourReason(blend(colour, alpha)),
          `${colour.toString(16)} at alpha ${alpha.toFixed(2)}`,
        ).toBeNull();
  });
});
