import { expect, test } from "vitest";
import { validateArenaMap } from "../data";

const validCircleArena = {
  arenas: {
    a: {
      kind: "circle",
      centerTiles: { x: 0, y: 0 },
      radiusTiles: 1,
      hazards: [],
    },
  },
};

function octagonArenaWith(overrides: Record<string, unknown>) {
  return {
    arenas: {
      a: {
        kind: "octagon",
        centerTiles: { x: 0, y: 0 },
        flatHalfWidthTiles: 9.5,
        cornerSumTiles: 14.25,
        hazards: [],
        ...overrides,
      },
    },
  };
}

function rectangleArenaWith(overrides: Record<string, unknown>) {
  return {
    arenas: {
      a: {
        kind: "rectangle",
        centerTiles: { x: 0, y: 0 },
        halfWidthTiles: 12,
        halfHeightTiles: 8,
        hazards: [],
        ...overrides,
      },
    },
  };
}

test("validateArenaMap resolves Crystal Worm to a circle and the Queen to an octagon", () => {
  expect(validateArenaMap(validCircleArena).a.shape.kind).toBe("circle");
  expect(validateArenaMap(octagonArenaWith({})).a.shape.kind).toBe("octagon");
});

test("validateArenaMap rejects an empty arena map and a malformed single arena", () => {
  expect(() => validateArenaMap({ arenas: {} })).toThrow(RangeError);
  expect(() => validateArenaMap(validCircleArena)).not.toThrow();
  for (const bad of [
    undefined,
    null,
    42,
    { arenas: {} },
    { arenas: { a: {} } },
    { arenas: { a: { kind: "circle", centerTiles: { x: 0, y: 0 } } } },
    {
      arenas: {
        a: {
          kind: "circle",
          centerTiles: { x: 0, y: 0 },
          radiusTiles: 0,
          hazards: [],
        },
      },
    },
    {
      arenas: {
        a: {
          kind: "circle",
          centerTiles: { x: 0, y: 0 },
          radiusTiles: -1,
          hazards: [],
        },
      },
    },
    { arenas: { a: { kind: "sphere", centerTiles: { x: 0, y: 0 } } } },
    octagonArenaWith({ cornerSumTiles: 9.5 }),
    octagonArenaWith({ cornerSumTiles: 9.49 }),
    octagonArenaWith({ cornerSumTiles: 19 }),
    octagonArenaWith({ cornerSumTiles: 19.01 }),
  ]) {
    expect(() => validateArenaMap(bad), `arena ${JSON.stringify(bad)}`).toThrow(
      RangeError,
    );
  }
  // 14.25 / 9.5 is exactly the approved authored pair and must pass.
  expect(() => validateArenaMap(octagonArenaWith({}))).not.toThrow();
});

test("validateArenaMap accepts a rectangle and rejects bad half-dimensions", () => {
  expect(validateArenaMap(rectangleArenaWith({})).a.shape).toEqual({
    kind: "rectangle",
    centerTiles: { x: 0, y: 0 },
    halfWidthTiles: 12,
    halfHeightTiles: 8,
  });
  for (const bad of [0, -1, Infinity, NaN]) {
    expect(() => validateArenaMap(rectangleArenaWith({ halfWidthTiles: bad }))).toThrow(
      /halfWidthTiles/,
    );
    expect(() => validateArenaMap(rectangleArenaWith({ halfHeightTiles: bad }))).toThrow(
      /halfHeightTiles/,
    );
  }
});

test("validateArenaMap bounds a rectangle's annulus hazards by its smaller half-dimension", () => {
  const annulus = (outerRadiusTiles: number) => ({
    kind: "honey",
    region: { shape: "annulus", innerRadiusTiles: 0, outerRadiusTiles },
  });
  expect(() =>
    validateArenaMap(rectangleArenaWith({ hazards: [annulus(8)] })),
  ).not.toThrow();
  expect(() =>
    validateArenaMap(rectangleArenaWith({ hazards: [annulus(9)] })),
  ).toThrow(/inradius/);
});

test("validateArenaMap validates the nest-boss-room's hazards", () => {
  expect(() =>
    validateArenaMap(
      octagonArenaWith({
        hazards: [{ kind: "honey", region: { shape: "diamond", halfDiagonalTiles: 0 } }],
      }),
    ),
  ).toThrow(RangeError);
  expect(() =>
    validateArenaMap(
      octagonArenaWith({
        hazards: [
          {
            kind: "honey",
            region: { shape: "annulus", innerRadiusTiles: 5, outerRadiusTiles: 5 },
          },
        ],
      }),
    ),
  ).toThrow(RangeError);
  expect(() =>
    validateArenaMap(
      octagonArenaWith({
        hazards: [
          {
            kind: "honey",
            region: { shape: "annulus", innerRadiusTiles: 0, outerRadiusTiles: 20 },
          },
        ],
      }),
    ),
  ).toThrow(RangeError);
  expect(() =>
    validateArenaMap(octagonArenaWith({ hazards: [{ kind: "ice", region: {} }] })),
  ).toThrow(RangeError);
  const nest = validateArenaMap(
    octagonArenaWith({
      hazards: [
        { kind: "honey", region: { shape: "diamond", halfDiagonalTiles: 3.5 } },
        {
          kind: "honey",
          region: { shape: "annulus", innerRadiusTiles: 7.5, outerRadiusTiles: 9.5 },
        },
      ],
    }),
  ).a;
  expect(nest.hazards.map((hazard) => hazard.region.shape)).toEqual([
    "diamond",
    "annulus",
  ]);
});
