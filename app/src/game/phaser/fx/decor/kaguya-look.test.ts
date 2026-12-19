import { expect, it } from "vitest";
import kaguyaDrummer from "../../../data/enemies/kaguya-drummer.json";
import pixelArt from "../../../../ui/art/pixel-art.json";
import { lookOf } from "./looks";

// Drummer Kaguya's drawing against her hit area. The numbers are typed here: the sprite is 9 x 16 cells at 7.27 cells
// per tile, and her shots leave from the bottom row (0.97 of the way down).
const CELLS_PER_TILE = 7.27;
const WIDTH = 9 / CELLS_PER_TILE;
const HEIGHT = 16 / CELLS_PER_TILE;
const SHARE = 0.97;

it("draws Drummer Kaguya as her own sprite, standing on the place her shots leave from, and hides every helper", () => {
  expect(lookOf("kaguya-drummer").sprite).toEqual({ art: "drummer-kaguya", cellsPerTile: CELLS_PER_TILE, positionShare: SHARE });
  const { rows, palette } = (pixelArt as Record<string, { rows: string[]; palette: string[] }>)["drummer-kaguya"]!;
  expect([rows[0]!.length, rows.length]).toEqual([9, 16]);
  expect(palette.length).toBeLessThanOrEqual(9);
  for (const id of ["kaguya-lantern", "kaguya-centre-1", "kaguya-wall-a"]) expect(lookOf(id).kind).toBe("none");
});

it("her hit area lies inside her sprite, which is at most 35% larger, and her body is 1.0 x 2.0 so that the wall does not stop her", () => {
  const { body } = kaguyaDrummer;
  expect([body.widthTiles, body.heightTiles]).toEqual([1, 2]);
  // Relative to her position: the sprite reaches from -SHARE x HEIGHT to (1 - SHARE) x HEIGHT; the body is centred offsetYTiles away.
  const spriteTop = -SHARE * HEIGHT;
  const spriteBottom = (1 - SHARE) * HEIGHT;
  expect(body.offsetYTiles - body.heightTiles / 2).toBeGreaterThanOrEqual(spriteTop);
  expect(body.offsetYTiles + body.heightTiles / 2).toBeLessThanOrEqual(spriteBottom);
  expect(body.widthTiles).toBeLessThanOrEqual(WIDTH);
  expect(WIDTH / body.widthTiles).toBeLessThanOrEqual(1.35);
  expect(HEIGHT / body.heightTiles).toBeLessThanOrEqual(1.35);
  // The body's middle is the sprite's middle, to within a tenth of a tile.
  expect(Math.abs(body.offsetYTiles - (spriteTop + spriteBottom) / 2)).toBeLessThan(0.1);
});
