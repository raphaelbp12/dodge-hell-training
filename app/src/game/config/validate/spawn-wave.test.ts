import { expect, test } from "vitest";
import { validateArchetypes } from "../data";
import { archetypeFromAuthored } from "../encounter/authored";
import { CATALOG_IDS, VALID_ATTACK } from "./test-support";

// Plan V51 phase 149: authored spawn waves, despawn age and per-phase contact.

const PHASE = {
  id: "sole",
  enterAtHpFraction: 1,
  exitAfterSeconds: null,
  telegraphSeconds: 0,
  invulnerableOnEnterSeconds: 0,
  telegraphColor: "amber",
  movement: { kind: "stationary" },
  progression: null,
  attacks: [VALID_ATTACK],
};
const WAVE = {
  archetype: "hazard",
  firstSpawnSeconds: 0.4,
  everySeconds: 3.2,
  patterns: [[{ x: 1, y: 2 }, { x: 1, y: 2 }], [{ x: -3, y: 0 }]],
  maxConcurrent: 8,
};
const BODY = { shape: "beveled-octagon", widthTiles: 1, heightTiles: 1 };
const BASE = {
  spawnTiles: { x: 0, y: 0 },
  body: BODY,
  contactDamageHp: 0,
  contactConditions: [],
  contactArmorPiercing: false,
  contactCooldownSeconds: 0,
  blocksPlayer: false,
  phases: [PHASE],
};

function build(owner: Record<string, unknown>, hazard: Record<string, unknown> = {}) {
  return validateArchetypes(
    { archetypes: { owner: { ...BASE, ...owner }, hazard: { ...BASE, ...hazard } } },
    CATALOG_IDS,
    8,
  );
}

test("an authored spawn wave round-trips into the runtime archetype", () => {
  const owner = build({ spawnWaves: [WAVE] }).owner;
  expect(owner.spawnWaves).toEqual([WAVE]);
  const runtime = archetypeFromAuthored(owner);
  expect(runtime.spawnWaves).toEqual([
    {
      archetypeId: "hazard",
      firstSpawnSeconds: 0.4,
      everySeconds: 3.2,
      patterns: WAVE.patterns,
      maxConcurrent: 8,
    },
  ]);
  expect(archetypeFromAuthored(build({}).owner).spawnWaves).toBeUndefined();
});

test.each([
  ["an unknown archetype", { archetype: "nope" }],
  ["a zero first spawn time", { firstSpawnSeconds: 0 }],
  ["a negative interval", { everySeconds: -1 }],
  ["a zero interval", { everySeconds: 0 }],
  ["an interval shorter than one 60 Hz step", { everySeconds: 1e-300 }],
  ["no patterns", { patterns: [] }],
  ["an empty pattern", { patterns: [[]] }],
  ["a live cap above the minion cap", { maxConcurrent: 9 }],
  ["a zero live cap", { maxConcurrent: 0 }],
])("spawn waves reject %s", (_name, override) => {
  expect(() => build({ spawnWaves: [{ ...WAVE, ...override }] })).toThrow(RangeError);
});

test("an empty spawnWaves list is rejected", () => {
  expect(() => build({ spawnWaves: [] })).toThrow(RangeError);
});

test("despawnAfterSeconds is carried to the runtime archetype and must be positive", () => {
  expect(archetypeFromAuthored(build({}, { despawnAfterSeconds: 1.7833 }).hazard).despawnAfterSeconds).toBe(1.7833);
  expect(archetypeFromAuthored(build({}).hazard).despawnAfterSeconds).toBeUndefined();
  expect(() => build({}, { despawnAfterSeconds: 0 })).toThrow(RangeError);
  expect(() => build({}, { despawnAfterSeconds: -1 })).toThrow(RangeError);
});

test("per-phase contact overrides are carried to the runtime phase and must be nonnegative", () => {
  const phase = { ...PHASE, contactDamageHp: 20, contactCooldownSeconds: 0.5 };
  const runtime = archetypeFromAuthored(build({}, { phases: [phase] }).hazard);
  expect(runtime.phases[0].contactDamageHp).toBe(20);
  expect(runtime.phases[0].contactCooldownSeconds).toBe(0.5);
  const bare = archetypeFromAuthored(build({}).hazard);
  expect(bare.phases[0].contactDamageHp).toBeUndefined();
  expect(bare.phases[0].contactCooldownSeconds).toBeUndefined();
  expect(() => build({}, { phases: [{ ...PHASE, contactDamageHp: -1 }] })).toThrow(RangeError);
  expect(() => build({}, { phases: [{ ...PHASE, contactCooldownSeconds: -1 }] })).toThrow(RangeError);
});
