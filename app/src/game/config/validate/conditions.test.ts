import { expect, test } from "vitest";
import { validateEncounterData, validateProjectile } from "../data";

const STEP = 1 / 60;
const PROJECTILE = {
  source: "test",
  damageHp: 160,
  speedTilesPerSecond: 8,
  armorPiercing: false,
  conditions: [],
  body: { shape: "shard-hexagon", widthTiles: 1.45, heightTiles: 0.65 },
  expiration: "lifetime-only",
  hitPolicy: "once-per-shard",
  motion: { kind: "boomerang", reversalAgeSeconds: 1.5, lifetimeSeconds: 3 },
};
const BLEEDING = { key: "bleeding", seconds: 3, tickDamageHp: 17.2222222 };
const withConditions = (conditions: unknown) => ({ ...PROJECTILE, conditions });

test("a bleeding application carries its authored tick damage unrounded", () => {
  const parsed = validateProjectile(withConditions([BLEEDING]), "shard", STEP);
  expect(parsed.conditions).toEqual([BLEEDING]);
  expect(parsed.conditions[0].tickDamageHp).toBe(17.2222222);
});

test("a condition without tickDamageHp keeps its two-field shape", () => {
  const parsed = validateProjectile(withConditions([{ key: "slowed", seconds: 2 }]), "shard", STEP);
  expect(parsed.conditions).toEqual([{ key: "slowed", seconds: 2 }]);
  expect(Object.keys(parsed.conditions[0])).toEqual(["key", "seconds"]);
});

test.each([
  ["bleeding without tickDamageHp", { key: "bleeding", seconds: 3 }],
  ["bleeding with a zero tickDamageHp", { ...BLEEDING, tickDamageHp: 0 }],
  ["bleeding with a negative tickDamageHp", { ...BLEEDING, tickDamageHp: -1 }],
  ["bleeding with a nonfinite tickDamageHp", { ...BLEEDING, tickDamageHp: Number.NaN }],
  ["bleeding with a string tickDamageHp", { ...BLEEDING, tickDamageHp: "17" }],
  ["slowed with tickDamageHp", { key: "slowed", seconds: 1, tickDamageHp: 5 }],
  ["silenced with tickDamageHp", { key: "silenced", seconds: 1, tickDamageHp: 5 }],
  ["drought with tickDamageHp", { key: "drought", seconds: 1, tickDamageHp: 5 }],
] as const)("validateProjectile rejects %s", (_name, condition) => {
  expect(() => validateProjectile(withConditions([condition]), "shard", STEP)).toThrow(RangeError);
});

test("validateProjectile rejects a duplicated bleeding key and accepts drought", () => {
  expect(() => validateProjectile(withConditions([BLEEDING, BLEEDING]), "shard", STEP)).toThrow(
    RangeError,
  );
  expect(() =>
    validateProjectile(withConditions([{ key: "drought", seconds: 1 }]), "shard", STEP),
  ).not.toThrow();
});

function encounterData(permanentConditions?: unknown) {
  return {
    maxConcurrentMinions: 12,
    simulation: { fixedStepHz: 60, maxStepsPerUpdate: 8 },
    player: {
      spawnTiles: { x: 0, y: 0 },
      body: { shape: "beveled-octagon", widthTiles: 0.889, heightTiles: 0.889 },
      hitSquareHalfTiles: 0.5,
      weapon: { type: "sword", lengthTiles: 1.5, dpsHpPerSecond: 375 },
    },
    camera: { cssPixelsPerTile: 32, defaultZoom: 1, minZoom: 0.25, maxZoom: 3, zoomStep: 0.125 },
    presentation: { lobTelegraphSeconds: 0.3 },
    defaultEncounter: "t",
    encounters: {
      t: {
        rulesVersion: "test-v1",
        displayName: "T",
        primaryArchetype: "a",
        arenaId: "arena",
        ...(permanentConditions === undefined ? {} : { permanentConditions }),
        spawns: {
          archetype: "a",
          firstSpawnSeconds: 0,
          everySeconds: null,
          maxConcurrent: 1,
          placement: { rule: "arena-center" },
        },
        session: { startCountdownSeconds: 3, retryCountdownSeconds: 0, historyLimit: 100 },
      },
    },
  };
}

test("encounter data keeps authored permanentConditions in order and defaults to absent", () => {
  expect(validateEncounterData(encounterData(["sick", "silenced", "drought"])).encounters.t.permanentConditions).toEqual([
    "sick",
    "silenced",
    "drought",
  ]);
  expect("permanentConditions" in validateEncounterData(encounterData()).encounters.t).toBe(false);
});

test.each([
  ["an unknown key", ["stunned"]],
  ["a duplicate key", ["sick", "sick"]],
  ["bleeding, which needs authored tick damage", ["bleeding"]],
  ["a non-array", "sick"],
  ["a non-string entry", [1]],
] as const)("encounter data rejects %s in permanentConditions", (_name, keys) => {
  expect(() => validateEncounterData(encounterData(keys))).toThrow(RangeError);
});
