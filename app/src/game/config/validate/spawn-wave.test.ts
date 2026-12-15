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
  ["an unknown pattern selection", { patternSelection: "sequential" }],
  ["zero maxWaves", { maxWaves: 0 }],
  ["negative maxWaves", { maxWaves: -1 }],
  ["non-integer maxWaves", { maxWaves: 1.5 }],
])("spawn waves reject %s", (_name, override) => {
  expect(() => build({ spawnWaves: [{ ...WAVE, ...override }] })).toThrow(RangeError);
});

test("spawn wave optional fields round-trip to the runtime and stay absent when omitted", () => {
  const authored = {
    ...WAVE,
    patternSelection: "cycle" as const,
    maxWaves: 3,
  };
  const owner = build({ spawnWaves: [authored] }).owner;
  expect(owner.spawnWaves).toEqual([authored]);
  expect(archetypeFromAuthored(owner).spawnWaves).toEqual([
    {
      archetypeId: "hazard",
      firstSpawnSeconds: 0.4,
      everySeconds: 3.2,
      patterns: WAVE.patterns,
      maxConcurrent: 8,
      patternSelection: "cycle",
      maxWaves: 3,
    },
  ]);
  const bare = archetypeFromAuthored(build({ spawnWaves: [WAVE] }).owner);
  expect(bare.spawnWaves![0]).not.toHaveProperty("patternSelection");
  expect(bare.spawnWaves![0]).not.toHaveProperty("maxWaves");
});

test("spawn wave pattern selection and maxWaves validate their values", () => {
  expect(() =>
    build({ spawnWaves: [{ ...WAVE, patternSelection: "random", maxWaves: 1 }] }),
  ).not.toThrow();
  expect(() =>
    build({ spawnWaves: [{ ...WAVE, patternSelection: "cycle", maxWaves: 2 }] }),
  ).not.toThrow();
  expect(() =>
    build({ spawnWaves: [{ ...WAVE, patternSelection: "sequential" }] }),
  ).toThrow(/patternSelection/);
  expect(() => build({ spawnWaves: [{ ...WAVE, maxWaves: 0 }] })).toThrow(/maxWaves/);
  expect(() => build({ spawnWaves: [{ ...WAVE, maxWaves: -1 }] })).toThrow(/maxWaves/);
  expect(() => build({ spawnWaves: [{ ...WAVE, maxWaves: 1.5 }] })).toThrow(/maxWaves/);
});

test("an interval of exactly one 60 Hz step is accepted", () => {
  expect(() => build({ spawnWaves: [{ ...WAVE, everySeconds: 1 / 60 }] })).not.toThrow();
});

test("absent optional fields stay absent and authored volley origins reach the runtime attack", () => {
  const bare = archetypeFromAuthored(build({}).owner);
  expect(bare).not.toHaveProperty("despawnAfterSeconds");
  expect(bare.phases[0]).not.toHaveProperty("contactDamageHp");
  expect(bare.phases[0]).not.toHaveProperty("contactCooldownSeconds");
  expect(bare.phases[0].attacks[0]).not.toHaveProperty("volleyOrigins");
  const volleyOrigins = { positionsTiles: [{ x: 1, y: 2 }], jitterTiles: 0.25, jitterSteps: 4 };
  const owner = build({ phases: [{ ...PHASE, attacks: [{ ...VALID_ATTACK, volleyOrigins }] }] }).owner;
  expect(archetypeFromAuthored(owner).phases[0].attacks[0].volleyOrigins).toEqual(volleyOrigins);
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

test("drawAs is carried to the runtime archetype, stays absent by default and rejects an unknown name", () => {
  for (const drawAs of ["ground-hazard", "hidden"])
    expect(archetypeFromAuthored(build({}, { drawAs }).hazard).drawAs).toBe(drawAs);
  expect(archetypeFromAuthored(build({}).hazard)).not.toHaveProperty("drawAs");
  expect(() => build({}, { drawAs: "sprite" })).toThrow(/hazard\.drawAs/);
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
