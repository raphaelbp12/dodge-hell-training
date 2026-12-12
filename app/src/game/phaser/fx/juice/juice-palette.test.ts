import { describe, expect, it } from "vitest";
import { reservedColourReason } from "../reserved-colours";
import { allJuiceColours, BLADE_MAX_ALPHA, juicePalette } from "./juice-palette";

const FLOOR = 0x1e1a26;

function blend(colour: number, alpha: number, background = FLOOR): number {
  const channel = (shift: number) =>
    Math.round(
      ((colour >> shift) & 0xff) * alpha + ((background >> shift) & 0xff) * (1 - alpha),
    );
  return (channel(16) << 16) | (channel(8) << 8) | channel(0);
}

describe("juice palette", () => {
  it("has colours", () => {
    expect(allJuiceColours().length).toBeGreaterThan(20);
  });

  it("keeps the blade off reserved colours over the floor and honey", () => {
    for (const background of [FLOOR, 0x4a2f0c, 0xffcf7a])
      for (const colour of Object.values(juicePalette.blade))
        for (let alpha = 0.05; alpha <= BLADE_MAX_ALPHA + 1e-9; alpha += 0.05)
          expect(
            reservedColourReason(blend(colour, alpha, background)),
            `${colour.toString(16)} over ${background.toString(16)} at ${alpha.toFixed(2)}`,
          ).toBeNull();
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
