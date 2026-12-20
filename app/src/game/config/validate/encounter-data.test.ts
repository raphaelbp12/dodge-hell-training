import { expect, test } from "vitest";
import { validateEncounterData } from "../data";

// Step 40.1: the encounter-level spawn placement is a rule union - the
// approved farthest-from-player ring (unchanged) or the new arena-center rule.
function minimalEncounterData(
  placement: unknown,
  weapon: unknown = { type: "sword", lengthTiles: 1.5, dpsHpPerSecond: 375 },
  hitSquareHalfTiles: unknown = 0.5,
) {
  return {
    maxConcurrentMinions: 12,
    simulation: { fixedStepHz: 60, maxStepsPerUpdate: 8 },
    player: {
      spawnTiles: { x: 0, y: 0 },
      body: { shape: "beveled-octagon", widthTiles: 0.889, heightTiles: 0.889 },
      hitSquareHalfTiles,
      ...(weapon === null ? {} : { weapon }),
    },
    camera: {
      cssPixelsPerTile: 32,
      defaultZoom: 1,
      minZoom: 0.05,
      maxZoom: 8,
      zoomStep: 0.125,
    },
    presentation: { lobTelegraphSeconds: 0.3 },
    defaultEncounter: "test-encounter",
    encounters: {
      "test-encounter": {
        rulesVersion: "test-v1",
        displayName: "Test Encounter",
        primaryArchetype: "test-archetype",
        arenaId: "test-arena",
        spawns: {
          archetype: "test-archetype",
          firstSpawnSeconds: 0,
          everySeconds: null,
          maxConcurrent: 1,
          placement,
        },
        session: {
          startCountdownSeconds: 3,
          retryCountdownSeconds: 0,
          historyLimit: 100,
        },
      },
    },
  };
}

test("validateEncounterData accepts the farthest-from-player placement rule", () => {
  const data = validateEncounterData(
    minimalEncounterData({
      rule: "farthest-from-player",
      ringRadiusFraction: 0.84375,
      goldenAngleDegrees: 137.5,
    }),
  );
  expect(data.encounters["test-encounter"].spawns.placement).toEqual({
    rule: "farthest-from-player",
    ringRadiusFraction: 0.84375,
    goldenAngleDegrees: 137.5,
  });
});

const ANY_PLACEMENT = { rule: "arena-center" };

const SWORD = { type: "sword", lengthTiles: 1.5, dpsHpPerSecond: 375 };

test("validateEncounterData accepts the player weapon block", () => {
  const data = validateEncounterData(minimalEncounterData(ANY_PLACEMENT, SWORD));
  expect(data.player.weapon).toEqual(SWORD);
});

test.each([
  ["a missing block", null],
  ["a non-object block", 5],
  ["an empty type", { ...SWORD, type: "" }],
  ["a missing length", { type: "sword", dpsHpPerSecond: 375 }],
  ["a zero length", { ...SWORD, lengthTiles: 0 }],
  ["a negative length", { ...SWORD, lengthTiles: -1 }],
  ["a zero dps", { ...SWORD, dpsHpPerSecond: 0 }],
  ["a negative dps", { ...SWORD, dpsHpPerSecond: -5 }],
  ["an infinite dps", { ...SWORD, dpsHpPerSecond: Infinity }],
  ["a NaN dps", { ...SWORD, dpsHpPerSecond: NaN }],
])("validateEncounterData rejects %s in the player weapon", (_name, weapon) => {
  expect(() =>
    validateEncounterData(minimalEncounterData(ANY_PLACEMENT, weapon)),
  ).toThrow(RangeError);
});

test("validateEncounterData accepts the arena-center placement rule", () => {
  const data = validateEncounterData(
    minimalEncounterData({ rule: "arena-center" }),
  );
  expect(data.encounters["test-encounter"].spawns.placement).toEqual({
    rule: "arena-center",
  });
});

test("validateEncounterData rejects an unknown placement rule", () => {
  expect(() =>
    validateEncounterData(minimalEncounterData({ rule: "unknown-rule" })),
  ).toThrow(RangeError);
});

test("validateEncounterData rejects arena-center carrying ringRadiusFraction", () => {
  expect(() =>
    validateEncounterData(
      minimalEncounterData({ rule: "arena-center", ringRadiusFraction: 0.5 }),
    ),
  ).toThrow(RangeError);
});

test("validateEncounterData rejects arena-center carrying goldenAngleDegrees", () => {
  expect(() =>
    validateEncounterData(
      minimalEncounterData({ rule: "arena-center", goldenAngleDegrees: 137.5 }),
    ),
  ).toThrow(RangeError);
});

test.each([
  ["ringRadiusFraction", { rule: "farthest-from-player", goldenAngleDegrees: 137.5 }],
  ["goldenAngleDegrees", { rule: "farthest-from-player", ringRadiusFraction: 0.5 }],
] as const)(
  "validateEncounterData rejects farthest-from-player missing %s",
  (_name, placement) => {
    expect(() =>
      validateEncounterData(minimalEncounterData(placement)),
    ).toThrow(RangeError);
  },
);

function withZone(zone: object) {
  const data = minimalEncounterData({ rule: "arena-center" });
  return {
    ...data,
    encounters: { "test-encounter": { ...data.encounters["test-encounter"], surviveZone: zone } },
  };
}
const ZONE_DATA = { archetype: "z", radiusTiles: 2, chargeSeconds: 2, maxChargeSeconds: 3, clockMultiplier: 2 };

test("a survive zone accepts a max charge equal to its charge and rejects one below it", () => {
  expect(validateEncounterData(withZone({ ...ZONE_DATA, maxChargeSeconds: 2 })).encounters["test-encounter"].surviveZone).toEqual({
    ...ZONE_DATA,
    maxChargeSeconds: 2,
  });
  expect(() => validateEncounterData(withZone({ ...ZONE_DATA, maxChargeSeconds: 1.99 }))).toThrow(
    "maxChargeSeconds must be at least chargeSeconds",
  );
});

test.each([["zero", 0], ["negative", -0.5], ["missing", null]])("validateEncounterData rejects a %s player.hitSquareHalfTiles", (_name, half) => {
  expect(() => validateEncounterData(minimalEncounterData(ANY_PLACEMENT, undefined, half))).toThrow(/hitSquareHalfTiles/);
});
