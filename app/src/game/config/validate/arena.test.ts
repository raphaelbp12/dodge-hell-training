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

function rectangleArenaWith(overrides: Record<string, unknown>) {
  return {
    arenas: {
      a: {
        kind: "rectangle",
        centerTiles: { x: 0, y: 0 },
        halfWidthTiles: 10,
        halfHeightTiles: 11,
        hazards: [],
        ...overrides,
      },
    },
  };
}

test("validateArenaMap accepts a rectangle arena and rejects non-positive half extents", () => {
  const rectangle = validateArenaMap(rectangleArenaWith({})).a;
  expect(rectangle.shape).toEqual({
    kind: "rectangle",
    centerTiles: { x: 0, y: 0 },
    halfWidthTiles: 10,
    halfHeightTiles: 11,
  });
  for (const bad of [
    rectangleArenaWith({ halfWidthTiles: 0 }),
    rectangleArenaWith({ halfWidthTiles: -1 }),
    rectangleArenaWith({ halfHeightTiles: 0 }),
    rectangleArenaWith({ halfHeightTiles: -1 }),
    rectangleArenaWith({ halfWidthTiles: Number.NaN }),
    rectangleArenaWith({ halfHeightTiles: Number.POSITIVE_INFINITY }),
  ]) {
    expect(() => validateArenaMap(bad), JSON.stringify(bad)).toThrow(RangeError);
  }
});

test("validateArenaMap uses the smaller rectangle half extent as the hazard inradius", () => {
  expect(() =>
    validateArenaMap(
      rectangleArenaWith({
        hazards: [
          {
            kind: "honey",
            region: { shape: "annulus", innerRadiusTiles: 0, outerRadiusTiles: 10 },
          },
        ],
      }),
    ),
  ).not.toThrow();
  expect(() =>
    validateArenaMap(
      rectangleArenaWith({
        hazards: [
          {
            kind: "honey",
            region: { shape: "annulus", innerRadiusTiles: 0, outerRadiusTiles: 10.1 },
          },
        ],
      }),
    ),
  ).toThrow(RangeError);
  // A tall, narrow rectangle where the 8-tile width is the limiting extent.
  const tall = {
    arenas: {
      a: {
        kind: "rectangle",
        centerTiles: { x: 0, y: 0 },
        halfWidthTiles: 8,
        halfHeightTiles: 15,
        hazards: [
          {
            kind: "honey",
            region: { shape: "annulus", innerRadiusTiles: 0, outerRadiusTiles: 8.1 },
          },
        ],
      },
    },
  };
  expect(() => validateArenaMap(tall)).toThrow(RangeError);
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
