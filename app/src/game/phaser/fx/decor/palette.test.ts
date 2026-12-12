import { expect, it } from "vitest";
import { hexToNumber, palette } from "../../../config/palette";
import { reservedColourReason } from "../reserved-colours";
import { decorAlphas, decorColours } from "./palette";

function blend(colour: number, alpha: number, under: number): number {
  const channel = (shift: number) =>
    Math.round(((colour >> shift) & 0xff) * alpha + ((under >> shift) & 0xff) * (1 - alpha));
  return (channel(16) << 16) | (channel(8) << 8) | channel(0);
}

it.each(Object.entries(decorColours))("%s is not a reserved colour", (_, colour) => {
  expect(reservedColourReason(colour)).toBeNull();
});

const grounds = {
  floor: hexToNumber(palette.arena.ground),
  honey: hexToNumber(palette.arena.honey),
};
const alphas = [...Object.values(decorAlphas), 0.6, 0.8];

it.each(Object.entries(decorColours))("%s stays free when blended over the floor and the honey", (_, colour) => {
  for (const ground of Object.values(grounds))
    for (const alpha of alphas)
      for (const stacked of [alpha, 1 - (1 - alpha) ** 2])
        expect(reservedColourReason(blend(colour, stacked, ground))).toBeNull();
});
