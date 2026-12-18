import { expect, test } from "vitest";
import { validateMovement } from "./validate/movement";
import {
  AUTHORED_MONSTER_FILES,
  AUTHORED_PROJECTILES,
} from "./data";
import { validateArchetypes } from "./validate/monster";
import {
  primaryArchetype,
  validateEncounterConfig,
  type EncounterConfig,
  type EnemyArchetype,
  type MovementSpec,
  type PhaseSpawnSpec,
  type PhaseSpec,
} from "./encounter";
import { SWARM_CONFIG } from "../../test/swarm-config";
import { phaseDossier } from "./phaseDossier";
import { monstersOfEncounter } from "../../research/monsterDraft";

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const QUEEN_SOURCE = (
  AUTHORED_MONSTER_FILES["killer-bee-queen"] as unknown as Json
).phases[0] as Json;
const SAMPLE_ATTACK = structuredClone(QUEEN_SOURCE.attacks[0]) as Json;

const authoredBasePhase = (): Json => ({
  ...structuredClone(QUEEN_SOURCE),
  attacks: [],
  subPhases: null,
  spawns: null,
});

const authoredSpawn = (extra: Json = {}): Json => ({
  archetype: "small-worker-bee",
  count: 1,
  despawnOnExit: true,
  startPhaseIndex: 0,
  placement: { kind: "ring-around-owner", radiusTiles: 2 },
  ...extra,
});

const authoredSubPhase = (spawns: Json[] | null = null): Json => ({
  id: "sub",
  durationSeconds: 1,
  telegraphSeconds: 0,
  invulnerableOnEnterSeconds: 0,
  movement: null,
  attacks: [],
  spawns,
});

function authoredPhases(phases: (base: Json) => Json[]): Json {
  const files = structuredClone(AUTHORED_MONSTER_FILES) as Json;
  const base = authoredBasePhase();
  files["killer-bee-queen"].phases = phases(base);
  delete files["killer-bee-queen"].spawnWaves;
  return validateArchetypes(
    { archetypes: files },
    new Set(Object.keys(AUTHORED_PROJECTILES)),
    9999,
  )["killer-bee-queen"];
}

const authoredTwoPhases = (
  second: Json,
  first: Json = {},
): readonly Json[] => {
  const built = authoredPhases((base) => [
    { ...base, ...first },
    { ...base, id: "second", enterAtHpFraction: 0.5, ...second },
  ]);
  return built.phases as readonly Json[];
};

const PRIMARY = primaryArchetype(SWARM_CONFIG);
const HAZARD: EnemyArchetype = {
  ...PRIMARY,
  id: "hazard",
  spawnTiles: { x: 0, y: 0 },
  selfHeal: undefined,
  health: { maxHealthHp: 100, progression: { kind: "none" } },
  phases: [
    {
      ...PRIMARY.phases[0],
      id: "hazard-phase",
      movement: { kind: "stationary" },
      attacks: [],
      spawns: null,
    },
  ],
};

function runtimeConfig(
  first: Partial<PhaseSpec>,
  second?: Partial<PhaseSpec>,
): EncounterConfig {
  const base = {
    ...PRIMARY.phases[0],
    attacks: [],
    subPhases: null,
    spawns: null,
    movement: { kind: "stationary" as const },
    exitAfterSeconds: null,
    exitAfterClockSeconds: undefined,
    exitWhenSpawnsDestroyed: undefined,
    variants: undefined,
    retireOnEnter: undefined,
    healPerLivingMinion: undefined,
    contactDamageHp: undefined,
    contactCooldownSeconds: undefined,
  };
  const phases: PhaseSpec[] = [
    { ...base, id: "first", enterAtHpFraction: 1, ...first },
    ...(second === undefined
      ? []
      : [{ ...base, id: "second", enterAtHpFraction: 0.5, ...second }]),
  ];
  return {
    ...SWARM_CONFIG,
    maxConcurrentMinions: 8,
    spawns: {
      ...SWARM_CONFIG.spawns,
      firstSpawnSeconds: 0,
      everySeconds: null,
      maxConcurrent: 1,
      placement: { rule: "arena-center" },
    },
    archetypes: {
      ...SWARM_CONFIG.archetypes,
      [PRIMARY.id]: {
        ...PRIMARY,
        selfHeal: undefined,
        spawnWaves: undefined,
        phases,
      },
      hazard: HAZARD,
    },
  };
}

const runtimeSpawn = (extra: Partial<PhaseSpawnSpec> = {}): PhaseSpawnSpec => ({
  archetypeId: "hazard",
  count: 1,
  despawnOnExit: true,
  startPhaseIndex: 0,
  placement: { kind: "ring-around-owner", radiusTiles: 2 },
  ...extra,
});

test("authored movement accepts chase stopWithinTiles and orbit center owner", () => {
  expect(
    validateMovement({ kind: "chase", speedTilesPerSecond: 2, stopWithinTiles: 0 }, "m"),
  ).toEqual({ kind: "chase", speedTilesPerSecond: 2, stopWithinTiles: 0 });
  expect(
    validateMovement(
      {
        kind: "orbit",
        radiusTiles: 2,
        degreesPerSecond: 30,
        direction: "cw",
        approachSpeedTilesPerSecond: 1,
        center: "owner",
      },
      "m",
    ),
  ).toMatchObject({ kind: "orbit", center: "owner" });
  for (const bad of [
    { kind: "chase", speedTilesPerSecond: 2, stopWithinTiles: -1 },
    { kind: "chase", speedTilesPerSecond: 2, stopWithinTiles: Number.NaN },
    { kind: "stationary", stopWithinTiles: 1 },
    {
      kind: "orbit",
      radiusTiles: 2,
      degreesPerSecond: 30,
      direction: "cw",
      approachSpeedTilesPerSecond: 1,
      center: "arena",
    },
    { kind: "chase", speedTilesPerSecond: 2, center: "owner" },
  ])
    expect(() => validateMovement(bad, "m")).toThrow(RangeError);
});

test("runtime movement validates the new fields and requires an owner for an owner-centered orbit", () => {
  const chase = (movement: MovementSpec) =>
    runtimeConfig({ movement });
  expect(() =>
    validateEncounterConfig(
      chase({ kind: "chase", speedTilesPerSecond: 1, stopWithinTiles: 0 }),
    ),
  ).not.toThrow();
  expect(() =>
    validateEncounterConfig(
      chase({ kind: "chase", speedTilesPerSecond: 1, stopWithinTiles: -0.1 }),
    ),
  ).toThrow(/stopWithinTiles/);
  const orbit = {
    kind: "orbit" as const,
    radiusTiles: 2,
    degreesPerSecond: 30,
    direction: "cw" as const,
    approachSpeedTilesPerSecond: 1,
    center: "owner" as const,
  };
  expect(() => validateEncounterConfig(chase(orbit))).toThrow(
    /orbit centered on its owner.*never spawned by an owner/,
  );
  const owned = runtimeConfig({
    spawns: [runtimeSpawn()],
  });
  const attached: EncounterConfig = {
    ...owned,
    archetypes: {
      ...owned.archetypes,
      hazard: {
        ...HAZARD,
        phases: [{ ...HAZARD.phases[0], movement: orbit }],
      },
    },
  };
  expect(() => validateEncounterConfig(attached)).not.toThrow();
  const badCenter = {
    ...orbit,
    center: "arena" as unknown as "owner",
  };
  expect(() =>
    validateEncounterConfig(
      runtimeConfig({ movement: badCenter as unknown as MovementSpec }),
    ),
  ).toThrow(/orbit center/);
});

test("authored phase spawns accept schedules, caps and random-cross placement; sub-phase schedules are rejected", () => {
  const scheduled = authoredTwoPhases({
    exitAfterSeconds: 2,
    spawns: [
      authoredSpawn({
        count: 4,
        firstSpawnSeconds: 0.5,
        everySeconds: 1,
        maxConcurrent: 2,
        placement: {
          kind: "random-cross-around-owner",
          minRadiusTiles: 1,
          maxRadiusTiles: 3,
        },
      }),
    ],
  });
  expect(scheduled[1].spawns[0]).toMatchObject({
    firstSpawnSeconds: 0.5,
    everySeconds: 1,
    maxConcurrent: 2,
    placement: { kind: "random-cross-around-owner", minRadiusTiles: 1, maxRadiusTiles: 3 },
  });
  const rejects = (spawn: Json) => () =>
    authoredTwoPhases({ spawns: [spawn] });
  expect(rejects(authoredSpawn({ firstSpawnSeconds: -1 }))).toThrow(/firstSpawnSeconds/);
  expect(rejects(authoredSpawn({ everySeconds: 0 }))).toThrow(/everySeconds/);
  expect(rejects(authoredSpawn({ maxConcurrent: 0 }))).toThrow(/maxConcurrent/);
  expect(rejects(authoredSpawn({ maxConcurrent: 1.5 }))).toThrow(/maxConcurrent/);
  expect(
    rejects(
      authoredSpawn({
        count: 3,
        placement: { kind: "random-cross-around-owner", minRadiusTiles: 1, maxRadiusTiles: 2 },
      }),
    ),
  ).toThrow(/count.*4/);
  expect(
    rejects(
      authoredSpawn({
        count: 4,
        placement: { kind: "random-cross-around-owner", minRadiusTiles: 2, maxRadiusTiles: 1 },
      }),
    ),
  ).toThrow(/maxRadiusTiles/);
  expect(
    rejects(
      authoredSpawn({
        count: 4,
        placement: { kind: "random-cross-around-owner", minRadiusTiles: -1, maxRadiusTiles: 1 },
      }),
    ),
  ).toThrow(/minRadiusTiles/);
  expect(() =>
    authoredPhases((base) => [
      { ...base },
      {
        ...base,
        id: "second",
        enterAtHpFraction: 0.5,
        subPhases: [
          authoredSubPhase([
            authoredSpawn({ everySeconds: 1 }),
          ]),
        ],
      },
    ]),
  ).toThrow(/phase-level spawn/);
});

test("runtime phase spawns enforce the same schedule, cap and placement rules", () => {
  const good = runtimeConfig({
    spawns: [
      runtimeSpawn({
        count: 4,
        firstSpawnSeconds: 0,
        everySeconds: 1,
        maxConcurrent: 2,
        placement: {
          kind: "random-cross-around-owner",
          minRadiusTiles: 1,
          maxRadiusTiles: 3,
        },
      }),
    ],
  });
  expect(() => validateEncounterConfig(good)).not.toThrow();
  const rejects = (spawn: Partial<PhaseSpawnSpec>) =>
    validateEncounterConfig(runtimeConfig({ spawns: [runtimeSpawn(spawn)] }));
  expect(() => rejects({ firstSpawnSeconds: -1 })).toThrow(/firstSpawnSeconds/);
  expect(() => rejects({ everySeconds: 0 })).toThrow(/everySeconds/);
  expect(() => rejects({ maxConcurrent: 0 })).toThrow(/maxConcurrent/);
  expect(() => rejects({ maxConcurrent: 2.5 })).toThrow(/maxConcurrent/);
  expect(() =>
    rejects({
      count: 3,
      placement: {
        kind: "random-cross-around-owner",
        minRadiusTiles: 1,
        maxRadiusTiles: 2,
      },
    }),
  ).toThrow(/count.*4/);
  expect(() =>
    rejects({
      count: 4,
      placement: {
        kind: "random-cross-around-owner",
        minRadiusTiles: 2,
        maxRadiusTiles: 1,
      },
    }),
  ).toThrow(/maxRadiusTiles/);
  const sub = runtimeConfig({
    subPhases: [
      {
        id: "sub",
        durationSeconds: 1,
        telegraphSeconds: 0,
        invulnerableOnEnterSeconds: 0,
        movement: null,
        attacks: [],
        spawns: [runtimeSpawn({ everySeconds: 1 })],
      },
    ],
  });
  expect(() => validateEncounterConfig(sub)).toThrow(/phase-level spawn/);
});

const VARIANTS = [
  { id: "blue", weight: 1, invulnerableOnEnterSeconds: 0, attacks: [], spawns: null },
  { id: "red", weight: 2, invulnerableOnEnterSeconds: 0.5, attacks: [], spawns: null },
];

test("authored variants are accepted only on a non-first phase without sub-phases", () => {
  const built = authoredTwoPhases({ variants: VARIANTS });
  expect(built[1].variants.map((variant: Json) => variant.id)).toEqual(["blue", "red"]);
  expect(() =>
    authoredPhases((base) => [
      { ...base, id: "first", enterAtHpFraction: 1, variants: VARIANTS },
    ]),
  ).toThrow(/non-first/);
  expect(() =>
    authoredPhases((base) => [
      { ...base },
      {
        ...base,
        id: "second",
        enterAtHpFraction: 0.5,
        variants: VARIANTS,
        subPhases: [authoredSubPhase()],
      },
    ]),
  ).toThrow(/subPhases/);
  const rejectsVariant = (variants: Json[]) => () =>
    authoredTwoPhases({ variants });
  expect(rejectsVariant([VARIANTS[0]])).toThrow(/at least two/);
  expect(rejectsVariant([VARIANTS[0], { ...VARIANTS[1], id: "blue" }])).toThrow(/unique/);
  expect(rejectsVariant([VARIANTS[0], { ...VARIANTS[1], weight: 0 }])).toThrow(/weight/);
  expect(rejectsVariant([VARIANTS[0], { ...VARIANTS[1], invulnerableOnEnterSeconds: -1 }])).toThrow(
    /invulnerableOnEnterSeconds/,
  );
  const duplicateAttack = structuredClone(SAMPLE_ATTACK);
  expect(
    rejectsVariant([
      {
        ...VARIANTS[0],
        attacks: [structuredClone(duplicateAttack), structuredClone(duplicateAttack)],
      },
      VARIANTS[1],
    ]),
  ).toThrow(/unique|attack/i);
});

test("runtime variants enforce count, unique ids, weights, invulnerability, attacks and first-phase/sub-phase rules", () => {
  const variants = [
    { id: "blue", weight: 1, invulnerableOnEnterSeconds: 0, attacks: [], spawns: null },
    { id: "red", weight: 2, invulnerableOnEnterSeconds: 0.5, attacks: [], spawns: null },
  ];
  expect(() =>
    validateEncounterConfig(runtimeConfig({}, { variants })),
  ).not.toThrow();
  expect(() =>
    validateEncounterConfig(runtimeConfig({ variants })),
  ).toThrow(/non-first/);
  expect(() =>
    validateEncounterConfig(
      runtimeConfig(
        {},
        {
          variants,
          subPhases: [
            {
              id: "sub",
              durationSeconds: 1,
              telegraphSeconds: 0,
              invulnerableOnEnterSeconds: 0,
              movement: null,
              attacks: [],
              spawns: null,
            },
          ],
        },
      ),
    ),
  ).toThrow(/subPhases/);
  const rejects = (bad: unknown) =>
    validateEncounterConfig(runtimeConfig({}, { variants: bad as never }));
  expect(() => rejects([variants[0]])).toThrow(/at least two/);
  expect(() => rejects([variants[0], { ...variants[1], id: "blue" }])).toThrow(/unique/);
  expect(() => rejects([variants[0], { ...variants[1], weight: 0 }])).toThrow(/weight/);
  expect(() =>
    rejects([variants[0], { ...variants[1], invulnerableOnEnterSeconds: -1 }]),
  ).toThrow(/invulnerableOnEnterSeconds/);
});

test("authored retireOnEnter and exitWhenSpawnsDestroyed object form validate strictly", () => {
  expect(authoredTwoPhases({ retireOnEnter: true })[1].retireOnEnter).toBe(true);
  expect(() => authoredTwoPhases({ retireOnEnter: false })).toThrow(/retireOnEnter/);
  expect(() => authoredTwoPhases({ retireOnEnter: "true" })).toThrow(/retireOnEnter/);
  const exit = authoredTwoPhases(
    {},
    {
      exitAfterSeconds: 5,
      spawns: [authoredSpawn()],
      exitWhenSpawnsDestroyed: { count: 2, delaySeconds: 0.5 },
    },
  );
  expect(exit[0].exitWhenSpawnsDestroyed).toEqual({ count: 2, delaySeconds: 0.5 });
  const rejectsExit = (value: Json) => () =>
    authoredTwoPhases(
      {},
      {
        exitAfterSeconds: 5,
        spawns: [authoredSpawn()],
        exitWhenSpawnsDestroyed: value,
      },
    );
  expect(rejectsExit({ count: 0, delaySeconds: 1 })).toThrow(/count/);
  expect(rejectsExit({ count: 1.5, delaySeconds: 1 })).toThrow(/count/);
  expect(rejectsExit({ count: 1, delaySeconds: -0.1 })).toThrow(/delaySeconds/);
  expect(rejectsExit({ count: 1 })).toThrow(/delaySeconds/);
});

test("runtime retireOnEnter and exitWhenSpawnsDestroyed object form validate strictly", () => {
  expect(() =>
    validateEncounterConfig(runtimeConfig({}, { retireOnEnter: true })),
  ).not.toThrow();
  expect(() =>
    validateEncounterConfig(
      runtimeConfig({}, { retireOnEnter: false as unknown as true }),
    ),
  ).toThrow(/retireOnEnter/);
  const exit = {
    exitAfterSeconds: 5,
    spawns: [runtimeSpawn()],
    exitWhenSpawnsDestroyed: { count: 1, delaySeconds: 0.5 },
  };
  expect(() =>
    validateEncounterConfig(runtimeConfig(exit, {})),
  ).not.toThrow();
  const rejects = (value: unknown) =>
    validateEncounterConfig(
      runtimeConfig({ ...exit, exitWhenSpawnsDestroyed: value as never }, {}),
    );
  expect(() => rejects({ count: 0, delaySeconds: 1 })).toThrow(/count/);
  expect(() => rejects({ count: 1.5, delaySeconds: 1 })).toThrow(/count/);
  expect(() => rejects({ count: 1, delaySeconds: -0.1 })).toThrow(/delaySeconds/);
  expect(() => rejects(false)).toThrow(/exitWhenSpawnsDestroyed/);
});

test("authored selfHeal and healPerLivingMinion validate amounts, fractions, ids and schedules", () => {
  // Edit the archetype selfHeal directly.
  const files = structuredClone(AUTHORED_MONSTER_FILES) as Json;
  const checkSelfHeal = (selfHeal: Json) => {
    const copy = structuredClone(files);
    copy["killer-bee-queen"].selfHeal = selfHeal;
    return () =>
      validateArchetypes(
        { archetypes: copy },
        new Set(Object.keys(AUTHORED_PROJECTILES)),
        9999,
      );
  };
  expect(
    checkSelfHeal({ amountHp: 10, atHpFractions: [0.75, 0.5, 0.25] }),
  ).not.toThrow();
  expect(checkSelfHeal({ amountHp: 0, atHpFractions: [0.5] })).toThrow(/amountHp/);
  expect(checkSelfHeal({ amountHp: 10, atHpFractions: [] })).toThrow(/atHpFractions/);
  expect(checkSelfHeal({ amountHp: 10, atHpFractions: [0] })).toThrow(/atHpFractions/);
  expect(checkSelfHeal({ amountHp: 10, atHpFractions: [1.1] })).toThrow(/atHpFractions/);
  expect(checkSelfHeal({ amountHp: 10, atHpFractions: [Number.NaN] })).toThrow(/atHpFractions/);

  const heal = (healPerLivingMinion: Json) => () =>
    authoredTwoPhases({ healPerLivingMinion });
  expect(
    heal({
      archetypeIds: ["small-worker-bee"],
      amountHp: 10,
      firstAfterSeconds: 0,
      everySeconds: 1,
    }),
  ).not.toThrow();
  expect(
    heal({
      archetypeIds: [],
      amountHp: 10,
      firstAfterSeconds: 0,
      everySeconds: 1,
    }),
  ).toThrow(/archetypeIds/);
  expect(
    heal({
      archetypeIds: ["small-worker-bee", "small-worker-bee"],
      amountHp: 10,
      firstAfterSeconds: 0,
      everySeconds: 1,
    }),
  ).toThrow(/repeat/);
  expect(
    heal({
      archetypeIds: ["not-a-real-enemy"],
      amountHp: 10,
      firstAfterSeconds: 0,
      everySeconds: 1,
    }),
  ).toThrow(/archetype/);
  expect(
    heal({
      archetypeIds: ["small-worker-bee"],
      amountHp: 0,
      firstAfterSeconds: 0,
      everySeconds: 1,
    }),
  ).toThrow(/amountHp/);
  expect(
    heal({
      archetypeIds: ["small-worker-bee"],
      amountHp: 10,
      firstAfterSeconds: -1,
      everySeconds: 1,
    }),
  ).toThrow(/firstAfterSeconds/);
  expect(
    heal({
      archetypeIds: ["small-worker-bee"],
      amountHp: 10,
      firstAfterSeconds: 0,
      everySeconds: 0,
    }),
  ).toThrow(/everySeconds/);
});

test("runtime selfHeal and healPerLivingMinion validate amounts, fractions, ids and schedules", () => {
  const withSelfHeal = (selfHeal: EnemyArchetype["selfHeal"]) => {
    const config = runtimeConfig({});
    return {
      ...config,
      archetypes: {
        ...config.archetypes,
        [PRIMARY.id]: { ...config.archetypes[PRIMARY.id], selfHeal },
      },
    };
  };
  expect(() =>
    validateEncounterConfig(
      withSelfHeal({ amountHp: 10, atHpFractions: [0.75, 0.5] }),
    ),
  ).not.toThrow();
  expect(() =>
    validateEncounterConfig(withSelfHeal({ amountHp: 0, atHpFractions: [0.5] })),
  ).toThrow(/amountHp/);
  expect(() =>
    validateEncounterConfig(withSelfHeal({ amountHp: 10, atHpFractions: [] })),
  ).toThrow(/atHpFractions/);
  expect(() =>
    validateEncounterConfig(withSelfHeal({ amountHp: 10, atHpFractions: [0] })),
  ).toThrow(/atHpFractions/);
  expect(() =>
    validateEncounterConfig(
      withSelfHeal({ amountHp: 10, atHpFractions: [1.1] }),
    ),
  ).toThrow(/atHpFractions/);

  const heal = (healPerLivingMinion: Partial<NonNullable<PhaseSpec["healPerLivingMinion"]>>) =>
    runtimeConfig(
      {},
      {
        healPerLivingMinion: {
          archetypeIds: ["hazard"],
          amountHp: 10,
          firstAfterSeconds: 0,
          everySeconds: 1,
          ...healPerLivingMinion,
        },
      },
    );
  expect(() => validateEncounterConfig(heal({}))).not.toThrow();
  expect(() => validateEncounterConfig(heal({ archetypeIds: [] }))).toThrow(/archetypeIds/);
  expect(() =>
    validateEncounterConfig(heal({ archetypeIds: ["hazard", "hazard"] })),
  ).toThrow(/repeat/);
  expect(() =>
    validateEncounterConfig(heal({ archetypeIds: ["nobody"] })),
  ).toThrow(/archetype/);
  expect(() => validateEncounterConfig(heal({ amountHp: 0 }))).toThrow(/amountHp/);
  expect(() =>
    validateEncounterConfig(heal({ firstAfterSeconds: -1 })),
  ).toThrow(/firstAfterSeconds/);
  expect(() => validateEncounterConfig(heal({ everySeconds: 0 }))).toThrow(/everySeconds/);
});

test("variant attacks and spawns reach the dossier, encounter monsters, owner checks and reachability", () => {
  const projectileId = Object.keys(SWARM_CONFIG.projectiles)[0]!;
  const variantAttack = {
    id: "variant-shot",
    projectileId,
    tuningSource: "test",
    pattern: {
      kind: "spread" as const,
      shots: 1,
      arcDegrees: 0,
      aim: "fixed" as const,
      fixedBearingDegrees: 0,
      emitterRadiusTiles: 0,
    },
    cadence: {
      shotsPerBurst: 1,
      shotIntervalSeconds: 0.1,
      cooldownAfterLastShotSeconds: 1,
      initialDelaySeconds: 0,
    },
  };
  const variants = [
    {
      id: "a",
      weight: 1,
      invulnerableOnEnterSeconds: 0,
      attacks: [variantAttack],
      spawns: [runtimeSpawn()],
    },
    {
      id: "b",
      weight: 1,
      invulnerableOnEnterSeconds: 0,
      attacks: [],
      spawns: null,
    },
  ];
  const config = runtimeConfig({}, { variants });
  expect(() => validateEncounterConfig(config)).not.toThrow();
  expect(phaseDossier(config, 1).projectiles.map((projectile) => projectile.id)).toContain(
    projectileId,
  );
  expect(phaseDossier(config, 1).minions).toContainEqual({
    archetypeId: "hazard",
    count: 1,
  });
  expect(monstersOfEncounter(config)).toContain("hazard");
  expect(() =>
    validateEncounterConfig({
      ...config,
      surviveZone: {
        archetype: "hazard",
        radiusTiles: 1,
        chargeSeconds: 1,
        maxChargeSeconds: 2,
        clockMultiplier: 2,
      },
    }),
  ).not.toThrow();
  const ownerAimed = {
    ...variantAttack,
    id: "owner-shot",
    pattern: {
      kind: "spread" as const,
      shots: 1,
      arcDegrees: 0,
      aim: "owner" as const,
      emitterRadiusTiles: 0,
    },
  };
  expect(() =>
    validateEncounterConfig(
      runtimeConfig(
        {},
        {
          variants: [
            { ...variants[0], attacks: [ownerAimed] },
            variants[1],
          ],
        },
      ),
    ),
  ).toThrow(/owner-aimed/);
});
