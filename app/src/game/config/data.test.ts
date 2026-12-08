import { expect, test } from "vitest";
import arenaData from "../data/arena.json";
import encounterData from "../data/encounter.json";
import {
  AUTHORED_APPEARANCES,
  AUTHORED_ARCHETYPES,
  AUTHORED_MONSTER_FILES,
  AUTHORED_ARENAS,
  AUTHORED_PROJECTILES,
  AUTHORED_SHAPES,
  validateAppearances,
  turningDeviationTiles,
  validateArchetypes,
  validateAttack,
  validateOutline,
  validateArenaMap,
  validateProjectile,
  validateProjectiles,
  wavyDeviationTiles,
  loadOutline,
  validateEncounterData,
  AUTHORED_ENCOUNTER_DATA,
  validateMovement,
} from "./data";

const CATALOG_IDS = new Set(["crystal-worm-child-shard"]);

const VALID_ATTACK = {
  id: "spiral-shards",
  projectile: "crystal-worm-child-shard",
  tuningSource: "approved-v3",
  pattern: {
    kind: "ring",
    arms: 6,
    emitterRadiusTiles: 0.35,
    initialPhaseDegrees: 0,
    clockwiseDegreesPerSecond: 45,
  },
  cadence: {
    shotsPerBurst: 11,
    shotIntervalSeconds: 0.19,
    cooldownAfterLastShotSeconds: 3,
    initialDelaySeconds: 2,
  },
};

const TEST_STEP_SECONDS = 1 / 60;

const VALID_PROJECTILE = {
  source: "docs/mechanics.md approved v3 tuning",
  damageHp: 160,
  speedTilesPerSecond: 8,
  armorPiercing: false,
  conditions: [],
  body: { shape: "shard-hexagon", widthTiles: 1.45, heightTiles: 0.65 },
  expiration: "lifetime-only",
  hitPolicy: "once-per-shard",
  motion: { kind: "boomerang", reversalAgeSeconds: 1.5, lifetimeSeconds: 3 },
};

test("both authored arenas load with their approved values (W05)", () => {
  expect(AUTHORED_ARENAS["crystal-worm-circle"]).toEqual({
    shape: {
      kind: "circle",
      centerTiles: { x: 0, y: 0 },
      radiusTiles: 4.3225,
    },
    hazards: [],
  });
  const nest = AUTHORED_ARENAS["nest-boss-room"];
  expect(nest.shape).toEqual({
    kind: "octagon",
    centerTiles: { x: 0, y: 0 },
    flatHalfWidthTiles: 9.5,
    cornerSumTiles: 14.25,
  });
  expect(nest.hazards).toEqual([
    { kind: "honey", region: { shape: "diamond", halfDiagonalTiles: 3.5 } },
    {
      kind: "honey",
      region: { shape: "annulus", innerRadiusTiles: 7.5, outerRadiusTiles: 9.5 },
    },
  ]);
});

test("authored outlines are normalized to a 1x1 tile box", () => {
  expect(Object.keys(AUTHORED_SHAPES).sort()).toEqual([
    "beveled-octagon",
    "rectangle",
    "shard-hexagon",
  ]);
  for (const outline of Object.values(AUTHORED_SHAPES)) {
    const span = (axis: "x" | "y") =>
      Math.max(...outline.map((v) => v[axis])) -
      Math.min(...outline.map((v) => v[axis]));
    expect(span("x")).toBe(1);
    expect(span("y")).toBe(1);
  }
});

test("loadOutline resolves a named outline and rejects an unknown name", () => {
  expect(loadOutline("beveled-octagon")).toHaveLength(8);
  expect(loadOutline("shard-hexagon")).toHaveLength(6);
  expect(() => loadOutline("no-such-shape")).toThrow(RangeError);
});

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

test("validateOutline enforces the 3-to-8 vertex 1x1 contract", () => {
  const unit = [
    { x: -0.5, y: -0.5 },
    { x: 0.5, y: -0.5 },
    { x: 0.5, y: 0.5 },
    { x: -0.5, y: 0.5 },
  ];
  expect(() => validateOutline(unit, "unit")).not.toThrow();
  for (const bad of [
    undefined,
    {},
    [],
    unit.slice(0, 2),
    [...unit, ...unit, { x: 0, y: 0 }],
    unit.map((v) => ({ x: v.x * 2, y: v.y })),
    unit.map((v) => ({ x: v.x, y: v.y * 3 })),
    unit.map((v) => ({ x: v.x, y: Number.NaN })),
    [{ x: 0 }, { x: 1, y: 1 }, { x: 1, y: 0 }],
  ]) {
    expect(() => validateOutline(bad, "bad"), JSON.stringify(bad)).toThrow(
      RangeError,
    );
  }
});

test("authored data names the offending path when it rejects", () => {
  expect(() =>
    validateArenaMap({
      arenas: {
        a: {
          kind: "circle",
          centerTiles: { x: 0, y: 0 },
          radiusTiles: 0,
          hazards: [],
        },
      },
    }),
  ).toThrow(/radiusTiles/);
  expect(() => loadOutline("missing")).toThrow(/missing/);
});

test("the projectile catalog contains the shipped crystal worm shard", () => {
  expect(AUTHORED_PROJECTILES["crystal-worm-child-shard"]).toBeDefined();
  expect(
    AUTHORED_ARCHETYPES["crystal-worm-child-head"].phases[0].attacks[0]
      .projectile,
  ).toBe("crystal-worm-child-shard");
});

test("validateProjectile accepts a valid boomerang entry", () => {
  expect(() =>
    validateProjectile(VALID_PROJECTILE, "shard", TEST_STEP_SECONDS),
  ).not.toThrow();
});

test.each([
  ["missing motion kind", { ...VALID_PROJECTILE, motion: { ...VALID_PROJECTILE.motion, kind: "nonsense" } }],
  ["nonpositive reversalAgeSeconds", { ...VALID_PROJECTILE, motion: { ...VALID_PROJECTILE.motion, reversalAgeSeconds: 0 } }],
  ["nonpositive lifetimeSeconds", { ...VALID_PROJECTILE, motion: { ...VALID_PROJECTILE.motion, lifetimeSeconds: 0 } }],
  ["reversal at or beyond lifetime", { ...VALID_PROJECTILE, motion: { ...VALID_PROJECTILE.motion, reversalAgeSeconds: 3, lifetimeSeconds: 3 } }],
  ["negative damageHp", { ...VALID_PROJECTILE, damageHp: -1 }],
  ["nonpositive speedTilesPerSecond", { ...VALID_PROJECTILE, speedTilesPerSecond: 0 }],
  ["non-boolean armorPiercing", { ...VALID_PROJECTILE, armorPiercing: "no" }],
  ["non-array conditions", { ...VALID_PROJECTILE, conditions: {} }],
  ["missing body", { ...VALID_PROJECTILE, body: undefined }],
  ["empty expiration", { ...VALID_PROJECTILE, expiration: "" }],
  ["empty hitPolicy", { ...VALID_PROJECTILE, hitPolicy: "" }],
  ["missing source", { ...VALID_PROJECTILE, source: "" }],
] as const)("validateProjectile rejects %s", (_name, bad) => {
  expect(() => validateProjectile(bad, "shard", TEST_STEP_SECONDS)).toThrow(
    RangeError,
  );
});

test.each([
  ["an unknown key", [{ key: "stunned", seconds: 1 }]],
  ["a duplicate key", [{ key: "slowed", seconds: 1 }, { key: "slowed", seconds: 2 }]],
  ["a zero duration", [{ key: "slowed", seconds: 0 }]],
  ["a negative duration", [{ key: "slowed", seconds: -1 }]],
  ["a non-object entry", ["slowed"]],
  ["a nonfinite duration", [{ key: "slowed", seconds: Number.NaN }]],
] as const)("validateProjectile rejects %s in conditions", (_name, conditions) => {
  expect(() =>
    validateProjectile(
      { ...VALID_PROJECTILE, conditions },
      "condition-shard",
      TEST_STEP_SECONDS,
    ),
  ).toThrow(RangeError);
});

test("validateProjectiles rejects an empty catalog", () => {
  expect(() =>
    validateProjectiles({ projectiles: {} }, TEST_STEP_SECONDS),
  ).toThrow(RangeError);
});

const VALID_LINEAR_PROJECTILE = {
  ...VALID_PROJECTILE,
  motion: { kind: "linear", rangeTiles: 9.5 },
};

test("validateProjectile accepts a valid linear entry", () => {
  expect(() =>
    validateProjectile(VALID_LINEAR_PROJECTILE, "linear-shard", TEST_STEP_SECONDS),
  ).not.toThrow();
});

test.each([
  ["nonpositive rangeTiles", { ...VALID_LINEAR_PROJECTILE, motion: { kind: "linear", rangeTiles: 0 } }],
  ["missing rangeTiles", { ...VALID_LINEAR_PROJECTILE, motion: { kind: "linear" } }],
  ["authored lifetimeSeconds on linear", { ...VALID_LINEAR_PROJECTILE, motion: { kind: "linear", rangeTiles: 9.5, lifetimeSeconds: 3 } }],
  ["authored reversalAgeSeconds on linear", { ...VALID_LINEAR_PROJECTILE, motion: { kind: "linear", rangeTiles: 9.5, reversalAgeSeconds: 1.5 } }],
  ["unknown motion kind", { ...VALID_PROJECTILE, motion: { kind: "spiral" } }],
] as const)("validateProjectile rejects %s", (_name, bad) => {
  expect(() =>
    validateProjectile(bad, "linear-shard", TEST_STEP_SECONDS),
  ).toThrow(RangeError);
});

const VALID_TURNING_PROJECTILE = {
  ...VALID_PROJECTILE,
  motion: { kind: "turning", rangeTiles: 9.5, turnRateDegreesPerSecond: 70 },
};

const VALID_WAVY_PROJECTILE = {
  ...VALID_PROJECTILE,
  motion: { kind: "wavy", rangeTiles: 9.5, amplitudeTiles: 0.8, frequencyHz: 1 },
};

test("the derived path deviation matches the source's worst-case figures", () => {
  // Source's most extreme authored values: speed 8, turn rate 70 deg/s.
  expect(turningDeviationTiles(8, 70, TEST_STEP_SECONDS)).toBeCloseTo(
    0.00034,
    5,
  );
  // Source's values: amplitude 0.8 tiles, frequency 1 Hz.
  expect(wavyDeviationTiles(0.8, 1, TEST_STEP_SECONDS)).toBeCloseTo(0.0044, 4);
});

test("validateProjectile accepts the source's most extreme authored turning and wavy values", () => {
  expect(() =>
    validateProjectile(VALID_TURNING_PROJECTILE, "turning-shard", TEST_STEP_SECONDS),
  ).not.toThrow();
  expect(() =>
    validateProjectile(VALID_WAVY_PROJECTILE, "wavy-shard", TEST_STEP_SECONDS),
  ).not.toThrow();
});

test.each([
  ["nonzero sign flip still valid", -70],
])("validateProjectile accepts a signed turnRateDegreesPerSecond of %s", (_label, turnRateDegreesPerSecond) => {
  expect(() =>
    validateProjectile(
      { ...VALID_TURNING_PROJECTILE, motion: { ...VALID_TURNING_PROJECTILE.motion, turnRateDegreesPerSecond } },
      "turning-shard",
      TEST_STEP_SECONDS,
    ),
  ).not.toThrow();
});

test.each([
  ["zero turnRateDegreesPerSecond", { ...VALID_TURNING_PROJECTILE, motion: { ...VALID_TURNING_PROJECTILE.motion, turnRateDegreesPerSecond: 0 } }],
  ["nonfinite turnRateDegreesPerSecond", { ...VALID_TURNING_PROJECTILE, motion: { ...VALID_TURNING_PROJECTILE.motion, turnRateDegreesPerSecond: Number.NaN } }],
  ["a turn rate exceeding the path-deviation tolerance", { ...VALID_TURNING_PROJECTILE, speedTilesPerSecond: 8, motion: { ...VALID_TURNING_PROJECTILE.motion, turnRateDegreesPerSecond: 7000 } }],
  ["nonpositive amplitudeTiles", { ...VALID_WAVY_PROJECTILE, motion: { ...VALID_WAVY_PROJECTILE.motion, amplitudeTiles: 0 } }],
  ["nonpositive frequencyHz", { ...VALID_WAVY_PROJECTILE, motion: { ...VALID_WAVY_PROJECTILE.motion, frequencyHz: 0 } }],
  ["a wave exceeding the path-deviation tolerance", { ...VALID_WAVY_PROJECTILE, motion: { ...VALID_WAVY_PROJECTILE.motion, amplitudeTiles: 50 } }],
] as const)("validateProjectile rejects %s", (_name, bad) => {
  expect(() =>
    validateProjectile(bad, "curved-shard", TEST_STEP_SECONDS),
  ).toThrow(RangeError);
});

const { speedTilesPerSecond: _speed, motion: _motion, ...VALID_BOMB_BASE } =
  VALID_PROJECTILE;
const VALID_BOMB = {
  ...VALID_BOMB_BASE,
  type: "bomb",
  rangeTiles: 1.8,
  travelSeconds: 0.6,
  detonationRadiusTiles: 2,
};

test("validateProjectile accepts a valid bomb entry", () => {
  expect(
    validateProjectile(VALID_BOMB, "bomb", TEST_STEP_SECONDS),
  ).toMatchObject({
    type: "bomb",
    rangeTiles: 1.8,
    travelSeconds: 0.6,
    detonationRadiusTiles: 2,
  });
});

test("an entry without type validates as a bullet", () => {
  expect(
    validateProjectile(VALID_PROJECTILE, "shard", TEST_STEP_SECONDS),
  ).toMatchObject({ type: "bullet" });
});

test.each([
  ["a speedTilesPerSecond", { ...VALID_BOMB, speedTilesPerSecond: 3 }],
  ["a motion", { ...VALID_BOMB, motion: VALID_PROJECTILE.motion }],
  ["an unknown type", { ...VALID_BOMB, type: "mine" }],
  ["a nonpositive rangeTiles", { ...VALID_BOMB, rangeTiles: 0 }],
  ["a nonpositive travelSeconds", { ...VALID_BOMB, travelSeconds: 0 }],
  ["a nonpositive detonationRadiusTiles", { ...VALID_BOMB, detonationRadiusTiles: 0 }],
  ["a missing rangeTiles", { ...VALID_BOMB, rangeTiles: undefined }],
  ["a lob motion on a bullet", { ...VALID_PROJECTILE, motion: { kind: "lob", travelSeconds: 1.2, detonationRadiusTiles: 2 } }],
  ["a bomb field on a bullet", { ...VALID_PROJECTILE, detonationRadiusTiles: 2 }],
] as const)("validateProjectile rejects %s", (_name, bad) => {
  expect(() =>
    validateProjectile(bad, "bomb", TEST_STEP_SECONDS),
  ).toThrow(RangeError);
});

test("validateArchetypes rejects a weapon naming a projectile absent from the catalog", () => {
  const catalogIds = new Set(["crystal-worm-child-shard"]);
  expect(() =>
    validateArchetypes(
      {
        archetypes: {
          "crystal-worm-child-head": {
            spawnTiles: { x: 0, y: 0 },
            body: { shape: "beveled-octagon", widthTiles: 1.25, heightTiles: 1.25 },
            contactDamageHp: 0,
            blocksPlayer: false,
            phases: [
              {
                id: "sole",
                enterAtHpFraction: 1,
                exitAfterSeconds: null,
                telegraphSeconds: 0,
                invulnerableOnEnterSeconds: 0,
                telegraphColor: "amber",
                movement: { kind: "chase", speedTilesPerSecond: 1.5 },
                progression: null,
                attacks: [
                  {
                    id: "spiral-shards",
                    projectile: "no-such-projectile",
                    tuningSource: "approved-v3",
                    pattern: {
                      kind: "ring",
                      arms: 6,
                      emitterRadiusTiles: 0.35,
                      initialPhaseDegrees: 0,
                      clockwiseDegreesPerSecond: 45,
                    },
                    cadence: {
                      shotsPerBurst: 11,
                      shotIntervalSeconds: 0.19,
                      cooldownAfterLastShotSeconds: 3,
                      initialDelaySeconds: 2,
                    },
                  },
                ],
              },
            ],
          },
        },
      },
      catalogIds,
      8,
    ),
  ).toThrow(RangeError);
});

const VALID_PHASE = {
  id: "sole",
  enterAtHpFraction: 1,
  exitAfterSeconds: null,
  telegraphSeconds: 0,
  invulnerableOnEnterSeconds: 0,
  telegraphColor: "amber",
  movement: { kind: "chase", speedTilesPerSecond: 1.5 },
  progression: null,
  attacks: [VALID_ATTACK],
};

const VALID_ARCHETYPE_SANS_HEALTH = {
  spawnTiles: { x: 0, y: -16.2 },
  body: { shape: "beveled-octagon", widthTiles: 1.25, heightTiles: 1.25 },
  contactDamageHp: 0,
  contactConditions: [],
  contactArmorPiercing: false,
  contactCooldownSeconds: 0,
  blocksPlayer: false,
  phases: [VALID_PHASE],
};

function withArchetypeHealth(health?: unknown) {
  return validateArchetypes(
    {
      archetypes: {
        "crystal-worm-child-head": {
          ...VALID_ARCHETYPE_SANS_HEALTH,
          ...(health !== undefined ? { health } : {}),
        },
      },
    },
    CATALOG_IDS,
    8,
  );
}

test("an archetype with no health block loads with health left undefined", () => {
  const archetypes = withArchetypeHealth();
  expect(archetypes["crystal-worm-child-head"].health).toBeUndefined();
});

test("validateArchetypes accepts a well-formed health block", () => {
  const archetypes = withArchetypeHealth({
    maxHealthHp: 500,
    progression: { kind: "none" },
  });
  expect(archetypes["crystal-worm-child-head"].health).toEqual({
    maxHealthHp: 500,
    progression: { kind: "none" },
  });
});

test("validateArchetypes treats a health block without progression as none", () => {
  const archetypes = withArchetypeHealth({ maxHealthHp: 500 });
  expect(archetypes["crystal-worm-child-head"].health).toEqual({
    maxHealthHp: 500,
    progression: { kind: "none" },
  });
});

test("validateArchetypes rejects simulated-dps with the path of its kind (D-31-18)", () => {
  expect(() =>
    withArchetypeHealth({
      maxHealthHp: 500,
      progression: { kind: "simulated-dps", hpPerSecond: 10 },
    }),
  ).toThrow(/health\.progression\.kind.*simulated-dps/);
});

test.each([
  ["nonpositive maxHealthHp", { maxHealthHp: 0, progression: { kind: "none" } }],
  [
    "unknown progression kind",
    { maxHealthHp: 500, progression: { kind: "bogus" } },
  ],
] as const)("validateArchetypes rejects a health block with %s", (_name, health) => {
  expect(() => withArchetypeHealth(health)).toThrow(RangeError);
});

test.each([true, false])("validateArchetypes carries respawnOnDeath %s", (flag) => {
  const archetypes = withArchetypeHealth({ maxHealthHp: 500, respawnOnDeath: flag });
  expect(archetypes["crystal-worm-child-head"].health?.respawnOnDeath).toBe(flag);
});

test("validateArchetypes leaves respawnOnDeath absent when not authored", () => {
  const archetypes = withArchetypeHealth({ maxHealthHp: 500 });
  expect(archetypes["crystal-worm-child-head"].health).not.toHaveProperty("respawnOnDeath");
});

test("validateArchetypes rejects a non-boolean respawnOnDeath with its path", () => {
  expect(() => withArchetypeHealth({ maxHealthHp: 500, respawnOnDeath: "yes" })).toThrow(
    /health\.respawnOnDeath/,
  );
});

function withPhases(phases: readonly unknown[]) {
  return validateArchetypes(
    {
      archetypes: {
        "crystal-worm-child-head": { ...VALID_ARCHETYPE_SANS_HEALTH, phases },
      },
    },
    CATALOG_IDS,
    8,
  );
}

test("validateArchetypes accepts a single phase entering at HP fraction 1", () => {
  expect(() => withPhases([VALID_PHASE])).not.toThrow();
});

test("validateArchetypes accepts phases in strictly descending enterAtHpFraction order", () => {
  expect(() =>
    withPhases([
      VALID_PHASE,
      { ...VALID_PHASE, id: "p2", enterAtHpFraction: 0.5 },
    ]),
  ).not.toThrow();
});

test.each([
  ["an empty phase array", []],
  [
    "a first phase not entering at fraction 1",
    [{ ...VALID_PHASE, enterAtHpFraction: 0.9 }],
  ],
  [
    "an ascending threshold",
    [
      { ...VALID_PHASE, enterAtHpFraction: 1 },
      { ...VALID_PHASE, id: "p2", enterAtHpFraction: 0.5 },
      { ...VALID_PHASE, id: "p3", enterAtHpFraction: 0.75 },
    ],
  ],
  [
    "a duplicated threshold",
    [
      { ...VALID_PHASE, enterAtHpFraction: 1 },
      { ...VALID_PHASE, id: "p2", enterAtHpFraction: 1 },
    ],
  ],
  ["a fraction of 0", [{ ...VALID_PHASE, enterAtHpFraction: 0 }]],
  ["a fraction above 1", [{ ...VALID_PHASE, enterAtHpFraction: 1.1 }]],
] as const)("validateArchetypes rejects %s", (_name, phases) => {
  expect(() => withPhases(phases)).toThrow(RangeError);
});

test("validateArchetypes rejects an unknown telegraph colour", () => {
  expect(() =>
    withPhases([{ ...VALID_PHASE, telegraphColor: "mauve" }]),
  ).toThrow(RangeError);
});

// Step 23.2: a harmless skeleton authors phases with no attacks at all.
test("validateArchetypes accepts a phase with an empty attacks array", () => {
  expect(() => withPhases([{ ...VALID_PHASE, attacks: [] }])).not.toThrow();
});

test("validateArchetypes accepts a sub-phase with an empty attacks array", () => {
  expect(() =>
    withPhases([
      {
        ...VALID_PHASE,
        attacks: [],
        subPhases: [
          { ...VALID_PHASE, id: "sub", durationSeconds: 1, attacks: [] },
        ],
      },
    ]),
  ).not.toThrow();
});

// Step 23.2: phase 6 costs no health (exitAfterSeconds) so phase 7 may repeat its threshold.
test("validateArchetypes accepts a duplicated threshold following a phase with exitAfterSeconds", () => {
  expect(() =>
    withPhases([
      VALID_PHASE,
      { ...VALID_PHASE, id: "p2", enterAtHpFraction: 0.25, exitAfterSeconds: 29 },
      { ...VALID_PHASE, id: "p3", enterAtHpFraction: 0.25 },
    ]),
  ).not.toThrow();
});

test("validateArchetypes still rejects a duplicated threshold with no exitAfterSeconds", () => {
  expect(() =>
    withPhases([
      VALID_PHASE,
      { ...VALID_PHASE, id: "p2", enterAtHpFraction: 0.25 },
      { ...VALID_PHASE, id: "p3", enterAtHpFraction: 0.25 },
    ]),
  ).toThrow(RangeError);
});

test("validateAttack accepts the authored spiral-shards attack", () => {
  expect(() =>
    validateAttack(VALID_ATTACK, "attacks[0]", CATALOG_IDS, new Set()),
  ).not.toThrow();
});

test("validateAttack names the phase as the scope of a repeated attack id", () => {
  // validatePhase keeps one id set per phase (sub-phases included), so the
  // message must not claim archetype-wide uniqueness.
  expect(() =>
    validateAttack(VALID_ATTACK, "attacks[1]", CATALOG_IDS, new Set([VALID_ATTACK.id])),
  ).toThrow("Authored data attacks[1].id must be unique within the phase");
});

test("validateAttack accepts the video-observation tuning source", () => {
  const attack = validateAttack(
    { ...VALID_ATTACK, tuningSource: "video-observation" },
    "attacks[0]",
    CATALOG_IDS,
    new Set(),
  );
  expect(attack.tuningSource).toBe("video-observation");
});

test("validateAttack rejects a duplicate id within the same archetype", () => {
  const seenIds = new Set(["spiral-shards"]);
  expect(() =>
    validateAttack(VALID_ATTACK, "attacks[1]", CATALOG_IDS, seenIds),
  ).toThrow(RangeError);
});

test.each([
  ["an unknown projectile", { ...VALID_ATTACK, projectile: "no-such-projectile" }],
  ["an absent tuningSource", { ...VALID_ATTACK, tuningSource: undefined }],
  ["an unapproved tuningSource", { ...VALID_ATTACK, tuningSource: "guessed" }],
  ["an unknown pattern kind", { ...VALID_ATTACK, pattern: { ...VALID_ATTACK.pattern, kind: "scatter" } }],
  ["a nonpositive arms count", { ...VALID_ATTACK, pattern: { ...VALID_ATTACK.pattern, arms: 0 } }],
  ["a fractional arms count", { ...VALID_ATTACK, pattern: { ...VALID_ATTACK.pattern, arms: 1.5 } }],
  ["a negative emitterRadiusTiles", { ...VALID_ATTACK, pattern: { ...VALID_ATTACK.pattern, emitterRadiusTiles: -1 } }],
  ["a nonfinite initialPhaseDegrees", { ...VALID_ATTACK, pattern: { ...VALID_ATTACK.pattern, initialPhaseDegrees: Number.NaN } }],
  ["a nonfinite clockwiseDegreesPerSecond", { ...VALID_ATTACK, pattern: { ...VALID_ATTACK.pattern, clockwiseDegreesPerSecond: Number.NaN } }],
  ["a fractional shotsPerBurst", { ...VALID_ATTACK, cadence: { ...VALID_ATTACK.cadence, shotsPerBurst: 1.5 } }],
  ["a nonpositive shotIntervalSeconds", { ...VALID_ATTACK, cadence: { ...VALID_ATTACK.cadence, shotIntervalSeconds: 0 } }],
  ["a nonpositive cooldownAfterLastShotSeconds", { ...VALID_ATTACK, cadence: { ...VALID_ATTACK.cadence, cooldownAfterLastShotSeconds: 0 } }],
  ["a negative initialDelaySeconds", { ...VALID_ATTACK, cadence: { ...VALID_ATTACK.cadence, initialDelaySeconds: -1 } }],
] as const)("validateAttack rejects %s", (_name, bad) => {
  expect(() =>
    validateAttack(bad, "attacks[0]", CATALOG_IDS, new Set()),
  ).toThrow(RangeError);
});

const ringAttack = (overrides: Record<string, unknown>) => ({
  ...VALID_ATTACK,
  pattern: { ...VALID_ATTACK.pattern, ...overrides },
});

test("validateAttack accepts and preserves every optional ring field", () => {
  const attack = validateAttack(
    ringAttack({
      arms: 2,
      perBurstAdvanceDegrees: 15,
      gapSectorsDegrees: [
        [350, 10],
        [100, 150],
      ],
      armSpreadDegreesPerSecond: 10,
      maxArmSpreadDegrees: 45,
    }),
    "attacks[0]",
    CATALOG_IDS,
    new Set(),
  );
  if (attack.pattern.kind !== "ring")
    throw new Error("expected a validated ring pattern");
  expect(attack.pattern.perBurstAdvanceDegrees).toBe(15);
  expect(attack.pattern.gapSectorsDegrees).toEqual([
    [350, 10],
    [100, 150],
  ]);
  expect(attack.pattern.armSpreadDegreesPerSecond).toBe(10);
  expect(attack.pattern.maxArmSpreadDegrees).toBe(45);
});

test("validateAttack accepts overlapping gaps whose union is below a full circle", () => {
  expect(() =>
    validateAttack(
      ringAttack({
        gapSectorsDegrees: [
          [0, 200],
          [100, 300],
        ],
      }),
      "attacks[0]",
      CATALOG_IDS,
      new Set(),
    ),
  ).not.toThrow();
});

test("validateAttack accepts a maximum spread just below the first arm collision", () => {
  expect(() =>
    validateAttack(
      ringAttack({
        arms: 4,
        armSpreadDegreesPerSecond: 10,
        // Four arms first coincide at 360 / (4 * 3) = 30 degrees.
        maxArmSpreadDegrees: 29.9,
      }),
      "attacks[0]",
      CATALOG_IDS,
      new Set(),
    ),
  ).not.toThrow();
});

test.each([
  ["a nonfinite perBurstAdvanceDegrees", ringAttack({ perBurstAdvanceDegrees: Number.NaN })],
  ["a non-array gapSectorsDegrees", ringAttack({ gapSectorsDegrees: 5 })],
  ["a sector that is not a pair", ringAttack({ gapSectorsDegrees: [[0]] })],
  ["a three-element sector", ringAttack({ gapSectorsDegrees: [[0, 10, 20]] })],
  ["a nonfinite sector bound", ringAttack({ gapSectorsDegrees: [[0, Number.NaN]] })],
  ["a sector of 360 degrees", ringAttack({ gapSectorsDegrees: [[0, 360]] })],
  ["total gap coverage of 360 degrees", ringAttack({ gapSectorsDegrees: [[0, 180], [180, 360]] })],
  ["an arm spread rate without a maximum", ringAttack({ armSpreadDegreesPerSecond: 10 })],
  ["a nonfinite armSpreadDegreesPerSecond", ringAttack({ armSpreadDegreesPerSecond: Number.POSITIVE_INFINITY, maxArmSpreadDegrees: 45 })],
  ["a negative maxArmSpreadDegrees", ringAttack({ armSpreadDegreesPerSecond: 10, maxArmSpreadDegrees: -1 })],
  ["a nonfinite maxArmSpreadDegrees", ringAttack({ armSpreadDegreesPerSecond: 10, maxArmSpreadDegrees: Number.NaN })],
  ["an arm spread that collides two arms", ringAttack({ arms: 4, armSpreadDegreesPerSecond: 10, maxArmSpreadDegrees: 30 })],
] as const)("validateAttack rejects %s", (_name, bad) => {
  expect(() =>
    validateAttack(bad, "attacks[0]", CATALOG_IDS, new Set()),
  ).toThrow(RangeError);
});

const VALID_SPREAD_ATTACK = {
  id: "red-stinger-spread",
  projectile: "crystal-worm-child-shard",
  tuningSource: "trainer-authored",
  pattern: {
    kind: "spread",
    shots: 3,
    arcDegrees: 24,
    aim: "player",
    emitterRadiusTiles: 0.6,
  },
  cadence: {
    shotsPerBurst: 1,
    shotIntervalSeconds: 0.2,
    cooldownAfterLastShotSeconds: 1.4,
    initialDelaySeconds: 0,
  },
};

test("validateAttack accepts a valid player-aimed spread attack", () => {
  expect(() =>
    validateAttack(VALID_SPREAD_ATTACK, "attacks[0]", CATALOG_IDS, new Set()),
  ).not.toThrow();
});

test("validateAttack accepts a valid fixed-aimed spread attack", () => {
  const fixed = {
    ...VALID_SPREAD_ATTACK,
    pattern: {
      kind: "spread",
      shots: 3,
      arcDegrees: 24,
      aim: "fixed",
      fixedBearingDegrees: 90,
      emitterRadiusTiles: 0.6,
    },
  };
  expect(() =>
    validateAttack(fixed, "attacks[0]", CATALOG_IDS, new Set()),
  ).not.toThrow();
});

test.each([
  ["a zero shots count", { ...VALID_SPREAD_ATTACK, pattern: { ...VALID_SPREAD_ATTACK.pattern, shots: 0 } }],
  ["a fractional shots count", { ...VALID_SPREAD_ATTACK, pattern: { ...VALID_SPREAD_ATTACK.pattern, shots: 1.5 } }],
  ["an arcDegrees of 360", { ...VALID_SPREAD_ATTACK, pattern: { ...VALID_SPREAD_ATTACK.pattern, arcDegrees: 360 } }],
  ["a negative arcDegrees", { ...VALID_SPREAD_ATTACK, pattern: { ...VALID_SPREAD_ATTACK.pattern, arcDegrees: -1 } }],
  ["an unknown aim", { ...VALID_SPREAD_ATTACK, pattern: { ...VALID_SPREAD_ATTACK.pattern, aim: "homing" } }],
  ["fixedBearingDegrees present with aim player", { ...VALID_SPREAD_ATTACK, pattern: { ...VALID_SPREAD_ATTACK.pattern, fixedBearingDegrees: 90 } }],
  ["fixedBearingDegrees absent with aim fixed", { ...VALID_SPREAD_ATTACK, pattern: { kind: "spread", shots: 3, arcDegrees: 24, aim: "fixed", emitterRadiusTiles: 0.6 } }],
  ["a negative emitterRadiusTiles", { ...VALID_SPREAD_ATTACK, pattern: { ...VALID_SPREAD_ATTACK.pattern, emitterRadiusTiles: -1 } }],
] as const)("validateAttack rejects a spread with %s", (_name, bad) => {
  expect(() =>
    validateAttack(bad, "attacks[0]", CATALOG_IDS, new Set()),
  ).toThrow(RangeError);
});

test("the appearance catalog covers 22 families with 10 templates at 9.0 pixels per tile", () => {
  expect(AUTHORED_APPEARANCES.pixelsPerTile).toBe(9.0);
  expect(Object.keys(AUTHORED_APPEARANCES.appearances)).toHaveLength(22);
  expect(Object.keys(AUTHORED_APPEARANCES.templates)).toHaveLength(10);
});

test("sourceUpscale defaults to 1 when absent and is set on the three hive appearances", () => {
  for (const id of Object.keys(AUTHORED_APPEARANCES.appearances)) {
    const expected = id.startsWith("hive-") ? 4 : 1;
    expect(AUTHORED_APPEARANCES.appearances[id]!.sourceUpscale).toBe(expected);
  }
});

test.each([0, -1, 1.5, "4"])(
  "validateAppearances rejects a sourceUpscale of %p",
  (bad) => {
    const base = {
      pixelsPerTile: 9.0,
      templates: {
        "stinger-small": { widthPixels: 1, heightPixels: 1, rows: ["A"] },
        "stinger-large": { widthPixels: 1, heightPixels: 1, rows: ["."] },
        ball: { widthPixels: 1, heightPixels: 1, rows: ["."] },
        glaive: { widthPixels: 1, heightPixels: 1, rows: ["."] },
        "hive-shot": { widthPixels: 1, heightPixels: 1, rows: ["."] },
        "bee-shot": { widthPixels: 1, heightPixels: 1, rows: ["."] },
        "bomb-explosion": { frameOuterPixels: [3], borderPixels: 1 },
      },
      appearances: Object.fromEntries(
        [
          "red-stinger-small",
          "red-stinger-large",
          "yellow-stinger-small",
          "yellow-stinger-large",
          "blue-stinger-small",
          "blue-stinger-large",
          "red-ball",
          "yellow-ball",
          "blue-ball",
          "red-glaive",
          "yellow-glaive",
          "blue-glaive",
          "hive-spiral-shot",
          "hive-range-shot",
          "hive-shot",
          "bee-shot",
          "red-bomb",
          "white-bomb",
          "blue-bomb",
        ].map((id) => [
          id,
          {
            template: id.includes("bomb") ? "bomb-explosion" : "stinger-small",
            palette: { A: "#000000" },
            source: "test",
            ...(id === "red-stinger-small" ? { sourceUpscale: bad } : {}),
            ...(id.includes("bomb") ? { bodyColor: "#000000" } : {}),
          },
        ]),
      ),
    };
    expect(() => validateAppearances(base)).toThrow(RangeError);
  },
);

test("every Killer Bee Queen projectile names an appearance, and the Crystal Worm keeps its body", () => {
  const queenIds = Object.keys(AUTHORED_PROJECTILES).filter(
    (id) => id !== "crystal-worm-child-shard" && !id.startsWith("loom-"),
  );
  expect(queenIds).toHaveLength(44);
  for (const id of queenIds) {
    expect(AUTHORED_PROJECTILES[id]!.appearance).toBeDefined();
    expect(AUTHORED_PROJECTILES[id]!.body).toBeUndefined();
  }
  expect(AUTHORED_PROJECTILES["crystal-worm-child-shard"]!.appearance).toBeUndefined();
  expect(AUTHORED_PROJECTILES["crystal-worm-child-shard"]!.body).toEqual({
    shape: "shard-hexagon",
    widthTiles: 1.45,
    heightTiles: 0.65,
  });
});

test("validateAppearances rejects a grid that uses an undeclared palette letter", () => {
  const bad = {
    pixelsPerTile: 12.8,
    templates: {
      "stinger-small": { widthPixels: 1, heightPixels: 1, rows: ["B"] },
      "stinger-large": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      ball: { widthPixels: 1, heightPixels: 1, rows: ["."] },
      glaive: { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "hive-shot": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "bee-shot": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "bomb-explosion": { frameOuterPixels: [3], borderPixels: 1 },
      "loom-orb": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "loom-dart": { widthPixels: 1, heightPixels: 1, rows: ["."] },
      "loom-bolt": { widthPixels: 1, heightPixels: 1, rows: ["."] },
    },
    appearances: Object.fromEntries(
      [
        "loom-orb",
        "loom-dart",
        "loom-bolt",
        "red-stinger-small",
        "red-stinger-large",
        "yellow-stinger-small",
        "yellow-stinger-large",
        "blue-stinger-small",
        "blue-stinger-large",
        "red-ball",
        "yellow-ball",
        "blue-ball",
        "red-glaive",
        "yellow-glaive",
        "blue-glaive",
        "hive-spiral-shot",
        "hive-range-shot",
        "hive-shot",
        "bee-shot",
        "red-bomb",
        "white-bomb",
        "blue-bomb",
      ].map((id) => [
        id,
        {
          template: id.endsWith("bomb") || id.includes("bomb") ? "bomb-explosion" : "stinger-small",
          palette: { A: "#000000" },
          source: "test",
          ...(id.includes("bomb") ? { bodyColor: "#000000" } : {}),
        },
      ]),
    ),
  };
  expect(() => validateAppearances(bad)).toThrow(/missing colour B/);
});

const EXPECTED_APPEARANCE_BY_PROJECTILE: Readonly<Record<string, string>> = {
  "red-stinger-small": "red-stinger-small",
  "red-killer-bee-stinger": "red-stinger-small",
  "red-stinger-large-v1": "red-stinger-large",
  "red-stinger-large-v2": "red-stinger-large",
  "red-stinger-large-v3": "red-stinger-large",
  "beehemoth-red-stinger-large": "red-stinger-large",
  "yellow-stinger-small-v1": "yellow-stinger-small",
  "yellow-stinger-small-v2": "yellow-stinger-small",
  "yellow-killer-bee-stinger": "yellow-stinger-small",
  "yellow-stinger-large": "yellow-stinger-large",
  "beehemoth-yellow-stinger-large": "yellow-stinger-large",
  "blue-stinger-small-v1": "blue-stinger-small",
  "blue-stinger-small-v2": "blue-stinger-small",
  "blue-killer-bee-stinger": "blue-stinger-small",
  "blue-stinger-large": "blue-stinger-large",
  "beehemoth-blue-stinger-large": "blue-stinger-large",
  "red-ball": "red-ball",
  "beehemoth-red-ball": "red-ball",
  "nest-red-ball": "red-ball",
  "yellow-ball-v1": "yellow-ball",
  "yellow-ball-v2": "yellow-ball",
  "nest-yellow-ball": "yellow-ball",
  "blue-ball-v1": "blue-ball",
  "blue-ball-v2": "blue-ball",
  "blue-ball-v3": "blue-ball",
  "nest-blue-ball": "blue-ball",
  "red-glaive-v1": "red-glaive",
  "red-glaive-v2": "red-glaive",
  "yellow-glaive-v1": "yellow-glaive",
  "beehemoth-yellow-glaive": "yellow-glaive",
  "blue-glaive-v1": "blue-glaive",
  "beehemoth-blue-glaive": "blue-glaive",
  "hive-spiral-shot-v1": "hive-spiral-shot",
  "nest-hive-spiral-shot-red": "hive-spiral-shot",
  "hive-range-shot-v1": "hive-range-shot",
  "nest-hive-range-shot-blue": "hive-range-shot",
  "hive-shot-v1": "hive-shot",
  "nest-hive-shot-yellow": "hive-shot",
  "bee-shot": "bee-shot",
  "red-bomb-v1": "red-bomb",
  "red-bomb-v2": "red-bomb",
  "white-bomb-v1": "white-bomb",
  "white-bomb-v2": "white-bomb",
  "blue-bomb": "blue-bomb",
};

test.each(Object.entries(EXPECTED_APPEARANCE_BY_PROJECTILE))(
  "%s is linked to the %s appearance",
  (id, appearance) => {
    expect(AUTHORED_PROJECTILES[id]!.appearance).toBe(appearance);
  },
);

test("the appearance loader rejects malformed catalogs", () => {
  const clone = () =>
    JSON.parse(JSON.stringify(AUTHORED_APPEARANCES)) as Record<string, any>;
  const cases: [string, (catalog: Record<string, any>) => void][] = [
    [
      "an unknown template",
      (catalog) => {
        catalog.appearances["red-stinger-small"].template = "missing";
      },
    ],
    [
      "a row with the wrong width",
      (catalog) => {
        catalog.templates["stinger-small"].rows[0] = "AA";
      },
    ],
    [
      "an invalid palette colour",
      (catalog) => {
        catalog.appearances["red-stinger-small"].palette.A = "red";
      },
    ],
    [
      "an empty source",
      (catalog) => {
        catalog.appearances["red-stinger-small"].source = " ";
      },
    ],
    [
      "a missing family",
      (catalog) => {
        delete catalog.appearances["blue-bomb"];
      },
    ],
    [
      "a bomb without its fill colour",
      (catalog) => {
        delete catalog.appearances["red-bomb"].palette.B;
      },
    ],
  ];
  for (const [, mutate] of cases) {
    const catalog = clone();
    mutate(catalog);
    expect(() => validateAppearances(catalog)).toThrow(RangeError);
  }
});

test("validateProjectile requires a body, an appearance or both", () => {
  const withBoth = {
    ...VALID_PROJECTILE,
    appearance: "red-stinger-small",
  };
  const withNeither = { ...VALID_PROJECTILE };
  delete (withNeither as { body?: unknown }).body;
  expect(
    validateProjectile(withBoth, "test", TEST_STEP_SECONDS, new Set(["red-stinger-small"])).appearance,
  ).toBe("red-stinger-small");
  expect(() =>
    validateProjectile(withNeither, "test", TEST_STEP_SECONDS, new Set()),
  ).toThrow(/a body, an appearance or both/);
  const missingAppearance: Record<string, unknown> = {
    ...VALID_PROJECTILE,
    appearance: "missing",
  };
  delete missingAppearance.body;
  expect(() =>
    validateProjectile(
      missingAppearance,
      "test",
      TEST_STEP_SECONDS,
      new Set(["red-stinger-small"]),
    ),
  ).toThrow(/defined appearance/);
});

// Step 40.1: the encounter-level spawn placement is a rule union - the
// approved farthest-from-player ring (unchanged) or the new arena-center rule.
function minimalEncounterData(
  placement: unknown,
  weapon: unknown = { type: "sword", lengthTiles: 1.5, dpsHpPerSecond: 375 },
) {
  return {
    maxConcurrentMinions: 12,
    simulation: { fixedStepHz: 60, maxStepsPerUpdate: 8 },
    player: {
      spawnTiles: { x: 0, y: 0 },
      body: { shape: "beveled-octagon", widthTiles: 0.889, heightTiles: 0.889 },
      ...(weapon === null ? {} : { weapon }),
    },
    camera: {
      cssPixelsPerTile: 32,
      defaultZoom: 1,
      minZoom: 0.25,
      maxZoom: 3,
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

test("the shipped paladin weapon is a sword with 375 HP per second", () => {
  expect(AUTHORED_ENCOUNTER_DATA.player.weapon).toMatchObject({
    type: "sword",
    dpsHpPerSecond: 375,
  });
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

const MONSTER_FILE_TEXT = import.meta.glob("../data/enemies/*.json", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

test("every authored monster has one file named for its id, in canonical text", () => {
  const ids = Object.keys(AUTHORED_MONSTER_FILES);
  expect(ids).toHaveLength(Object.keys(AUTHORED_ARCHETYPES).length);
  expect(Object.keys(MONSTER_FILE_TEXT)).toHaveLength(ids.length);
  for (const id of ids) {
    const text = MONSTER_FILE_TEXT[`../data/enemies/${id}.json`];
    expect(text).toBe(
      `${JSON.stringify(AUTHORED_MONSTER_FILES[id], null, 2)}\n`,
    );
    expect(AUTHORED_ARCHETYPES[id]).toBeDefined();
  }
});

// Survivor-driven tests (plan V22 step 94.2). Each case breaks exactly one field
// of the shipped data and names the exact rejection, so a removed or loosened
// guard cannot hide behind a later, unrelated RangeError.
type Json = Record<string, any>;
const clone = <T>(value: T): T => structuredClone(value) as T;
const rejection = (path: string, reason: string) => `Authored data ${path} ${reason}`;

function encounterWith(edit: (data: Json) => void) {
  const data = clone(encounterData) as Json;
  edit(data);
  return () => validateEncounterData(data);
}

function arenasWith(edit: (nest: Json) => void) {
  const data = clone(arenaData) as Json;
  edit(data.arenas["nest-boss-room"]);
  return () => validateArenaMap(data);
}

function archetypesWith(edit: (files: Json) => void) {
  const files = clone(AUTHORED_MONSTER_FILES) as Json;
  edit(files);
  return () =>
    validateArchetypes({ archetypes: files }, new Set(Object.keys(AUTHORED_PROJECTILES)), 12);
}

const NEST = "enemies.archetypes.killer-bee-nest-red";
const QUEEN = "enemies.archetypes.killer-bee-queen";

test.each([
  [
    "a default zoom above the maximum",
    encounterWith((d) => (d.camera.defaultZoom = 3.5)),
    rejection("encounter.camera.defaultZoom", "must be within ordered zoom bounds"),
  ],
  [
    "a default zoom below the minimum",
    encounterWith((d) => (d.camera.defaultZoom = 0.2)),
    rejection("encounter.camera.defaultZoom", "must be within ordered zoom bounds"),
  ],
  [
    "no encounters",
    encounterWith((d) => (d.encounters = {})),
    rejection("encounter.encounters", "must define at least one encounter"),
  ],
  [
    "an unknown default encounter",
    encounterWith((d) => (d.defaultEncounter = "no-such-encounter")),
    rejection("encounter.defaultEncounter", "must name an encounter defined in encounter.encounters"),
  ],
  [
    "a spawn ring on the arena wall",
    encounterWith((d) => (d.encounters["crystal-worm"].spawns.placement.ringRadiusFraction = 1)),
    rejection("encounter.encounters.crystal-worm.spawns.placement.ringRadiusFraction", "must be inside the arena, below 1"),
  ],
  [
    "a non-object arena map",
    () => validateArenaMap({ arenas: [] }),
    rejection("arena.arenas", "must be an object of named arenas"),
  ],
  [
    "a non-object arena",
    () => validateArenaMap({ arenas: { x: 3 } }),
    rejection("arena.arenas.x", "must be an object"),
  ],
  [
    "an unknown arena kind",
    arenasWith((nest) => (nest.kind = "hexagon")),
    rejection("arena.arenas.nest-boss-room.kind", 'must be "circle" or "octagon"'),
  ],
  [
    "a zero-width octagon",
    arenasWith((nest) => (nest.flatHalfWidthTiles = 0)),
    rejection("arena.arenas.nest-boss-room.flatHalfWidthTiles", "must be a positive number of tiles"),
  ],
  [
    "hazards that are not an array",
    arenasWith((nest) => (nest.hazards = {})),
    rejection("arena.arenas.nest-boss-room.hazards", "must be an array of hazards"),
  ],
  [
    "a hazard that is not honey",
    arenasWith((nest) => (nest.hazards[0].kind = "lava")),
    rejection("arena.arenas.nest-boss-room.hazards[0].kind", 'must be "honey"'),
  ],
  [
    "an unknown hazard region shape",
    arenasWith((nest) => (nest.hazards[0].region.shape = "square")),
    rejection("arena.arenas.nest-boss-room.hazards[0].region.shape", 'must be "diamond" or "annulus"'),
  ],
  [
    "a negative annulus inner radius",
    arenasWith((nest) => (nest.hazards[1].region.innerRadiusTiles = -1)),
    rejection("arena.arenas.nest-boss-room.hazards[1].region.innerRadiusTiles", "must be nonnegative"),
  ],
  [
    // Corner-limited octagon: its inradius is cornerSum / sqrt 2 = 8.49 tiles,
    // below the 9.5-tile flats, so a 9-tile annulus leaves the floor.
    "an annulus wider than a corner-limited octagon's inradius",
    arenasWith((nest) => {
      nest.cornerSumTiles = 12;
      nest.hazards[1].region.outerRadiusTiles = 9;
    }),
    rejection("arena.arenas.nest-boss-room.hazards[1].region.outerRadiusTiles", "must not exceed the arena's own inradius"),
  ],
  [
    "more spawned minions than the encounter allows",
    archetypesWith((f) => (f["killer-bee-nest-red"].phases[0].spawns[0].count = 13)),
    rejection(`${NEST}.phases[0].spawns[0].count`, "must not exceed encounter.maxConcurrentMinions"),
  ],
  [
    "an unknown spawn placement",
    archetypesWith((f) => (f["killer-bee-nest-red"].phases[0].spawns[0].placement.kind = "corner")),
    rejection(`${NEST}.phases[0].spawns[0].placement.kind`, 'must be "ring-around-owner" or "arena-ring"'),
  ],
  [
    "an arena-ring spawn on the wall",
    archetypesWith((f) => (f["killer-bee-nest-red"].phases[0].spawns[0].placement = { kind: "arena-ring", ringRadiusFraction: 1 })),
    rejection(`${NEST}.phases[0].spawns[0].placement.ringRadiusFraction`, "must be inside the arena, below 1"),
  ],
  [
    "an empty offsets list",
    archetypesWith((f) => { f["killer-bee-nest-red"].phases[0].spawns[0].placement = { kind: "offsets-from-owner", instances: [] }; }),
    rejection(`${NEST}.phases[0].spawns[0].placement.instances`, "must be a non-empty array"),
  ],
  [
    "a non-finite offset",
    archetypesWith((f) => { f["killer-bee-nest-red"].phases[0].spawns[0].placement = { kind: "offsets-from-owner", instances: [{ offsetTiles: { x: null, y: 0 } }] }; f["killer-bee-nest-red"].phases[0].spawns[0].count = 1; }),
    rejection(`${NEST}.phases[0].spawns[0].placement.instances[0].offsetTiles.x`, "must be a finite number"),
  ],
  [
    "a non-finite heading",
    archetypesWith((f) => { f["killer-bee-nest-red"].phases[0].spawns[0].placement = { kind: "offsets-from-owner", instances: [{ offsetTiles: { x: 1, y: 0 }, headingDegrees: "up" }] }; f["killer-bee-nest-red"].phases[0].spawns[0].count = 1; }),
    rejection(`${NEST}.phases[0].spawns[0].placement.instances[0].headingDegrees`, "must be a finite number"),
  ],
  [
    "an offsets count that differs from its instances",
    archetypesWith((f) => { f["killer-bee-nest-red"].phases[0].spawns[0].placement = { kind: "offsets-from-owner", instances: [{ offsetTiles: { x: 1, y: 0 } }] }; f["killer-bee-nest-red"].phases[0].spawns[0].count = 2; }),
    rejection(`${NEST}.phases[0].spawns[0].count`, "must equal the number of placement instances"),
  ],
  [
    "spawns that are not an array",
    archetypesWith((f) => (f["killer-bee-nest-red"].phases[0].spawns = {})),
    rejection(`${NEST}.phases[0].spawns`, "must be an array of spawns"),
  ],
  [
    "an empty spawn list",
    archetypesWith((f) => (f["killer-bee-nest-red"].phases[0].spawns = [])),
    rejection(`${NEST}.phases[0].spawns`, "must define at least one spawn"),
  ],
  [
    "a spawn of an unknown archetype",
    archetypesWith((f) => (f["killer-bee-nest-red"].phases[0].spawns[0].archetype = "no-such-bee")),
    rejection(`${NEST}.phases[0].spawns`, "archetype must name an archetype defined in game/data/enemies/"),
  ],
  [
    "a spawn starting past the spawned archetype's phases",
    archetypesWith((f) => (f["killer-bee-nest-red"].phases[0].spawns[0].startPhaseIndex = 5)),
    rejection(`${NEST}.phases[0].spawns`, "startPhaseIndex must be within the spawned archetype's phase count"),
  ],
  [
    "phase attacks that are not an array",
    archetypesWith((f) => (f["killer-bee-queen"].phases[0].attacks = {})),
    rejection(`${QUEEN}.phases[0].attacks`, "must be an array of attacks"),
  ],
  [
    "a phase entering above full health",
    archetypesWith((f) => (f["killer-bee-queen"].phases[0].enterAtHpFraction = 1.5)),
    rejection(`${QUEEN}.phases[0].enterAtHpFraction`, "must be in the range (0, 1]"),
  ],
  [
    "a phase entering at zero health",
    archetypesWith((f) => (f["killer-bee-queen"].phases[1].enterAtHpFraction = 0)),
    rejection(`${QUEEN}.phases[1].enterAtHpFraction`, "must be in the range (0, 1]"),
  ],
  [
    "phases that are not an array",
    archetypesWith((f) => (f["killer-bee-queen"].phases = {})),
    rejection(`${QUEEN}.phases`, "must be an array of phases"),
  ],
  [
    "sub-phases that are not an array",
    archetypesWith((f) => (f["killer-bee-queen"].phases[0].subPhases = {})),
    rejection(`${QUEEN}.phases[0].subPhases`, "must be an array of sub-phases"),
  ],
  [
    "an empty sub-phase list",
    archetypesWith((f) => (f["killer-bee-queen"].phases[0].subPhases = [])),
    rejection(`${QUEEN}.phases[0].subPhases`, "must define at least one sub-phase"),
  ],
  [
    "sub-phase attacks that are not an array",
    archetypesWith((f) => (f["killer-bee-queen"].phases[0].subPhases[0].attacks = {})),
    rejection(`${QUEEN}.phases[0].subPhases[0].attacks`, "must be an array of attacks"),
  ],
  [
    "no archetypes",
    () => validateArchetypes({ archetypes: {} }, new Set(), 12),
    rejection("enemies.archetypes", "must define at least one archetype"),
  ],
] as const)("rejects %s with its exact message", (_name, load, message) => {
  expect(load).toThrow(message);
});

test.each([
  [{ kind: "move-to-point", target: "player", speedTilesPerSecond: 1 }, "m.target", 'must be "arena-center"'],
  [{ kind: "orbit", radiusTiles: 8, degreesPerSecond: 20, direction: "up", approachSpeedTilesPerSecond: 3 }, "m.direction", 'must be "cw" or "ccw"'],
  [{ kind: "orbit", radiusTiles: 8, degreesPerSecond: 200, direction: "cw", approachSpeedTilesPerSecond: 3 }, "m", "orbit tangential speed must stay below the Paladin's"],
  [{ kind: "teleport" }, "m.kind", 'must be "chase", "stationary", "move-to-point", "orbit" or "wander"'],
] as const)("validateMovement rejects %o at %s", (movement, path, reason) => {
  expect(() => validateMovement(movement, "m")).toThrow(rejection(path, reason));
});

test("validateMovement keeps each kind's authored values", () => {
  expect(validateMovement({ kind: "stationary" }, "m")).toEqual({ kind: "stationary" });
  expect(
    validateMovement({ kind: "orbit", radiusTiles: 8, degreesPerSecond: 20, direction: "ccw", approachSpeedTilesPerSecond: 3 }, "m"),
  ).toEqual({ kind: "orbit", radiusTiles: 8, degreesPerSecond: 20, direction: "ccw", approachSpeedTilesPerSecond: 3 });
  expect(validateMovement({ kind: "wander", speedTilesPerSecond: 2, retargetSeconds: 1.5, radiusTiles: 4 }, "m")).toEqual({
    kind: "wander",
    speedTilesPerSecond: 2,
    retargetSeconds: 1.5,
    radiusTiles: 4,
  });
});
