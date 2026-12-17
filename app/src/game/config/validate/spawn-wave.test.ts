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

function build(owner: Record<string, unknown>, hazard: Record<string, unknown> = {}, minionCap = 8) {
  return validateArchetypes(
    { archetypes: { owner: { ...BASE, ...owner }, hazard: { ...BASE, ...hazard } } },
    CATALOG_IDS,
    minionCap,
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
])("spawn waves reject %s", (_name, override) => {
  expect(() => build({ spawnWaves: [{ ...WAVE, ...override }] })).toThrow(RangeError);
});

test("spawn wave optional fields round-trip to the runtime and stay absent when omitted", () => {
  const authored = {
    ...WAVE,
    patternSelection: "cycle" as const,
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
    },
  ]);
  const bare = archetypeFromAuthored(build({ spawnWaves: [WAVE] }).owner);
  expect(bare.spawnWaves![0]).not.toHaveProperty("patternSelection");
});

test("spawn wave pattern selection validates its values", () => {
  expect(() => build({ spawnWaves: [{ ...WAVE, patternSelection: "random" }] })).not.toThrow();
  expect(() => build({ spawnWaves: [{ ...WAVE, patternSelection: "cycle" }] })).not.toThrow();
  expect(() =>
    build({ spawnWaves: [{ ...WAVE, patternSelection: "sequential" }] }),
  ).toThrow(/patternSelection/);
});

// A 3-column, 4-row grid in two row groups: group p takes the rows k with k % 2 === p.
const GRID = {
  columns: { firstTiles: -1, stepTiles: 1.5, count: 3 },
  rows: { firstTiles: -2, stepTiles: 1, count: 4 },
  rowGroups: 2,
};
const { patterns: _patterns, ...GRID_WAVE_BASE } = WAVE;
const GRID_WAVE = { ...GRID_WAVE_BASE, grid: GRID };

test("a grid wave expands into one pattern per row group, rows top first and x ascending", () => {
  const row = (y: number) => [-1, 0.5, 2].map((x) => ({ x, y }));
  expect(build({ spawnWaves: [GRID_WAVE] }).owner.spawnWaves![0].patterns).toEqual([
    [...row(-2), ...row(0)],
    [...row(-1), ...row(1)],
  ]);
});

test("grid positions are rounded to a millionth of a tile, so authored decimals survive float steps", () => {
  const grid = {
    columns: { firstTiles: -11.76, stepTiles: 1.47, count: 17 },
    rows: { firstTiles: 0.1, stepTiles: 0.2, count: 3 },
    rowGroups: 1,
  };
  const [pattern] = build({ spawnWaves: [{ ...GRID_WAVE, grid, maxConcurrent: 51 }] }, {}, 64).owner
    .spawnWaves![0].patterns;
  expect(pattern.slice(14, 17).map((point) => point.x)).toEqual([8.82, 10.29, 11.76]);
  expect(pattern.map((point) => point.y).filter((y, index, all) => all.indexOf(y) === index)).toEqual([0.1, 0.3, 0.5]);
  // The middle column lands on 0, never -0.
  expect(Object.is(pattern[8].x, 0)).toBe(true);
});

test.each([
  ["both patterns and a grid", { ...GRID_WAVE, patterns: WAVE.patterns }, /exactly one of patterns or grid/],
  ["neither patterns nor a grid", GRID_WAVE_BASE, /exactly one of patterns or grid/],
  ["a zero column count", { ...GRID_WAVE, grid: { ...GRID, columns: { ...GRID.columns, count: 0 } } }, /grid\.columns\.count/],
  ["a fractional row count", { ...GRID_WAVE, grid: { ...GRID, rows: { ...GRID.rows, count: 2.5 } } }, /grid\.rows\.count/],
  ["a zero step", { ...GRID_WAVE, grid: { ...GRID, columns: { ...GRID.columns, stepTiles: 0 } } }, /grid\.columns\.stepTiles/],
  ["a non-finite first position", { ...GRID_WAVE, grid: { ...GRID, rows: { ...GRID.rows, firstTiles: Infinity } } }, /grid\.rows\.firstTiles/],
  ["zero row groups", { ...GRID_WAVE, grid: { ...GRID, rowGroups: 0 } }, /grid\.rowGroups/],
  ["more row groups than rows", { ...GRID_WAVE, grid: { ...GRID, rowGroups: 5 } }, /grid\.rowGroups.*rows\.count/],
])("grid spawn waves reject %s", (_name, wave, message) => {
  expect(() => build({ spawnWaves: [wave] })).toThrow(message);
});

test("a pattern longer than the wave's live cap is rejected, since the cap would silently cut its tail", () => {
  expect(() => build({ spawnWaves: [{ ...WAVE, maxConcurrent: 1 }] })).toThrow(/patterns\[0\].*maxConcurrent/);
  // A 3 x 2 grid group of 6 positions needs a cap of at least 6.
  expect(() => build({ spawnWaves: [{ ...GRID_WAVE, maxConcurrent: 5 }] })).toThrow(/maxConcurrent/);
  expect(() => build({ spawnWaves: [{ ...GRID_WAVE, maxConcurrent: 6 }] })).not.toThrow();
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
