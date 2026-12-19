import { expect, test } from "vitest";
import { validateArchetypes } from "../data";
import { CATALOG_IDS, VALID_ATTACK } from "./test-support";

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

const GROUPED_ATTACK = (id: string) => ({
  ...VALID_ATTACK,
  id,
  cadence: undefined,
  marks: { bursts: [[0]], periodSeconds: 2.4 },
  volleyOrigins: { positionsTiles: [{ x: 1, y: 2 }], jitterTiles: 0, jitterSteps: 1, randomSets: [{ weight: 1, indices: [0] }], drawGroup: "corner" },
});
const SUB_PHASE = { id: "sub", durationSeconds: 1, telegraphSeconds: 0, invulnerableOnEnterSeconds: 0, attacks: [] };
const withPhase = (phase: object) =>
  validateArchetypes({ archetypes: { boss: { ...VALID_ARCHETYPE_SANS_HEALTH, phases: [{ ...VALID_PHASE, ...phase }] } } }, CATALOG_IDS, 8);

test("validateArchetypes checks the draw groups of a phase and of each sub-phase", () => {
  const pair = [GROUPED_ATTACK("a"), GROUPED_ATTACK("b")];
  const path = "enemies.archetypes.boss.phases[0]";
  expect(withPhase({ attacks: pair }).boss.phases[0].attacks).toHaveLength(2);
  expect(() => withPhase({ subPhases: [SUB_PHASE, { ...SUB_PHASE, attacks: pair }] })).not.toThrow();
  expect(() => withPhase({ attacks: [VALID_ATTACK, pair[0]] })).toThrow(`${path}.attacks[1].volleyOrigins.drawGroup "corner" is used by one attack only`);
  expect(() => withPhase({ subPhases: [SUB_PHASE, { ...SUB_PHASE, attacks: [pair[0]] }] })).toThrow(
    `${path}.subPhases[1].attacks[0].volleyOrigins.drawGroup "corner" is used by one attack only`,
  );
  expect(() => withPhase({ attacks: pair, subPhases: [{ ...SUB_PHASE, attacks: [GROUPED_ATTACK("c"), GROUPED_ATTACK("d")] }] })).toThrow(
    `${path}.subPhases[0].attacks[0].volleyOrigins.drawGroup "corner" is already used by the phase's own attacks`,
  );
});
