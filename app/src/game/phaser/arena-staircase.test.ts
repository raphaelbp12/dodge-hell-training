import { describe, expect, test } from "vitest";
import { AUTHORED_ARENAS } from "../config/data";
import {
  octagonRowHalfWidthTiles,
  octagonStaircaseRows,
  staircaseRowBoundsPixels,
} from "./arena-staircase";

describe("staircaseRowBoundsPixels", () => {
  test("places a row rectangle around the centre", () => {
    expect(
      staircaseRowBoundsPixels(
        { rowCenterTiles: 2, halfWidthTiles: 3 },
        100,
        200,
        10,
      ),
    ).toEqual({ left: 70, right: 130, top: 215, bottom: 225 });
  });
});

const nestOctagon = {
  kind: "octagon" as const,
  centerTiles: { x: 0, y: 0 },
  flatHalfWidthTiles: 9.5,
  cornerSumTiles: 14.25,
};

describe("octagonRowHalfWidthTiles", () => {
  test("is capped at the rounded flat half-width near the centre row", () => {
    for (let row = -5; row <= 5; row++) {
      expect(octagonRowHalfWidthTiles(row, nestOctagon)).toBe(10);
    }
  });

  test("falls by exactly one tile per row once the corner face is the binding constraint", () => {
    const rows = [6, 7, 8, 9];
    const halfWidths = rows.map((row) => octagonRowHalfWidthTiles(row, nestOctagon));
    for (let index = 1; index < halfWidths.length; index++) {
      expect(halfWidths[index]).toBe(halfWidths[index - 1] - 1);
    }
    expect(halfWidths[halfWidths.length - 1]).toBe(6);
  });

  test("is zero past the top and bottom flats, so the outline is not a hexagon", () => {
    expect(octagonRowHalfWidthTiles(10, nestOctagon)).toBe(0);
    expect(octagonRowHalfWidthTiles(-10, nestOctagon)).toBe(0);
    expect(octagonRowHalfWidthTiles(100, nestOctagon)).toBe(0);
  });

  test("is symmetric about the centre row", () => {
    for (let row = -14; row <= 14; row++) {
      expect(octagonRowHalfWidthTiles(row, nestOctagon)).toBe(
        octagonRowHalfWidthTiles(-row, nestOctagon),
      );
    }
  });

  test("never exceeds the rounded-outward flat half-width", () => {
    for (let row = -20; row <= 20; row++) {
      expect(octagonRowHalfWidthTiles(row, nestOctagon)).toBeLessThanOrEqual(
        Math.ceil(nestOctagon.flatHalfWidthTiles),
      );
    }
  });
});

describe("octagonStaircaseRows", () => {
  test("only lists rows with a positive half-width, in ascending row order", () => {
    const rows = octagonStaircaseRows(nestOctagon);
    expect(rows.every((row) => row.halfWidthTiles > 0)).toBe(true);
    for (let index = 1; index < rows.length; index++) {
      expect(rows[index].rowCenterTiles).toBeGreaterThan(
        rows[index - 1].rowCenterTiles,
      );
    }
    expect(rows[0].rowCenterTiles).toBe(-9);
    expect(rows[rows.length - 1].rowCenterTiles).toBe(9);
  });

  test("every shipped octagon ends at its flats and never cuts inside the true boundary", () => {
    const octagons = Object.values(AUTHORED_ARENAS).flatMap(({ shape }) =>
      shape.kind === "octagon" ? [shape] : [],
    );
    expect(octagons.length).toBeGreaterThan(0);
    for (const octagon of octagons) {
      const flat = octagon.flatHalfWidthTiles;
      const rows = octagonStaircaseRows(octagon);
      expect(rows[0].rowCenterTiles - 0.5).toBe(-flat);
      expect(rows[rows.length - 1].rowCenterTiles + 0.5).toBe(flat);
      for (const row of rows) {
        // Within one row the true octagon is widest at the edge nearest the centre.
        const innerEdge = Math.max(0, Math.abs(row.rowCenterTiles) - 0.5);
        expect(row.halfWidthTiles).toBeGreaterThanOrEqual(
          Math.min(flat, octagon.cornerSumTiles - innerEdge),
        );
      }
    }
  });

  test("is symmetric about the centre row in both axes", () => {
    const rows = octagonStaircaseRows(nestOctagon);
    const byRow = new Map(rows.map((row) => [row.rowCenterTiles, row.halfWidthTiles]));
    for (const row of rows) {
      expect(byRow.get(-row.rowCenterTiles)).toBe(row.halfWidthTiles);
    }
  });
});
