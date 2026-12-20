import { expect, it } from "vitest";
import kaguyaDrummer from "../../../data/enemies/kaguya-drummer.json";
import pixelArt from "../../../../ui/art/pixel-art.json";
import { lookOf } from "./looks";

// Drummer Kaguya's drawing. The numbers are typed here: her Size is 140 (1000 / 140 cells of the original per tile), her sprite
// is 9 x 16 cells, and the recreation's client draws a character with its feet on its position and a shot 0.5 tiles above its
// point, so ours puts her feet 0.5 tiles below her position (positionShare = 1 - 0.5 x cellsPerTile / rows).
const CELLS_PER_TILE = 1000 / 140;
const ROWS = 16;

it("draws Drummer Kaguya as her own sprite, feet half a tile below her position, and hides every helper", () => {
  const { sprite } = lookOf("kaguya-drummer");
  expect(sprite).toMatchObject({ art: "drummer-kaguya", cellsPerTile: CELLS_PER_TILE });
  expect(sprite!.positionShare).toBeCloseTo(1 - (0.5 * CELLS_PER_TILE) / ROWS, 9);
  const { rows, palette } = (pixelArt as Record<string, { rows: string[]; palette: string[] }>)["drummer-kaguya"]!;
  expect([rows[0]!.length, rows.length]).toEqual([9, ROWS]);
  expect(palette.length).toBeLessThanOrEqual(9);
  for (const id of ["kaguya-lantern", "kaguya-centre-1", "kaguya-wall-a"]) expect(lookOf(id).kind).toBe("none");
});

it("her body is the extract's 2.0 x 2.0 tiles at her position, and the wall does not stop her", () => {
  const { body } = kaguyaDrummer as { body: { widthTiles: number; heightTiles: number; offsetYTiles?: number; ignoresWalls?: boolean } };
  expect([body.widthTiles, body.heightTiles, body.offsetYTiles ?? 0, body.ignoresWalls]).toEqual([2, 2, 0, true]);
});
