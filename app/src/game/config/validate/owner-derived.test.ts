import { expect, test } from "vitest";
import {
  validateArchetypes,
  validateAttack,
  validateEncounterData,
  validateMovement,
} from "../data";
import { CATALOG_IDS, VALID_ATTACK } from "./test-support";

// Plan V45 phase 134, step 134.1: the authored shapes for owner-derived
// spawns and the square loop. Values come from the owned encounter sheet.

const SPAWN_PATH = "enemies.archetypes.owner.phases[0].spawns[0]";

function archetypesWithSpawn(placement: unknown, count: number) {
  return validateArchetypes(
    {
      archetypes: {
        owner: {
          spawnTiles: { x: 0, y: 0 },
          body: { shape: "beveled-octagon", widthTiles: 1, heightTiles: 1 },
          contactDamageHp: 0,
          contactConditions: [],
          contactArmorPiercing: false,
          contactCooldownSeconds: 0,
          blocksPlayer: false,
          phases: [
            {
              id: "sole",
              enterAtHpFraction: 1,
              exitAfterSeconds: null,
              telegraphSeconds: 0,
              invulnerableOnEnterSeconds: 0,
              telegraphColor: "amber",
              movement: { kind: "stationary" },
              progression: null,
              attacks: [VALID_ATTACK],
              spawns: [
                {
                  archetype: "owner",
                  count,
                  despawnOnExit: false,
                  placement,
                },
              ],
            },
          ],
        },
      },
    },
    CATALOG_IDS,
    8,
  ).owner.phases[0].spawns![0];
}

const encounterWithPlacement = (placement: unknown) => ({
  maxConcurrentMinions: 12,
  simulation: { fixedStepHz: 60, maxStepsPerUpdate: 8 },
  player: {
    spawnTiles: { x: 0, y: 0 },
    body: { shape: "beveled-octagon", widthTiles: 0.889, heightTiles: 0.889 },
    hitSquareHalfTiles: 0.5,
    weapon: { type: "sword", lengthTiles: 1.5, dpsHpPerSecond: 375 },
  },
  camera: { cssPixelsPerTile: 32, defaultZoom: 1, minZoom: 0.05, maxZoom: 8, zoomStep: 0.125 },
  presentation: { lobTelegraphSeconds: 0.3 },
  defaultEncounter: "t",
  encounters: {
    t: {
      rulesVersion: "t-v1",
      displayName: "T",
      primaryArchetype: "a",
      arenaId: "x",
      spawns: { archetype: "a", firstSpawnSeconds: 0, everySeconds: null, maxConcurrent: 1, placement },
      session: { startCountdownSeconds: 3, retryCountdownSeconds: 0, historyLimit: 100 },
    },
  },
});

test("an arena-offset opening placement keeps its exact offset", () => {
  const data = validateEncounterData(
    encounterWithPlacement({ rule: "arena-offset", offsetTiles: { x: -1.5, y: 0.5 } }),
  );
  expect(data.encounters.t.spawns.placement).toEqual({
    rule: "arena-offset",
    offsetTiles: { x: -1.5, y: 0.5 },
  });
});

test.each([
  ["a missing offset", { rule: "arena-offset" }],
  ["a non-finite offset", { rule: "arena-offset", offsetTiles: { x: Infinity, y: 0 } }],
  ["a ring radius", { rule: "arena-offset", offsetTiles: { x: 0, y: 0 }, ringRadiusFraction: 0.5 }],
  ["a golden angle", { rule: "arena-offset", offsetTiles: { x: 0, y: 0 }, goldenAngleDegrees: 1 }],
  ["an offset on the centre rule", { rule: "arena-center", offsetTiles: { x: 1, y: 0 } }],
  ["an offset on the ring rule", { rule: "farthest-from-player", ringRadiusFraction: 0.5, goldenAngleDegrees: 1, offsetTiles: { x: 1, y: 0 } }],
])("an opening placement with %s is rejected", (_name, placement) => {
  expect(() => validateEncounterData(encounterWithPlacement(placement))).toThrow(RangeError);
});

const PORTALS = {
  kind: "offsets-from-owner",
  headingFromOwnerBearingOffsetDegrees: -90,
  instances: [
    { offsetTiles: { x: 0, y: 3.5 } },
    { offsetTiles: { x: 4, y: 0.5 }, initialAttackDelaySeconds: 5 / 60 },
  ],
};

test("offsets-from-owner keeps the owner-bearing offset and a per-instance delay", () => {
  const spawn = archetypesWithSpawn(PORTALS, 2);
  expect(spawn.placement).toEqual(PORTALS);
});

test("an existing offsets-from-owner placement validates without the new fields", () => {
  const placement = {
    kind: "offsets-from-owner",
    instances: [{ offsetTiles: { x: 1, y: 0 }, headingDegrees: 90 }],
  };
  expect(archetypesWithSpawn(placement, 1).placement).toEqual(placement);
});

test.each([
  ["a non-finite bearing offset", { ...PORTALS, headingFromOwnerBearingOffsetDegrees: NaN }, "placement.headingFromOwnerBearingOffsetDegrees"],
  ["a string bearing offset", { ...PORTALS, headingFromOwnerBearingOffsetDegrees: "left" }, "placement.headingFromOwnerBearingOffsetDegrees"],
  [
    "a negative instance delay",
    { ...PORTALS, instances: [{ offsetTiles: { x: 0, y: 3.5 }, initialAttackDelaySeconds: -1 }, PORTALS.instances[1]] },
    "placement.instances[0].initialAttackDelaySeconds",
  ],
  [
    "a non-finite instance delay",
    { ...PORTALS, instances: [{ offsetTiles: { x: 0, y: 3.5 }, initialAttackDelaySeconds: Infinity }, PORTALS.instances[1]] },
    "placement.instances[0].initialAttackDelaySeconds",
  ],
  [
    "a fixed heading beside the derived one",
    { ...PORTALS, instances: [{ offsetTiles: { x: 0, y: 3.5 }, headingDegrees: 90 }, PORTALS.instances[1]] },
    "placement.instances[0].headingDegrees",
  ],
] as const)("%s is rejected at its own path", (_name, placement, path) => {
  expect(() => archetypesWithSpawn(placement, 2)).toThrow(`${SPAWN_PATH}.${path}`);
});

test("an instance-count mismatch is still rejected", () => {
  expect(() => archetypesWithSpawn(PORTALS, 3)).toThrow(`${SPAWN_PATH}.count`);
});

test.each([
  ["ring-around-owner", { kind: "ring-around-owner", radiusTiles: 2 }],
  ["arena-ring", { kind: "arena-ring", ringRadiusFraction: 0.5 }],
])("the owner-bearing offset on a %s placement is rejected", (_kind, placement) => {
  expect(() =>
    archetypesWithSpawn({ ...placement, headingFromOwnerBearingOffsetDegrees: -90 }, 2),
  ).toThrow(`${SPAWN_PATH}.placement.headingFromOwnerBearingOffsetDegrees`);
});

test("an instance delay on a ring placement is rejected", () => {
  expect(() =>
    archetypesWithSpawn({ kind: "ring-around-owner", radiusTiles: 2, initialAttackDelaySeconds: 1 }, 2),
  ).toThrow(`${SPAWN_PATH}.placement.initialAttackDelaySeconds`);
});

const LOOP = {
  kind: "square-loop",
  speedFromInitialOwnerDistancePerSecond: 0.6,
  startAfterSeconds: 100 / 60,
  firstTurnAfterSeconds: 200 / 60,
  turnIntervalSeconds: 200 / 60,
};

test("square-loop keeps its timing fields", () => {
  expect(validateMovement(LOOP, "m")).toEqual(LOOP);
});

test.each([
  ["a zero speed factor", { ...LOOP, speedFromInitialOwnerDistancePerSecond: 0 }, "m.speedFromInitialOwnerDistancePerSecond"],
  ["a negative speed factor", { ...LOOP, speedFromInitialOwnerDistancePerSecond: -1 }, "m.speedFromInitialOwnerDistancePerSecond"],
  ["a negative start", { ...LOOP, startAfterSeconds: -1 }, "m.startAfterSeconds"],
  ["a non-finite start", { ...LOOP, startAfterSeconds: NaN }, "m.startAfterSeconds"],
  ["a zero first turn", { ...LOOP, firstTurnAfterSeconds: 0 }, "m.firstTurnAfterSeconds"],
  ["a zero interval", { ...LOOP, turnIntervalSeconds: 0 }, "m.turnIntervalSeconds"],
  ["a missing interval", { ...LOOP, turnIntervalSeconds: undefined }, "m.turnIntervalSeconds"],
  ["a first turn before movement starts", { ...LOOP, firstTurnAfterSeconds: 1 }, "m.firstTurnAfterSeconds"],
  ["a first turn exactly at the start", { ...LOOP, firstTurnAfterSeconds: LOOP.startAfterSeconds }, "m.firstTurnAfterSeconds"],
])("square-loop with %s is rejected", (_name, movement, path) => {
  expect(() => validateMovement(movement, "m")).toThrow(`Authored data ${path} `);
});

test("an attack keeps a minimum owner distance and the encounter-sheet source", () => {
  const attack = validateAttack(
    { ...VALID_ATTACK, tuningSource: "encounter-sheet", minimumOwnerDistanceTiles: 8.75 },
    "a",
    CATALOG_IDS,
    new Set(),
  );
  expect(attack.tuningSource).toBe("encounter-sheet");
  expect(attack.minimumOwnerDistanceTiles).toBe(8.75);
});

test("an attack without a minimum owner distance does not gain the field", () => {
  const attack = validateAttack(VALID_ATTACK, "a", CATALOG_IDS, new Set());
  expect("minimumOwnerDistanceTiles" in attack).toBe(false);
});

test.each([
  ["a negative distance", -1],
  ["a non-finite distance", Infinity],
  ["a string distance", "far"],
])("an attack with %s is rejected", (_name, minimumOwnerDistanceTiles) => {
  expect(() =>
    validateAttack({ ...VALID_ATTACK, minimumOwnerDistanceTiles }, "a", CATALOG_IDS, new Set()),
  ).toThrow("Authored data a.minimumOwnerDistanceTiles ");
});

test("offsets-from-owner keeps a per-instance orbit phase", () => {
  const placement = {
    kind: "offsets-from-owner",
    instances: [{ offsetTiles: { x: 16, y: 0 }, orbitPhaseDegrees: 89.4231 }, { offsetTiles: { x: 0, y: 16 } }],
  };
  expect(archetypesWithSpawn(placement, 2).placement).toEqual(placement);
});

test.each([NaN, Infinity, "90"])("a per-instance orbit phase of %s is rejected", (value) => {
  const placement = { kind: "offsets-from-owner", instances: [{ offsetTiles: { x: 1, y: 0 }, orbitPhaseDegrees: value }] };
  expect(() => archetypesWithSpawn(placement, 1)).toThrow(`${SPAWN_PATH}.placement.instances[0].orbitPhaseDegrees`);
});

test.each([
  ["ring-around-owner", { kind: "ring-around-owner", radiusTiles: 2 }],
  ["arena-ring", { kind: "arena-ring", ringRadiusFraction: 0.5 }],
])("an orbit phase on a %s placement is rejected", (_kind, placement) => {
  expect(() => archetypesWithSpawn({ ...placement, orbitPhaseDegrees: 90 }, 2)).toThrow(
    `${SPAWN_PATH}.placement.orbitPhaseDegrees`,
  );
});
