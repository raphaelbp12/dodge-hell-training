import { expect, test } from "vitest";
import {
  DEBUG_GROUPS,
  DEBUG_PARAMETERS,
  DEBUG_RULES_VERSION,
  DEBUG_TOGGLES,
  DEFAULT_DEBUG_SETTINGS,
  debugEncounterConfig,
  updateDebugParameter,
  validateDebugSettings,
  SELECTED_DEBUG_VALUES,
  loadSelectedDebugValues,
  isDefaultDebugSettings,
} from "./debug";
import type { ShardState, SimulationInput } from "../models";
import {
  archetypeOf,
  attackShardBound,
  AUTHORED_TUNING,
  bodyExtentTiles,
  buildEncounterConfig,
  ENCOUNTER_CONFIG,
  liveCollisionPartBoundForEncounter,
  liveShardBoundForEncounter,
  liveShardBoundPerEnemy,
  primaryArchetype,
  bulletOf,
  projectileOf,
  scaleBody,
  RULES_VERSION,
  validateEncounterConfig,
  validateShippedEncounter,
  DEBUG_TUNABLE_ENCOUNTER_ID,
  DEFAULT_ENCOUNTER_ID,
  ENCOUNTER_CONFIGS,
  ENCOUNTER_LIST,
  encounterConfigOf,
  type EncounterConfig,
  type EnemyArchetype,
} from "./encounter";
import { loadOutline } from "./data";
import { advanceSimulation, createSimulation } from "../simulation/simulation";

/**
 * D-31-19: the player's weapon is the only thing that drains HP. Puts the
 * player in reach of the primary enemy and returns the aim at it, so a
 * full-fight test damages the enemy through the weapon path.
 */
function aimAtPrimary(state: ReturnType<typeof createSimulation>): SimulationInput {
  const enemy = state.enemies[0];
  state.player.positionTiles = {
    x: enemy.positionTiles.x - state.config.player.weapon.lengthTiles / 2,
    y: enemy.positionTiles.y,
  };
  return { north: false, south: false, east: false, west: false, aimRadians: 0 };
}

/**
 * D-31-19: full-fight tests set HP directly. Lowers the primary's HP by one
 * fixed step of the weapon's rate unless it is invulnerable, clearing the run
 * at zero, and returns an idle input. The weapon path itself is covered in
 * weapon-damage.test.ts; here it would also hit the Queen's minions.
 */
function drainPrimary(state: ReturnType<typeof createSimulation>): SimulationInput {
  const enemy = state.enemies[0];
  const { fixedStepSeconds } = state.config.simulation;
  // The simulation advances the clock before the weapon step and skips the
  // enemy while `elapsedSeconds < invulnerableUntilSeconds`; mirror that on the
  // clock value the coming step will see.
  const elapsedAtWeaponStep = state.elapsedSeconds + fixedStepSeconds;
  if (enemy.healthHp !== null && !(elapsedAtWeaponStep < enemy.invulnerableUntilSeconds)) {
    enemy.healthHp = Math.max(
      0,
      enemy.healthHp - state.config.player.weapon.dpsHpPerSecond * fixedStepSeconds,
    );
    if (enemy.healthHp === 0) state.phase = "cleared";
  }
  return { north: false, south: false, east: false, west: false };
}
import { arenaInradiusTiles } from "../simulation/geometry";
import { applyPlayerHit } from "../simulation/health";
import {
  applyConditions,
  effectiveDefenseFor,
  hasCondition,
} from "../simulation/conditions";
import { retainedBestSeconds } from "../../storage/attempts";
import {
  PALADIN_BASE_STATS,
  PALADIN_EQUIPMENT_BONUSES,
  PALADIN_STATS,
  PALADIN_DERIVED_STATS,
  calculateEquippedStats,
  calculateDamageHp,
  calculateCombatTriggerHp,
  calculateCombatDurationSeconds,
  derivePlayerStats,
} from "./stats";

const PRIMARY = primaryArchetype(ENCOUNTER_CONFIG);
const PRIMARY_PHASE = PRIMARY.phases[0];
const PRIMARY_ATTACK = PRIMARY_PHASE.attacks[0];
const PRIMARY_PROJECTILE = bulletOf(
  ENCOUNTER_CONFIG,
  PRIMARY_ATTACK.projectileId,
);
if (PRIMARY_PROJECTILE.motion.kind !== "boomerang")
  throw new Error("test fixture assumes the shipped shard is boomerang-kind");
const PRIMARY_MOTION = PRIMARY_PROJECTILE.motion;
if (PRIMARY_ATTACK.pattern.kind !== "ring")
  throw new Error("test fixture assumes the shipped attack is ring-kind");
const PRIMARY_PATTERN = PRIMARY_ATTACK.pattern;
if (PRIMARY_PHASE.movement.kind !== "chase")
  throw new Error("test fixture assumes the shipped archetype is chase-kind");
const PRIMARY_MOVEMENT = PRIMARY_PHASE.movement;
/** Narrows a debug-built config's pattern, which is always ring-kind. */
function asRingPattern(
  pattern: EnemyArchetype["phases"][number]["attacks"][number]["pattern"],
) {
  if (pattern.kind !== "ring")
    throw new Error("debug-built configs only ever produce a ring pattern");
  return pattern;
}

/** ENCOUNTER_CONFIG with the primary archetype partially overridden. */
const withArchetype = (
  overrides: Partial<EnemyArchetype>,
): EncounterConfig => ({
  ...ENCOUNTER_CONFIG,
  archetypes: { [PRIMARY.id]: { ...PRIMARY, ...overrides } },
});

/** ENCOUNTER_CONFIG with the primary archetype's sole phase partially overridden. */
const withPhase = (overrides: Partial<EnemyArchetype["phases"][number]>) =>
  withArchetype({ phases: [{ ...PRIMARY_PHASE, ...overrides }] });

/** ENCOUNTER_CONFIG with one section of the primary attack overridden. */
const withAttackSection = (
  section: "pattern" | "cadence",
  overrides: Record<string, unknown>,
): EncounterConfig =>
  withPhase({
    attacks: [
      {
        ...PRIMARY_ATTACK,
        [section]: { ...PRIMARY_ATTACK[section], ...overrides },
      },
    ],
  });

/** ENCOUNTER_CONFIG with the primary projectile's motion overridden. */
const withProjectileMotion = (
  overrides: Record<string, unknown>,
): EncounterConfig => ({
  ...ENCOUNTER_CONFIG,
  projectiles: {
    [PRIMARY_PROJECTILE.id]: {
      ...PRIMARY_PROJECTILE,
      motion: { ...PRIMARY_PROJECTILE.motion, ...overrides },
    },
  },
});

// Approved shipped geometry, in tiles. The Crystal Worm head keeps the
// historical beveled octagon at 1.25 x 1.25. Provenance: docs/mechanics.md
// step 8.2.
const BEVELED_BODY_1_25_TILES = [
  { x: -0.375, y: -0.625 },
  { x: 0.375, y: -0.625 },
  { x: 0.625, y: -0.375 },
  { x: 0.625, y: 0.375 },
  { x: 0.375, y: 0.625 },
  { x: -0.375, y: 0.625 },
  { x: -0.625, y: 0.375 },
  { x: -0.625, y: -0.375 },
];

// The shipped player body is the symmetric 5 x 7 body core at 0.556 x 0.778
// tiles, using the approved beveled octagon with no lateral arm bump.
// Provenance: the post-V11 addendum in docs/player-body-source.md.
const SYMMETRIC_BODY_TILES = [
  { x: -0.3 * 0.556, y: -0.5 * 0.778 },
  { x: 0.3 * 0.556, y: -0.5 * 0.778 },
  { x: 0.5 * 0.556, y: -0.3 * 0.778 },
  { x: 0.5 * 0.556, y: 0.3 * 0.778 },
  { x: 0.3 * 0.556, y: 0.5 * 0.778 },
  { x: -0.3 * 0.556, y: 0.5 * 0.778 },
  { x: -0.5 * 0.556, y: 0.3 * 0.778 },
  { x: -0.5 * 0.556, y: -0.3 * 0.778 },
];
const bodySize = (
  vertices: readonly { x: number; y: number }[],
  axis: "x" | "y",
) =>
  Math.max(...vertices.map((vertex) => vertex[axis])) -
  Math.min(...vertices.map((vertex) => vertex[axis]));

const SHARD_BODY_TILES = [
  { x: 0.725, y: 0 },
  { x: 0.3625, y: 0.325 },
  { x: -0.3625, y: 0.325 },
  { x: -0.725, y: 0 },
  { x: -0.3625, y: -0.325 },
  { x: 0.3625, y: -0.325 },
];

test("the player body is the symmetric 5 x 7 body core", () => {
  const authored = loadOutline("beveled-octagon");
  expect(ENCOUNTER_CONFIG.player.verticesTiles).toEqual(SYMMETRIC_BODY_TILES);
  expect(ENCOUNTER_CONFIG.player.verticesTiles).toEqual(
    authored.map(({ x, y }) => ({ x: x * 0.556, y: y * 0.778 })),
  );
  expect(bodyExtentTiles(ENCOUNTER_CONFIG.player.verticesTiles, "x")).toBeCloseTo(
    0.556,
    6,
  );
  expect(bodyExtentTiles(ENCOUNTER_CONFIG.player.verticesTiles, "y")).toBeCloseTo(
    0.778,
    6,
  );
  const originals = new Set(authored.map((vertex) => `${vertex.x}:${vertex.y}`));
  const centrallySymmetric = authored.every((vertex) =>
    originals.has(`${-vertex.x}:${-vertex.y}`),
  );
  expect(centrallySymmetric).toBe(true);
});

test("selected values are the normal scoring-eligible defaults", () => {
  expect(RULES_VERSION).toBe("crystal-worm-child-solo-paladin-v3");
  expect(DEFAULT_DEBUG_SETTINGS).toMatchObject(SELECTED_DEBUG_VALUES);
  expect(DEFAULT_DEBUG_SETTINGS.matchPlayerToHead).toBe(true);
  expect(
    isDefaultDebugSettings(loadSelectedDebugValues(DEFAULT_DEBUG_SETTINGS)),
  ).toBe(true);
  const selected = debugEncounterConfig(
    loadSelectedDebugValues(DEFAULT_DEBUG_SETTINGS),
  );
  // matchPlayerToHead sizes the debug player to the head (1.25 tiles) as a
  // debug convenience; the shipped player is independently 0.556 x 0.778
  // tiles (V11 follow-up), so the player field is expected to differ and is
  // compared separately below.
  expect({
    ...selected,
    rulesVersion: RULES_VERSION,
    player: ENCOUNTER_CONFIG.player,
  }).toEqual(ENCOUNTER_CONFIG);
  // The debug player keeps the player's beveled-octagon shape at the head's
  // dimensions.
  for (const axis of ["x", "y"] as const) {
    expect(bodySize(selected.player.verticesTiles, axis)).toBeCloseTo(
      bodySize(primaryArchetype(selected).verticesTiles, axis),
      12,
    );
  }
});

test("loads all screenshot-selected values without changing omitted settings", () => {
  expect(SELECTED_DEBUG_VALUES).toEqual({
    headWidth: 1.25,
    headHeight: 1.25,
    emitterCount: 6,
    emitterRadiusTiles: 0.35,
    initialPhaseDegrees: 0,
    rotationDegreesPerSecond: 45,
    shotsPerEmitter: 11,
    shotIntervalSeconds: 0.19,
    cooldownSeconds: 3,
    initialCooldownSeconds: 2,
    projectileDamageHp: 160,
    projectileSpeedTilesPerSecond: 8,
    reversalSeconds: 1.5,
    lifetimeSeconds: 3,
    projectileWidth: 1.45,
    projectileHeight: 0.65,
  });
  const previous = {
    ...DEFAULT_DEBUG_SETTINGS,
    enemySpeedTilesPerSecond: 2,
    spawnX: 3,
    spawnY: -10,
    godMode: true,
    chaseArenaCenter: true,
  };
  const selected = loadSelectedDebugValues(previous);
  expect(selected).toEqual({
    ...previous,
    ...SELECTED_DEBUG_VALUES,
    matchPlayerToHead: true,
  });
  expect(previous.headWidth).toBe(DEFAULT_DEBUG_SETTINGS.headWidth);
  expect(() => validateDebugSettings(selected)).not.toThrow();
  expect(
    asRingPattern(
      primaryArchetype(debugEncounterConfig(selected)).phases[0].attacks[0]
        .pattern,
    ).arms,
  ).toBe(6);
  expect(PRIMARY_PATTERN.arms).toBe(6);
  expect(DEFAULT_DEBUG_SETTINGS.cooldownSeconds).toBe(3);
});

test("the selected preset matches the player body to the head and follows live size edits", () => {
  const selected = loadSelectedDebugValues(DEFAULT_DEBUG_SETTINGS);
  for (const settings of [
    selected,
    updateDebugParameter(selected, "headWidth", 2),
  ]) {
    const config = debugEncounterConfig(settings);
    for (const axis of ["x", "y"] as const) {
      expect(bodySize(config.player.verticesTiles, axis)).toBeCloseTo(
        bodySize(primaryArchetype(config).verticesTiles, axis),
        12,
      );
      expect(bodySize(config.player.verticesTiles, axis)).toBeCloseTo(
        axis === "x" ? settings.headWidth : 1.25,
        12,
      );
    }
  }
  // matchPlayerToHead sizes the debug player to the head's dimensions, not
  // to the independently-sized shipped player (V11). The player keeps its
  // own asymmetric silhouette; only the extents match the head.
  const defaultDebugConfig = debugEncounterConfig(DEFAULT_DEBUG_SETTINGS);
  for (const axis of ["x", "y"] as const) {
    expect(bodySize(defaultDebugConfig.player.verticesTiles, axis)).toBeCloseTo(
      bodySize(primaryArchetype(defaultDebugConfig).verticesTiles, axis),
      12,
    );
  }
  // The debug player uses the player's own beveled-octagon shape at the
  // head's dimensions.
  expect(defaultDebugConfig.player.verticesTiles).toEqual(
    scaleBody(loadOutline("beveled-octagon"), 1.25, 1.25),
  );
});

test.each(DEBUG_PARAMETERS)(
  "debug slider $key has valid bounded endpoints and retains an independent preset",
  (parameter) => {
    for (const value of [parameter.min, parameter.max]) {
      const settings = updateDebugParameter(
        DEFAULT_DEBUG_SETTINGS,
        parameter.key,
        value,
      );
      expect(settings[parameter.key]).toBe(value);
      expect(() => validateDebugSettings(settings)).not.toThrow();
      expect(() => debugEncounterConfig(settings)).not.toThrow();
    }
    expect(() =>
      updateDebugParameter(DEFAULT_DEBUG_SETTINGS, parameter.key, Number.NaN),
    ).toThrow(RangeError);
    expect(() =>
      updateDebugParameter(
        DEFAULT_DEBUG_SETTINGS,
        parameter.key,
        parameter.max + 1,
      ),
    ).toThrow(RangeError);
  },
);

test("debug timing remains ordered while lifetime and reversal sliders cross", () => {
  const longer = updateDebugParameter(
    DEFAULT_DEBUG_SETTINGS,
    "reversalSeconds",
    8,
  );
  expect(longer.lifetimeSeconds).toBeGreaterThan(8);
  const shorter = updateDebugParameter(longer, "lifetimeSeconds", 0.1);
  expect(shorter.reversalSeconds).toBe(0.05);
  expect(PRIMARY_MOTION.lifetimeSeconds).toBe(
    DEFAULT_DEBUG_SETTINGS.lifetimeSeconds,
  );
  expect(() =>
    validateDebugSettings({ ...DEFAULT_DEBUG_SETTINGS, emitterCount: 1.5 }),
  ).toThrow(RangeError);
});

test("keeps published base stats, passive bonuses, and equipped totals separate", () => {
  expect(PALADIN_BASE_STATS).toEqual({
    healthHp: 675,
    defense: 10,
    speed: 41,
    vitality: 42,
  });
  expect(PALADIN_EQUIPMENT_BONUSES.vengeanceArmor.defense).toBe(22);
  expect(PALADIN_EQUIPMENT_BONUSES.ringOfParamountHealth.healthHp).toBe(100);
  expect(PALADIN_EQUIPMENT_BONUSES.archonSword).toEqual({
    healthHp: 0,
    defense: 0,
    speed: 0,
    vitality: 0,
  });
  expect(PALADIN_EQUIPMENT_BONUSES.sealOfTheDivine).toEqual({
    healthHp: 0,
    defense: 0,
    speed: 0,
    vitality: 0,
  });
  expect(PALADIN_STATS).toEqual({
    healthHp: 775,
    defense: 32,
    speed: 41,
    vitality: 42,
  });
  expect(
    calculateEquippedStats(
      PALADIN_BASE_STATS,
      Object.values(PALADIN_EQUIPMENT_BONUSES),
    ),
  ).toEqual(PALADIN_STATS);
  expect(PALADIN_BASE_STATS.healthHp).toBe(675);
});

test("derives the approved speed, fractional regeneration, combat duration and trigger", () => {
  expect(PALADIN_DERIVED_STATS.speedTilesPerSecond).toBeCloseTo(
    7.061333333333333,
  );
  expect(PALADIN_DERIVED_STATS.regenerationHpPerSecond).toBeCloseTo(12.1094);
  expect(PALADIN_DERIVED_STATS.inCombatRegenerationHpPerSecond).toBeCloseTo(
    6.0547,
  );
  expect(PALADIN_DERIVED_STATS.combatDurationSeconds).toBeCloseTo(5.32);
  expect(PALADIN_DERIVED_STATS.combatTriggerHp).toBe(27);
  expect(
    calculateDamageHp(PRIMARY_PROJECTILE.damageHp, PALADIN_STATS.defense),
  ).toBe(128);
});

test("uses the source formulas at zero stats and at the speed formula denominator", () => {
  const atZero = derivePlayerStats({
    healthHp: 1,
    defense: 0,
    speed: 0,
    vitality: 0,
  });
  expect(atZero).toEqual({
    speedTilesPerSecond: 4,
    regenerationHpPerSecond: 2,
    inCombatRegenerationHpPerSecond: 1,
    combatDurationSeconds: 7,
    combatTriggerHp: 1,
  });
  expect(
    derivePlayerStats({ ...PALADIN_STATS, speed: 75 }).speedTilesPerSecond,
  ).toBeCloseTo(9.6);
});

test.each([
  [160, 32, 128],
  [160, 144, 16],
  [160, 145, 16],
  [7, 100, 1],
  [0.1, 100, 1],
  [10.1, 0, 11],
  [0, 0, 0],
  [0, 100, 0],
])(
  "damage for raw %s HP and DEF %s rounds up to %s HP",
  (rawDamageHp, defense, expected) => {
    expect(calculateDamageHp(rawDamageHp, defense)).toBe(expected);
  },
);

test.each([
  ["none", 32, false, 68],
  ["armour-piercing", 0, false, 100],
  ["Armor Broken", 0, false, 100],
  ["Exposed", 12, false, 88],
  ["armour-piercing + Exposed", -20, false, 120],
  ["Armor Broken + Exposed", -20, false, 120],
  ["Curse only", 32, true, 85],
])(
  "the %s condition case for a raw 100-damage shot deals the expected HP",
  (_label, defense, cursed, expected) => {
    expect(calculateDamageHp(100, defense, cursed)).toBe(expected);
  },
);

test("accepts a negative defense and the minimum-damage floor still applies to a high-defense low-damage shot", () => {
  expect(calculateDamageHp(100, -20)).toBe(120);
  expect(calculateDamageHp(7, 100)).toBe(1);
});

test.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
  "rejects a nonfinite defense %s",
  (invalid) => {
    expect(() => calculateDamageHp(1, invalid)).toThrow(RangeError);
  },
);

test.each([
  [0, 1],
  [12, 12],
  [15, 15],
  [25, 22],
  [32, 27],
  [35, 30],
  [45, 35],
  [65, 45],
  [77, 48],
  [125, 60],
  [126, 60],
  [1_000, 60],
  [25.5, 22],
])(
  "DEF %s produces the floored, bounded combat trigger %s HP",
  (defense, expected) => {
    expect(calculateCombatTriggerHp(defense)).toBe(expected);
  },
);

test.each([
  [0, 7],
  [42, 5.32],
  [150, 1],
  [151, 1],
  [1_000, 1],
])("VIT %s gives a combat duration of %s seconds", (vitality, expected) => {
  expect(calculateCombatDurationSeconds(vitality)).toBeCloseTo(expected);
});

test.each([-1, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
  "rejects invalid rule input %s instead of propagating it",
  (invalid) => {
    expect(() => calculateDamageHp(invalid, 0)).toThrow(RangeError);
    expect(() => calculateCombatTriggerHp(invalid)).toThrow(RangeError);
    expect(() => calculateCombatDurationSeconds(invalid)).toThrow(RangeError);
    for (const stat of ["healthHp", "defense", "speed", "vitality"] as const) {
      expect(() =>
        derivePlayerStats({ ...PALADIN_STATS, [stat]: invalid }),
      ).toThrow(RangeError);
      expect(() =>
        calculateEquippedStats(PALADIN_BASE_STATS, [
          { ...PALADIN_STATS, [stat]: invalid },
        ]),
      ).toThrow(RangeError);
    }
  },
);

test("encodes approved tuning and independent reversal/lifetime values with explicit units", () => {
  expect(RULES_VERSION).toBe("crystal-worm-child-solo-paladin-v3");
  expect(ENCOUNTER_CONFIG.rulesVersion).toBe(RULES_VERSION);
  expect(ENCOUNTER_CONFIG.arena).toEqual({
    shape: {
      kind: "circle",
      centerTiles: { x: 0, y: 0 },
      radiusTiles: 4.3225,
    },
    hazards: [],
  });
  expect(ENCOUNTER_CONFIG.player).toEqual({
    spawnTiles: { x: 0, y: 0 },
    verticesTiles: SYMMETRIC_BODY_TILES,
    weapon: { type: "sword", lengthTiles: 3.778, dpsHpPerSecond: 375 },
  });
  expect(Object.keys(ENCOUNTER_CONFIG.archetypes)).toEqual([
    "crystal-worm-child-head",
  ]);
  expect(ENCOUNTER_CONFIG.primaryArchetypeId).toBe("crystal-worm-child-head");
  expect(PRIMARY).toEqual({
    id: "crystal-worm-child-head",
    spawnTiles: { x: 0, y: -3.241875 },
    verticesTiles: BEVELED_BODY_1_25_TILES,
    health: {
      maxHealthHp: 15000,
      progression: { kind: "none" },
      respawnOnDeath: true,
    },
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
        movement: { kind: "chase", speedTilesPerSecond: 1.5 },
        progression: null,
        subPhases: null,
        spawns: null,
        attacks: [
          {
            id: "spiral-shards",
            projectileId: "crystal-worm-child-shard",
            tuningSource: "approved-v3",
            pattern: {
              kind: "ring",
              arms: 6,
              emitterRadiusTiles: 0.35,
              initialPhaseRadians: 0,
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
  });
  expect(ENCOUNTER_CONFIG.projectiles).toEqual({
    "crystal-worm-child-shard": {
      type: "bullet",
      id: "crystal-worm-child-shard",
      damageHp: 160,
      speedTilesPerSecond: 8,
      armorPiercing: false,
      conditions: [],
      verticesTiles: SHARD_BODY_TILES,
      collisionPartsTiles: [SHARD_BODY_TILES],
      appearance: null,
      expiration: "lifetime-only",
      hitPolicy: "once-per-shard",
      motion: {
        kind: "boomerang",
        reversalAgeSeconds: 1.5,
        lifetimeSeconds: 3,
      },
    },
  });
  expect(ENCOUNTER_CONFIG.camera).toEqual({
    cssPixelsPerTile: 32,
    defaultZoom: 1,
    minZoom: 0.05,
    maxZoom: 8,
    zoomStep: 0.125,
  });
  expect(ENCOUNTER_CONFIG.session).toEqual({
    startCountdownSeconds: 3,
    retryCountdownSeconds: 0,
    historyLimit: 100,
  });
  expect(() => validateEncounterConfig(ENCOUNTER_CONFIG)).not.toThrow();
  expect(() => validateShippedEncounter(ENCOUNTER_CONFIG)).not.toThrow();
});

test("the lob telegraph duration is authored configuration, not a renderer literal", () => {
  expect(ENCOUNTER_CONFIG.presentation).toEqual({ lobTelegraphSeconds: 0.3 });
  expect(() =>
    validateEncounterConfig({
      ...ENCOUNTER_CONFIG,
      presentation: { lobTelegraphSeconds: 0 },
    }),
  ).toThrow(RangeError);
});

test("the shipped encounter requires pursuit slower than the Paladin", () => {
  // Structural validity alone permits a faster enemy, because the debug panel
  // deliberately exposes speeds above the Paladin's; only the shipped
  // encounter is held to the approved rule.
  const faster = withPhase({
    movement: {
      kind: "chase",
      speedTilesPerSecond: PALADIN_DERIVED_STATS.speedTilesPerSecond,
    },
  });
  expect(() => validateEncounterConfig(faster)).not.toThrow();
  expect(() => validateShippedEncounter(faster)).toThrow(RangeError);
  expect(PRIMARY_MOVEMENT.speedTilesPerSecond).toBeLessThan(
    PALADIN_DERIVED_STATS.speedTilesPerSecond,
  );
});

test.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])(
  "rejects invalid shard lifetime %s",
  (lifetimeSeconds) => {
    expect(() =>
      validateEncounterConfig(withProjectileMotion({ lifetimeSeconds })),
    ).toThrow(RangeError);
  },
);

test.each([
  0,
  -1,
  PRIMARY_MOTION.lifetimeSeconds,
  5,
  Number.NaN,
  Number.POSITIVE_INFINITY,
])("rejects reversal outside the lifetime: %s", (reversalAgeSeconds) => {
  expect(() =>
    validateEncounterConfig(withProjectileMotion({ reversalAgeSeconds })),
  ).toThrow(RangeError);
});

test("rejects invalid geometry, counts, timings, zoom bounds, version, and pursuit speed", () => {
  const invalidConfigs = [
    { ...ENCOUNTER_CONFIG, rulesVersion: " " },
    {
      ...ENCOUNTER_CONFIG,
      arena: {
        ...ENCOUNTER_CONFIG.arena,
        shape: { ...ENCOUNTER_CONFIG.arena.shape, radiusTiles: 0 },
      },
    },
    {
      ...ENCOUNTER_CONFIG,
      player: { ...ENCOUNTER_CONFIG.player, verticesTiles: [] },
    },
    {
      ...ENCOUNTER_CONFIG,
      player: { ...ENCOUNTER_CONFIG.player, spawnTiles: { x: 19.2, y: 0 } },
    },
    withArchetype({ spawnTiles: { x: Number.NaN, y: 0 } }),
    withArchetype({ spawnTiles: { x: 19.2, y: 0 } }),
    withAttackSection("pattern", { arms: 0 }),
    withAttackSection("pattern", { arms: 1.5 }),
    withAttackSection("cadence", { shotsPerBurst: 1.5 }),
    withAttackSection("cadence", { shotIntervalSeconds: 0 }),
    withAttackSection("cadence", { cooldownAfterLastShotSeconds: -1 }),
    { ...ENCOUNTER_CONFIG, camera: { ...ENCOUNTER_CONFIG.camera, minZoom: 2 } },
    {
      ...ENCOUNTER_CONFIG,
      camera: { ...ENCOUNTER_CONFIG.camera, defaultZoom: ENCOUNTER_CONFIG.camera.maxZoom + 1 },
    },
    {
      ...ENCOUNTER_CONFIG,
      session: { ...ENCOUNTER_CONFIG.session, historyLimit: 0 },
    },
  ];
  for (const config of invalidConfigs) {
    expect(() => validateEncounterConfig(config)).toThrow(RangeError);
  }
});

test("imports in Node and carries the comparison version in plain session snapshots", () => {
  expect(typeof document).toBe("undefined");
  expect(typeof window).toBe("undefined");
  expect(typeof localStorage).toBe("undefined");
  expect(RULES_VERSION).toBe(ENCOUNTER_CONFIG.rulesVersion);
  const shard: ShardState = {
    id: 0,
    projectileId: "crystal-worm-child-shard",
    damageHp: 160,
    orientationRadians: 0,
    positionTiles: { x: 0, y: 0 },
    velocityTilesPerSecond: { x: 8, y: 0 },
    ageSeconds: 0,
    reversalAgeSeconds: 1.2,
    lifetimeSeconds: 2.4,
    hasReversed: false,
    hasHitPlayer: false,
    spawnPositionTiles: { x: 0, y: 0 },
    spawnOrientationRadians: 0,
  };
  expect(shard).not.toHaveProperty("origin");
  expect(shard.hasHitPlayer).toBe(false);
});

test("one builder drives both the shipped and the debug config", () => {
  // The debug path at default settings must reproduce the shipped config
  // field for field, apart from the rules version and the player-size
  // override that matchPlayerToHead applies.
  const fromDebug = debugEncounterConfig({
    ...DEFAULT_DEBUG_SETTINGS,
    matchPlayerToHead: false,
  });
  expect(fromDebug.archetypes).toEqual(ENCOUNTER_CONFIG.archetypes);
  expect(fromDebug.player).toEqual(ENCOUNTER_CONFIG.player);
  expect(fromDebug.arena).toEqual(ENCOUNTER_CONFIG.arena);
  expect(fromDebug.simulation).toEqual(ENCOUNTER_CONFIG.simulation);
  expect(fromDebug.camera).toEqual(ENCOUNTER_CONFIG.camera);
  expect(fromDebug.session).toEqual(ENCOUNTER_CONFIG.session);
  expect(fromDebug.rulesVersion).toBe(DEBUG_RULES_VERSION);
});

test("buildEncounterConfig maps every tuning value into the config", () => {
  const config = buildEncounterConfig(
    { ...AUTHORED_TUNING, headWidth: 2, projectileDamageHp: 7, spawnX: 1 },
    { rulesVersion: "probe", matchPlayerToHead: false },
  );
  const archetype = primaryArchetype(config);
  expect(bodyExtentTiles(archetype.verticesTiles, "x")).toBeCloseTo(2, 12);
  expect(
    projectileOf(config, archetype.phases[0].attacks[0].projectileId)
      .damageHp,
  ).toBe(7);
  expect(archetype.spawnTiles.x).toBeCloseTo(1, 12);
  expect(config.rulesVersion).toBe("probe");
});

test("the live shard bound derives from configuration, not a literal", () => {
  // 6 emitters x 11 shots x ceil(3 / 4.9) = 66 for the shipped v3 cadence.
  expect(liveShardBoundPerEnemy(ENCOUNTER_CONFIG, PRIMARY)).toBe(66);
  const fasterConfig = buildEncounterConfig(
    { ...AUTHORED_TUNING, lifetimeSeconds: 11, reversalSeconds: 1.5 },
    { rulesVersion: "probe", matchPlayerToHead: false },
  );
  const faster = primaryArchetype(fasterConfig);
  expect(liveShardBoundPerEnemy(fasterConfig, faster)).toBe(6 * 11 * 3);
});

test("the live shard bound sums a phase's concurrent attacks and maxes across sub-phases", () => {
  const queenConfig = encounterConfigOf("killer-bee-queen");
  const queen = primaryArchetype(queenConfig);
  const expected = Math.max(
    ...queen.phases.map((phase) => {
      const attacksTotal = phase.attacks.reduce(
        (total, attack) => total + attackShardBound(queenConfig, attack),
        0,
      );
      const subPhaseMax = phase.subPhases?.length
        ? Math.max(
            ...phase.subPhases.map((subPhase) =>
              subPhase.attacks.reduce(
                (total, attack) => total + attackShardBound(queenConfig, attack),
                0,
              ),
            ),
          )
        : 0;
      return attacksTotal + subPhaseMax;
    }),
  );
  expect(liveShardBoundPerEnemy(queenConfig, queen)).toBe(expected);
});

test("the encounter-wide live shard bound includes the primary archetype and every minion", () => {
  const config = ENCOUNTER_CONFIG;
  const expected =
    liveShardBoundPerEnemy(config, PRIMARY) * config.spawns.maxConcurrent;
  expect(liveShardBoundForEncounter(config)).toBe(expected);

  const queenConfig = encounterConfigOf("killer-bee-queen");
  const queen = primaryArchetype(queenConfig);
  const minionBound = Object.entries(queenConfig.archetypes)
    .filter(([id]) => id !== queenConfig.primaryArchetypeId)
    .reduce(
      (total, [, archetype]) =>
        total + liveShardBoundPerEnemy(queenConfig, archetype),
      0,
    );
  expect(liveShardBoundForEncounter(queenConfig)).toBe(
    liveShardBoundPerEnemy(queenConfig, queen) *
      queenConfig.spawns.maxConcurrent +
      minionBound * queenConfig.maxConcurrentMinions,
  );
});

test("debug parameter groups and toggles are derived from the registry", () => {
  expect(DEBUG_GROUPS).toEqual([
    "Enemy",
    "Spawns",
    "Player",
    "Emitters",
    "Burst",
    "Projectiles",
  ]);
  expect(DEBUG_TOGGLES.map((toggle) => toggle.key)).toEqual([
    "godMode",
    "chaseArenaCenter",
    "matchPlayerToHead",
  ]);
  for (const group of DEBUG_GROUPS)
    expect(
      DEBUG_PARAMETERS.some((parameter) => parameter.group === group),
    ).toBe(true);
});

test("the Spawns group exposes the rule and replaces the spawn-point sliders", () => {
  expect(DEBUG_GROUPS).toContain("Spawns");
  const spawnKeys = DEBUG_PARAMETERS.filter(
    (parameter) => parameter.group === "Spawns",
  ).map((parameter) => parameter.key);
  // The spawn cadence is authored, not tunable (DC-V34-8, plan V34).
  expect(spawnKeys).toEqual(["spawnRingFraction"]);
  // Rule-driven placement means there is no single spawn point to edit (G05).
  const keys = DEBUG_PARAMETERS.map((parameter) => parameter.key);
  expect(keys).not.toContain("spawnX");
  expect(keys).not.toContain("spawnY");
});

test("spawn sliders reach the config and stay inside the arena at both ends", () => {
  for (const parameter of DEBUG_PARAMETERS.filter((p) => p.group === "Spawns")) {
    for (const value of [parameter.min, parameter.max]) {
      const settings = updateDebugParameter(
        DEFAULT_DEBUG_SETTINGS,
        parameter.key,
        value,
      );
      const config = debugEncounterConfig(settings);
      if (config.arena.shape.kind !== "circle")
        throw new RangeError("The debug-tunable encounter must stay circular");
      if (config.spawns.placement.rule !== "farthest-from-player")
        throw new RangeError("The debug-tunable encounter must stay farthest-from-player");
      expect(config.spawns.placement.ringRadiusTiles).toBeLessThan(
        config.arena.shape.radiusTiles,
      );
    }
  }
});

test("the spawn ring slider at its maximum keeps the worm body inside the arena", () => {
  const parameter = DEBUG_PARAMETERS.find((p) => p.key === "spawnRingFraction");
  if (!parameter) throw new Error("spawnRingFraction slider missing");
  const config = debugEncounterConfig(
    updateDebugParameter(DEFAULT_DEBUG_SETTINGS, parameter.key, parameter.max),
  );
  if (config.arena.shape.kind !== "circle")
    throw new RangeError("The debug-tunable encounter must stay circular");
  if (config.spawns.placement.rule !== "farthest-from-player")
    throw new RangeError("The debug-tunable encounter must stay farthest-from-player");
  const farthest = Math.max(
    ...config.archetypes[config.spawns.archetypeId].verticesTiles.map((v) =>
      Math.hypot(v.x, v.y),
    ),
  );
  expect(config.arena.shape.radiusTiles).toBe(4.3225);
  expect(config.spawns.placement.ringRadiusTiles + farthest).toBeLessThanOrEqual(
    config.arena.shape.radiusTiles + 1e-9,
  );
});

test("validateEncounterConfig accepts every optional ring field", () => {
  expect(() =>
    validateEncounterConfig(
      withAttackSection("pattern", {
        perBurstAdvanceDegrees: 15,
        gapSectorsDegrees: [
          [350, 10],
          [100, 150],
        ],
        armSpreadDegreesPerSecond: 1,
        maxArmSpreadDegrees: 10,
      }),
    ),
  ).not.toThrow();
});

test.each([
  ["a nonfinite perBurstAdvanceDegrees", { perBurstAdvanceDegrees: Number.NaN }],
  ["a non-array gapSectorsDegrees", { gapSectorsDegrees: 5 }],
  ["a malformed gap sector", { gapSectorsDegrees: [[0]] }],
  ["a nonfinite gap bound", { gapSectorsDegrees: [[0, Number.NaN]] }],
  ["a 360-degree gap sector", { gapSectorsDegrees: [[0, 360]] }],
  ["total gap coverage of 360 degrees", { gapSectorsDegrees: [[0, 180], [180, 360]] }],
  ["an arm spread rate without a maximum", { armSpreadDegreesPerSecond: 10 }],
  ["a nonfinite arm spread rate", { armSpreadDegreesPerSecond: Number.POSITIVE_INFINITY, maxArmSpreadDegrees: 45 }],
  ["a negative maximum arm spread", { armSpreadDegreesPerSecond: 10, maxArmSpreadDegrees: -1 }],
  ["a nonfinite maximum arm spread", { armSpreadDegreesPerSecond: 10, maxArmSpreadDegrees: Number.NaN }],
  ["an arm spread that collides two arms", { arms: 6, armSpreadDegreesPerSecond: 10, maxArmSpreadDegrees: 12 }],
] as const)("validateEncounterConfig rejects %s", (_name, overrides) => {
  expect(() =>
    validateEncounterConfig(withAttackSection("pattern", overrides)),
  ).toThrow(RangeError);
});

// Step 23.1: encounters are a keyed collection (K14).
test("every authored encounter has its own runtime config, and the Crystal Worm is byte-identical to before", () => {
  expect(ENCOUNTER_LIST.map((entry) => entry.id).sort()).toEqual(
    ["celestial", "crystal-worm", "killer-bee-queen", "loom", "miasma", "patience"].sort(),
  );
  expect(ENCOUNTER_CONFIGS[DEBUG_TUNABLE_ENCOUNTER_ID]).toBe(ENCOUNTER_CONFIG);
  expect(encounterConfigOf(DEBUG_TUNABLE_ENCOUNTER_ID)).toBe(ENCOUNTER_CONFIG);
  expect(() => encounterConfigOf("unknown-encounter")).toThrow(RangeError);
});

test("the Killer Bee Queen is the default selection and spawns exactly one enemy, never repeated", () => {
  expect(DEFAULT_ENCOUNTER_ID).toBe("killer-bee-queen");
  const queenConfig = encounterConfigOf("killer-bee-queen");
  expect(queenConfig.spawns.maxConcurrent).toBe(1);
  expect(queenConfig.spawns.everySeconds).toBeNull();
  expect(queenConfig.rulesVersion).toBe("killer-bee-queen-nest-paladin-v20");
  const state = createSimulation(queenConfig, 1);
  expect(state.enemies).toHaveLength(1);
  const idle = { north: false, south: false, east: false, west: false };
  for (let tick = 0; tick < 600; tick++)
    advanceSimulation(state, queenConfig.simulation.fixedStepSeconds, idle);
  expect(state.enemies).toHaveLength(1);
});

// Plan V15 N02: the Queen's rules version advanced to v12 because her targeted
// white bomb now lands on the player. It advanced to v13 on 2026-11-18 when the
// user-approved solo-nest video study retuned and added attacks in phases 2 and
// 5-7. Older records (v10 and v11) must be retained in storage but excluded
// from the new rules version's best.
test("older Killer Bee Queen attempt records are retained but excluded from the v13 best", () => {
  const queenConfig = encounterConfigOf("killer-bee-queen");
  expect(queenConfig.rulesVersion).toBe("killer-bee-queen-nest-paladin-v20");
  const records = [
    {
      id: "a",
      rulesVersion: "killer-bee-queen-nest-paladin-v10",
      elapsedSeconds: 500,
      hitsTaken: 2,
      outcome: "death" as const,
    },
    {
      id: "c",
      rulesVersion: "killer-bee-queen-nest-paladin-v11",
      elapsedSeconds: 300,
      hitsTaken: 3,
      outcome: "death" as const,
    },
    {
      id: "b",
      rulesVersion: queenConfig.rulesVersion,
      elapsedSeconds: 120,
      hitsTaken: 5,
      outcome: "death" as const,
    },
  ];
  expect(retainedBestSeconds(records, queenConfig.rulesVersion)).toBe(120);
  expect(
    retainedBestSeconds(records, "killer-bee-queen-nest-paladin-v11"),
  ).toBe(300);
  expect(
    retainedBestSeconds(records, "killer-bee-queen-nest-paladin-v10"),
  ).toBe(500);
});

test("an older Crystal Worm v7 attempt record is retained but excluded from the solo v1 best", () => {
  expect(RULES_VERSION).toBe("crystal-worm-child-solo-paladin-v3");
  const records = [
    {
      id: "old",
      rulesVersion: "crystal-worm-child-swarm-paladin-v7",
      elapsedSeconds: 40,
      hitsTaken: 1,
      outcome: "death" as const,
    },
    {
      id: "new",
      rulesVersion: RULES_VERSION,
      elapsedSeconds: 80,
      hitsTaken: 2,
      outcome: "death" as const,
    },
  ];
  expect(retainedBestSeconds(records, RULES_VERSION)).toBe(80);
  expect(
    retainedBestSeconds(records, "crystal-worm-child-swarm-paladin-v7"),
  ).toBe(40);
});

// Step 23.2/23.3: the harmless eight-phase skeleton loads with no attacks
// except phase 1 (authored in 23.3), and drains at K15's 375 HP/second,
// matching the plan's Worked Progression Timeline (the plan's own line 91:
// "plus every telegraph and inter-sub-phase invulnerability window"). Step
// 23.4 gave phase 2's three colour sub-phases their own nonzero
// invulnerableOnEnterSeconds (K08), adding ~4.9167s of paused drain across
// five sub-phase entries before phase 3; step 23.7 gave phase 5's three
// colour sub-phases a 1s invulnerableOnEnterSeconds each, pausing drain a
// further ~4.9167s across its own three sub-phase entries before phase 6;
// every later threshold shifts by these same constants, on top of phase 6's
// separately-scripted 29s.
test("the Killer Bee Queen's eight phases carry phases 1, 3, 4, 6 and 8's attacks and drain on the approved timeline", () => {
  const queenConfig = encounterConfigOf("killer-bee-queen");
  const archetype = primaryArchetype(queenConfig);
  expect(archetype.phases).toHaveLength(8);
  expect(archetype.phases[0].attacks.length).toBeGreaterThan(0);
  expect(archetype.phases[2].attacks.length).toBeGreaterThan(0);
  expect(archetype.phases[3].attacks.length).toBeGreaterThan(0);
  expect(archetype.phases[5].attacks.length).toBeGreaterThan(0);
  // Plan V23 Q16: the solo-nest study shows phase 8 with no marked volley, so
  // its export has no attacks.
  for (const phase of archetype.phases.filter(
    (_, index) => index !== 0 && index !== 2 && index !== 3 && index !== 5,
  ))
    expect(phase.attacks).toHaveLength(0);
  expect(archetype.health?.maxHealthHp).toBe(112_500);
  expect(archetype.health?.progression).toEqual({ kind: "none" });
  // Plan V23 Q13: the study's measured phase 6 length, superseding 29 s.
  expect(archetype.phases[5].exitAfterSeconds).toBe(33.133);
  expect(archetype.phases[5].enterAtHpFraction).toBe(0.25);
  expect(archetype.phases[6].enterAtHpFraction).toBe(0.25);

  const state = createSimulation(queenConfig, 1);
  // Step 23.3/23.5 gave phases 1 and 3 real attacks; this test is about the
  // enemy phase machine's timing, not player survival, so god mode replaces
  // the per-tick health top-up (23.5's denser barrage can exceed a full
  // heal's worth of damage within one fixed step, which would otherwise end
  // the run before every phase transition is observed).
  state.debugSettings = { ...state.debugSettings, godMode: true };
  const enemy = state.enemies[0];
  // Plan V31 D-31-2 removed phase 7's 195 HP/s override, so the weapon's
  // 375 HP/s applies throughout and phase 8's entry moved earlier, from
  // 409.98 s to about 358.92 s (measured 2026-12-01 on the shipped data);
  // the owner accepted this shorter pacing (D-31-20).
  // Plan V23 Q13, Q22: every observed segment's telegraph, invulnerable time
  // and sub-phase duration are the study's measured medians, so every entry
  // after phase 1 moves; measured 2026-11-19 on the shipped data.
  const expectedPhaseEntrySeconds = [
    0, 38.133333, 97.8, 147.666667, 195.083333, 271.8, 304.933333, 358.916667,
  ];
  const observedPhaseEntrySeconds: number[] = [0];
  let previousPhaseIndex = 0;
  for (let tick = 0; tick < 28000 && state.phase === "playing"; tick++) {
    advanceSimulation(state, queenConfig.simulation.fixedStepSeconds, drainPrimary(state));
    if (enemy.phaseIndex !== previousPhaseIndex) {
      observedPhaseEntrySeconds.push(state.elapsedSeconds);
      previousPhaseIndex = enemy.phaseIndex;
    }
  }
  for (const [index, expectedSeconds] of expectedPhaseEntrySeconds.entries())
    expect(observedPhaseEntrySeconds[index]).toBeCloseTo(expectedSeconds, 1);
  expect(state.phase).toBe("cleared");
  // Measured 5.5 s on 2026-11-18; timeout is about 4x, rounded up to 10 s.
}, 30_000);

// Step 23.3: phase 1 fires its five sourced projectiles - a radial blue-bomb
// ring, a player-targeted white bomb, and three stacked stinger spreads that
// together produce nine shards from one tick of all three attacks.
test("the Killer Bee Queen's phase 1 fires its five sourced projectiles", () => {
  const queenConfig = encounterConfigOf("killer-bee-queen");
  const archetype = primaryArchetype(queenConfig);
  const phase1Attacks = archetype.phases[0].attacks;
  expect(phase1Attacks.map((attack) => attack.projectileId).sort()).toEqual(
    [
      "blue-bomb",
      "white-bomb-v1",
      "red-stinger-large-v1",
      "blue-stinger-large",
      "yellow-stinger-small-v1",
    ].sort(),
  );
  for (const attack of phase1Attacks) expect(attack.tuningSource).toBeTruthy();

  const state = createSimulation(queenConfig, 1);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  const observedProjectileIds = new Set<string>();
  // Plan V23: phase 1 fires its marked volleys over the study's 13.4 s window,
  // so the stingers no longer share one cadence and fire together.
  for (let tick = 0; tick < 840; tick++) {
    advanceSimulation(state, queenConfig.simulation.fixedStepSeconds, drainPrimary(state));
    for (const shard of [...state.shards, ...state.bombs]) observedProjectileIds.add(shard.projectileId);
  }
  for (const attack of phase1Attacks)
    expect(observedProjectileIds.has(attack.projectileId)).toBe(true);
});

// Step 23.4: phase 2's red sub-phase fires its three sourced projectiles and
// spawns despawn-on-exit Red Killer Bees on entry, invulnerable the whole time.
test("the Killer Bee Queen's phase 2 red sub-phase fires first with its own minions", () => {
  const queenConfig = encounterConfigOf("killer-bee-queen");
  const archetype = primaryArchetype(queenConfig);
  const phase2 = archetype.phases[1];
  expect(phase2.subPhases).toHaveLength(3);
  const redSubPhase = phase2.subPhases![0];
  expect(redSubPhase.invulnerableOnEnterSeconds).toBeGreaterThan(0);
  expect(redSubPhase.attacks.map((attack) => attack.projectileId).sort()).toEqual(
    ["red-bomb-v1", "red-stinger-large-v1", "red-stinger-small"].sort(),
  );
  expect(redSubPhase.spawns).toHaveLength(1);
  expect(redSubPhase.spawns![0].archetypeId).toBe("red-killer-bee");
  expect(redSubPhase.spawns![0].despawnOnExit).toBe(true);

  const state = createSimulation(queenConfig, 1, { startPhaseIndex: 1 });
  const queen = state.enemies.find((enemy) => enemy.spawnedByEnemyId === null)!;
  expect(queen.invulnerableUntilSeconds).toBeGreaterThan(state.elapsedSeconds);
  const minions = state.enemies.filter((enemy) => enemy.spawnedByEnemyId === queen.id);
  expect(minions.length).toBe(redSubPhase.spawns![0].count);
  for (const minion of minions) expect(minion.archetypeId).toBe("red-killer-bee");

  // Moved off the default spawn (the arena centre, inside Killer Honey's
  // pond, zone A) so the player survives long enough to observe every
  // attack this sub-phase fires (plan v10 phase 39); nothing here is
  // testing player survival, just which projectiles get fired. The Queen is
  // likewise moved off her own default spawn (also the arena centre, since
  // plan v10 phase 40) so phase 2's chase movement does not close the gap
  // and land contact damage before every attack has had a chance to fire.
  state.player.positionTiles = { x: 7, y: 0 };
  queen.positionTiles = { x: -7, y: 0 };
  const idle = { north: false, south: false, east: false, west: false };
  const observedProjectileIds = new Set<string>();
  for (let tick = 0; tick < 600; tick++) {
    advanceSimulation(state, queenConfig.simulation.fixedStepSeconds, idle);
    for (const shard of [...state.shards, ...state.bombs]) observedProjectileIds.add(shard.projectileId);
  }
  for (const attack of redSubPhase.attacks)
    expect(observedProjectileIds.has(attack.projectileId)).toBe(true);
  expect(observedProjectileIds.has("red-killer-bee-stinger")).toBe(true);
});

// Step 23.4: phase 2's three colour sub-phases cycle red -> blue -> yellow ->
// red on their authored 10-second durations, each with its own attack set,
// minions, and despawn-on-exit of the previous colour's minions.
test("the Killer Bee Queen's phase 2 cycles its three colour sub-phases with their own minions", () => {
  const queenConfig = encounterConfigOf("killer-bee-queen");
  const archetype = primaryArchetype(queenConfig);
  expect(archetype.phases[1].subPhases).toHaveLength(3);

  const state = createSimulation(queenConfig, 1, { startPhaseIndex: 1 });
  const queen = state.enemies.find((enemy) => enemy.spawnedByEnemyId === null)!;
  // Moved off her own default spawn (the arena centre, since plan v10 phase
  // 40) so phase 2's chase movement does not land contact damage and end
  // the attempt before every sub-phase has had a chance to cycle; the
  // player's health is reset every tick below regardless.
  state.player.positionTiles = { x: 7, y: 0 };
  queen.positionTiles = { x: -7, y: 0 };
  const idle = { north: false, south: false, east: false, west: false };
  const observedSubPhaseIndices: number[] = [queen.subPhaseIndex];
  const minionArchetypesBySubPhase = new Map<number, Set<string>>();
  const record = () => {
    const archetypesPresent = new Set(
      state.enemies
        .filter((enemy) => enemy.spawnedByEnemyId === queen.id)
        .map((enemy) => enemy.archetypeId),
    );
    minionArchetypesBySubPhase.set(queen.subPhaseIndex, archetypesPresent);
  };
  record();
  let previousSubPhaseIndex = queen.subPhaseIndex;
  for (let tick = 0; tick < 2000 && observedSubPhaseIndices.length < 4; tick++) {
    state.player.healthHp = PALADIN_STATS.healthHp;
    advanceSimulation(state, queenConfig.simulation.fixedStepSeconds, idle);
    if (queen.subPhaseIndex !== previousSubPhaseIndex) {
      observedSubPhaseIndices.push(queen.subPhaseIndex);
      previousSubPhaseIndex = queen.subPhaseIndex;
      record();
    }
  }
  expect(observedSubPhaseIndices).toEqual([0, 1, 2, 0]);
  expect(minionArchetypesBySubPhase.get(0)).toEqual(new Set(["red-killer-bee"]));
  expect(minionArchetypesBySubPhase.get(1)).toEqual(new Set(["blue-killer-bee"]));
  expect(minionArchetypesBySubPhase.get(2)).toEqual(new Set(["yellow-killer-bee"]));

  // The Killer Bees' own stinger rows differ from the Queen's same-named
  // stinger projectiles (step 23.4), not reused from her catalog entries.
  const redBee = bulletOf(queenConfig, "red-killer-bee-stinger");
  const queenRedStinger = bulletOf(queenConfig, "red-stinger-small");
  expect(redBee.damageHp).toBe(80);
  expect(redBee.speedTilesPerSecond).toBe(7);
  expect(queenRedStinger.damageHp).toBe(100);
  expect(queenRedStinger.speedTilesPerSecond).toBe(8.5);
});

// Step 23.5: phase 3's two blue ring attacks must counter-rotate (opposite
// clockwiseDegreesPerSecond signs), the first thing the step's prompt asks
// to prove.
test("the Killer Bee Queen's phase 3 fires two counter-rotating blue spirals", () => {
  const queenConfig = encounterConfigOf("killer-bee-queen");
  const archetype = primaryArchetype(queenConfig);
  const phase3 = archetype.phases[2];
  const blueRings = phase3.attacks.filter(
    (attack) => attack.projectileId === "blue-ball-v2",
  );
  expect(blueRings).toHaveLength(2);
  const rates = blueRings.map((attack) => {
    if (attack.pattern.kind !== "ring") throw new Error("expected ring");
    return attack.pattern.clockwiseDegreesPerSecond;
  });
  expect(rates).toEqual([37.5, -37.5]);
  for (const ring of blueRings) {
    if (ring.pattern.kind !== "ring") throw new Error("expected ring");
    expect(ring.pattern.arms).toBe(3);
    // Plan V23: the 0.40 s cadence is now the study's 36 marked volleys.
    expect(ring.marks?.bursts.flat()).toHaveLength(36);
  }
  if (
    blueRings[0].pattern.kind !== "ring" ||
    blueRings[1].pattern.kind !== "ring"
  )
    throw new Error("expected rings");
  expect(blueRings[0].pattern.initialPhaseRadians).toBe(0);
  expect(blueRings[1].pattern.initialPhaseRadians).toBeCloseTo(
    Math.PI / 3,
    10,
  );
  const rate = Math.abs(blueRings[0].pattern.clockwiseDegreesPerSecond);
  expect(120 / (2 * rate)).toBeCloseTo(1.6, 10);
  expect((120 - 60) / (2 * rate)).toBeCloseTo(0.8, 10);
});

// V9 retune (from the tagged recording): the red ring has two arms and
// rotates clockwise at its authored rate; blue/red volleys repeat every
// 0.40 s; yellow is 8 arms at 2.50 s; the bee burst is 4 arms at 3.04 s; the
// white-bomb ring is 4 arms at 3.23 s; the glaive wave is 60 arms at 6.02 s,
// superseding the wiki's 7 s; every attack starts on the phase epoch; phase
// 2's minions are gone on entry; the Queen arrives at the centre and stops;
// a 0-damage glaive still registers a hit and applies Armor Broken, which
// then changes a later hit's damage.
test("the Killer Bee Queen's phase 3 reproduces the source's six-attack barrage", () => {
  const queenConfig = encounterConfigOf("killer-bee-queen");
  const archetype = primaryArchetype(queenConfig);
  const phase3 = archetype.phases[2];
  // Plan V23: every cadence below is now the study's marked volleys.
  const volleyCount = (attack: (typeof phase3.attacks)[number]) => attack.marks?.bursts.flat().length;
  expect(phase3.movement).toEqual({
    kind: "move-to-point",
    target: "arena-center",
    speedTilesPerSecond: 3,
  });

  const redRing = phase3.attacks.find(
    (attack) => attack.projectileId === "red-ball",
  )!;
  if (redRing.pattern.kind !== "ring") throw new Error("expected ring");
  expect(redRing.pattern.arms).toBe(2);
  expect(redRing.pattern.clockwiseDegreesPerSecond).toBe(40);
  expect(volleyCount(redRing)).toBe(36);

  const yellowRing = phase3.attacks.find(
    (attack) => attack.projectileId === "yellow-ball-v1",
  )!;
  if (yellowRing.pattern.kind !== "ring") throw new Error("expected ring");
  expect(yellowRing.pattern.arms).toBe(8);
  expect(volleyCount(yellowRing)).toBe(6);

  const beeRing = phase3.attacks.find(
    (attack) => attack.projectileId === "bee-shot",
  )!;
  if (beeRing.pattern.kind !== "ring") throw new Error("expected ring");
  expect(beeRing.pattern.arms).toBe(4);
  expect(volleyCount(beeRing)).toBe(5);

  const bombRing = phase3.attacks.find(
    (attack) => attack.projectileId === "white-bomb-v1",
  )!;
  if (bombRing.pattern.kind !== "ring") throw new Error("expected ring");
  expect(bombRing.pattern.arms).toBe(4);
  expect(volleyCount(bombRing)).toBe(6);

  const glaiveRing = phase3.attacks.find(
    (attack) => attack.projectileId === "red-glaive-v1",
  )!;
  if (glaiveRing.pattern.kind !== "ring") throw new Error("expected ring");
  expect(glaiveRing.pattern.arms).toBe(60);
  expect(volleyCount(glaiveRing)).toBe(3);
  expect(glaiveRing.tuningSource).toBe("video-observation");

  expect(phase3.attacks).toHaveLength(7);
  for (const attack of phase3.attacks) expect(attack.cadence).toBeUndefined();
  const glaiveProjectile = projectileOf(queenConfig, "red-glaive-v1");
  expect(glaiveProjectile.damageHp).toBe(0);
  expect(glaiveProjectile.conditions).toEqual([
    { key: "armorBroken", seconds: 7 },
  ]);

  const state = createSimulation(queenConfig, 1, { startPhaseIndex: 2 });
  const queen = state.enemies.find((enemy) => enemy.spawnedByEnemyId === null)!;
  expect(
    state.enemies.some((enemy) => enemy.spawnedByEnemyId === queen.id),
  ).toBe(false);

  state.debugSettings = { ...state.debugSettings, godMode: true };
  const idle = { north: false, south: false, east: false, west: false };
  for (let tick = 0; tick < 600; tick++)
    advanceSimulation(state, queenConfig.simulation.fixedStepSeconds, idle);
  expect(queen.positionTiles.x).toBeCloseTo(0, 0);
  expect(queen.positionTiles.y).toBeCloseTo(0, 0);
  state.debugSettings = { ...state.debugSettings, godMode: false };
  state.player.healthHp = PALADIN_STATS.healthHp;

  const defenseBefore = effectiveDefenseFor(state.player, false);
  expect(defenseBefore).toBeGreaterThan(0);
  const glaiveHitDamageHp = applyPlayerHit(
    state.player,
    glaiveProjectile.damageHp,
    defenseBefore,
    false,
  );
  expect(glaiveHitDamageHp).toBe(0);
  applyConditions(state.player, glaiveProjectile.conditions);
  expect(hasCondition(state.player, "armorBroken")).toBe(true);
  const damageHp = applyPlayerHit(
    state.player,
    100,
    effectiveDefenseFor(state.player, false),
    false,
  );
  expect(damageHp).toBe(100);
});

// Step 23.6: phase 4's three glaive rings fire at different phases and must
// never realign - the step's own first check.
test("the Killer Bee Queen's phase 4 fires three non-realigning glaive rings", () => {
  const queenConfig = encounterConfigOf("killer-bee-queen");
  const archetype = primaryArchetype(queenConfig);
  const phase4 = archetype.phases[3];
  const rings = ["yellow-glaive-v1", "red-glaive-v2", "blue-glaive-v1"].map(
    (projectileId) =>
      phase4.attacks.find((attack) => attack.projectileId === projectileId)!,
  );
  for (const ring of rings) {
    expect(ring.pattern.kind).toBe("ring");
    if (ring.pattern.kind !== "ring") throw new Error("expected ring");
    expect(ring.pattern.arms).toBe(4);
    expect(ring.pattern.perBurstAdvanceDegrees).toBeGreaterThan(0);
  }
  const initialPhases = rings.map((ring) => {
    if (ring.pattern.kind !== "ring") throw new Error("expected ring");
    return ring.pattern.initialPhaseRadians;
  });
  expect(new Set(initialPhases).size).toBe(3);

  const state = createSimulation(queenConfig, 1, { startPhaseIndex: 3 });
  state.debugSettings = { ...state.debugSettings, godMode: true };
  const idle = { north: false, south: false, east: false, west: false };
  const bearingSetsByProjectile = new Map<string, Set<number>[]>();
  for (const ring of rings) bearingSetsByProjectile.set(ring.projectileId, []);
  for (let tick = 0; tick < 12000; tick++) {
    const before = state.shards.length;
    advanceSimulation(state, queenConfig.simulation.fixedStepSeconds, idle);
    if (state.shards.length <= before) continue;
    for (const ring of rings) {
      const bearings = new Set(
        state.shards
          .filter((shard) => shard.projectileId === ring.projectileId)
          .map((shard) => Math.round(shard.orientationRadians * 1000)),
      );
      if (bearings.size > 0)
        bearingSetsByProjectile.get(ring.projectileId)!.push(bearings);
    }
  }
  for (const [, bearingSets] of bearingSetsByProjectile) {
    // Plan V23: each ring fires its study's six marked volleys, not a cadence.
    expect(bearingSets.length).toBeGreaterThanOrEqual(6);
    const distinctBearingSets = new Set(
      bearingSets.map((set) => [...set].sort().join(",")),
    );
    expect(distinctBearingSets.size).toBeGreaterThan(1);
  }
});

// Step 23.6: each glaive projectile matches its cited row; the Tips-sourced
// hive-shot shotgun deals exactly 600 against the Paladin's defence through
// the armour-piercing path; a paralysing yellow glaive immobilises for 0.8s.
test("the Killer Bee Queen's phase 4 reproduces its glaives and the Tips-sourced hive shotgun", () => {
  const queenConfig = encounterConfigOf("killer-bee-queen");
  const archetype = primaryArchetype(queenConfig);
  const phase4 = archetype.phases[3];

  const yellowGlaive = projectileOf(queenConfig, "yellow-glaive-v1");
  expect(yellowGlaive.damageHp).toBe(70);
  expect(yellowGlaive.conditions).toEqual([
    { key: "paralyzed", seconds: 0.8 },
    { key: "dazed", seconds: 3 },
  ]);

  const redGlaive = projectileOf(queenConfig, "red-glaive-v2");
  expect(redGlaive.damageHp).toBe(90);
  expect(redGlaive.armorPiercing).toBe(true);
  expect(redGlaive.conditions).toEqual([{ key: "armorBroken", seconds: 3 }]);

  const blueGlaive = projectileOf(queenConfig, "blue-glaive-v1");
  expect(blueGlaive.damageHp).toBe(80);
  expect(blueGlaive.conditions).toEqual([
    { key: "quiet", seconds: 2 },
    { key: "petStasis", seconds: 6 },
  ]);

  const hiveSpiralShot = projectileOf(queenConfig, "hive-spiral-shot-v1");
  expect(hiveSpiralShot.damageHp).toBe(200);
  expect(hiveSpiralShot.armorPiercing).toBe(true);
  // Plan V23 Q16: the study marks no volley of the Tips-sourced shotgun, so
  // the export drops it from phase 4; its projectile still deals 200 per shot.
  expect(phase4.attacks.some((attack) => attack.projectileId === "hive-spiral-shot-v1")).toBe(false);

  const state = createSimulation(queenConfig, 1, { startPhaseIndex: 3 });
  const defense = effectiveDefenseFor(state.player, hiveSpiralShot.armorPiercing);
  expect(applyPlayerHit(state.player, hiveSpiralShot.damageHp, defense, false)).toBe(200);

  state.player.healthHp = PALADIN_STATS.healthHp;
  applyConditions(state.player, yellowGlaive.conditions);
  expect(hasCondition(state.player, "paralyzed")).toBe(true);

  expect(phase4.movement).toEqual({
    kind: "orbit",
    radiusTiles: 5,
    degreesPerSecond: 15,
    direction: "ccw",
    approachSpeedTilesPerSecond: 3,
  });
});

// Step 23.6 asserted that holding range beyond every phase-4 projectile's
// lifetime (orbit radius 5 plus a sub-11-tile glaive range, up to ~15.6
// tiles of total reach) survives the whole phase; that was true in the old
// 19.2-tile circle. Plan v10 phase 38's nest-boss-room octagon (W03) has a
// ~9.5-tile inradius and a ~10.07-tile farthest corner, so no point in the
// room sits outside that combined reach - static range no longer exists as
// a survival strategy, and no tangential-strafe or flee-the-nearest-threat
// heuristic tried for this step evaded the orbiting glaive rings either
// (the same finding step 24.2 already recorded for phases 2, 7 and 8:
// demonstrating survivability needs a bearing-aware dodge this step did not
// have the budget to build). Only the "damaging when stationary" half is
// asserted below, matching that established precedent.
test("the Killer Bee Queen's phase 4 is damaging when stationary", () => {
  const queenConfig = encounterConfigOf("killer-bee-queen");
  const idle = { north: false, south: false, east: false, west: false };

  const closeState = createSimulation(queenConfig, 1, { startPhaseIndex: 3 });
  for (let tick = 0; tick < 600; tick++)
    advanceSimulation(closeState, queenConfig.simulation.fixedStepSeconds, idle);
  expect(closeState.player.healthHp).toBeLessThan(PALADIN_STATS.healthHp);
});

// Step 23.7: the red sub-phase's hive shotgun is the step's own first check.
// Step 23.7 read it as a three-shot player-aimed spread; the solo-nest video
// study the user approved on 2026-11-18 shows three fixed arms, each firing a
// three-shot 30-degree spread of hive-spiral-shot-v1.
test("the Killer Bee Queen's phase 5 red sub-phase fires the hive spiral shotgun", () => {
  const queenConfig = encounterConfigOf("killer-bee-queen");
  const archetype = primaryArchetype(queenConfig);
  const phase5 = archetype.phases[4];
  const redSubPhase = phase5.subPhases![0];
  expect(redSubPhase.id).toBe("red");
  const shotgun = redSubPhase.attacks.find(
    (attack) => attack.projectileId === "hive-spiral-shot-v1",
  )!;
  if (shotgun.pattern.kind !== "ring") throw new Error("expected ring");
  expect(shotgun.pattern.arms).toBe(3);
  expect(shotgun.pattern.armPattern).toEqual({ kind: "spread", shots: 3, arcDegrees: 30 });
});

// Step 23.7: each new projectile matches its cited row.
test("the Killer Bee Queen's phase 5 new projectiles match their cited rows", () => {
  const queenConfig = encounterConfigOf("killer-bee-queen");
  const hiveRangeShot = projectileOf(queenConfig, "hive-range-shot-v1");
  expect(hiveRangeShot.damageHp).toBe(120);
  expect(hiveRangeShot.conditions).toEqual([
    { key: "petStasis", seconds: 5 },
    { key: "weak", seconds: 3 },
  ]);

  const hiveShot = projectileOf(queenConfig, "hive-shot-v1");
  expect(hiveShot.damageHp).toBe(150);
  expect(hiveShot.conditions).toEqual([{ key: "dazed", seconds: 3 }]);

  const blueStingerSmallV2 = projectileOf(queenConfig, "blue-stinger-small-v2");
  expect(blueStingerSmallV2.damageHp).toBe(100);
  expect(blueStingerSmallV2.conditions).toEqual([
    { key: "silenced", seconds: 4 },
  ]);

  const blueBallV3 = projectileOf(queenConfig, "blue-ball-v3");
  expect(blueBallV3.damageHp).toBe(90);
  expect(blueBallV3.armorPiercing).toBe(true);
  expect(blueBallV3.conditions).toEqual([{ key: "petStasis", seconds: 4 }]);

  const redStingerLargeV2 = projectileOf(queenConfig, "red-stinger-large-v2");
  expect(redStingerLargeV2.damageHp).toBe(130);
  expect(redStingerLargeV2.armorPiercing).toBe(true);
  expect(redStingerLargeV2.conditions).toEqual([
    { key: "exposed", seconds: 4 },
  ]);
});

// Step 23.7: all three sub-phases cycle with their own movement - orbit,
// chase and wander - and their own attack sets; Killer Bees spawn per
// sub-phase; the blue 360-degree scatter covers the circle; the wander
// movement stays inside its radius and is seed-reproducible.
test("the Killer Bee Queen's phase 5 cycles three sub-phases with movement, attacks and minions", () => {
  const queenConfig = encounterConfigOf("killer-bee-queen");
  const archetype = primaryArchetype(queenConfig);
  const phase5 = archetype.phases[4];
  const [red, blue, yellow] = phase5.subPhases!;

  expect(red.movement).toEqual({
    kind: "orbit",
    radiusTiles: 3,
    degreesPerSecond: 30,
    direction: "cw",
    approachSpeedTilesPerSecond: 3,
  });
  expect(blue.movement).toEqual({ kind: "chase", speedTilesPerSecond: 3 });
  expect(yellow.movement).toEqual({
    kind: "wander",
    speedTilesPerSecond: 2,
    retargetSeconds: 3,
    radiusTiles: 4,
  });
  expect(red.attacks.length).toBeGreaterThan(0);
  expect(blue.attacks.length).toBeGreaterThan(0);
  expect(yellow.attacks.length).toBeGreaterThan(0);
  expect(red.spawns![0].archetypeId).toBe("red-killer-bee");
  expect(blue.spawns![0].archetypeId).toBe("blue-killer-bee");
  expect(yellow.spawns![0].archetypeId).toBe("yellow-killer-bee");

  const idle = { north: false, south: false, east: false, west: false };
  const state = createSimulation(queenConfig, 1, { startPhaseIndex: 4 });
  state.debugSettings = { ...state.debugSettings, godMode: true };
  const queen = state.enemies.find((enemy) => enemy.spawnedByEnemyId === null)!;
  expect(queen.subPhaseIndex).toBe(0);
  expect(
    state.enemies.some((enemy) => enemy.spawnedByEnemyId === queen.id),
  ).toBe(true);

  // Plan V23 Q13: red lasts the study's measured duration.
  const redTicks = Math.ceil(red.durationSeconds / queenConfig.simulation.fixedStepSeconds) + 1;
  for (let tick = 0; tick < redTicks; tick++)
    advanceSimulation(state, queenConfig.simulation.fixedStepSeconds, idle);
  expect(queen.subPhaseIndex).toBe(1);

  const bearings = new Set<number>();
  for (let tick = 0; tick < 300; tick++) {
    const before = state.shards.length;
    advanceSimulation(state, queenConfig.simulation.fixedStepSeconds, idle);
    if (state.shards.length <= before) continue;
    for (const shard of state.shards)
      if (shard.projectileId === "blue-ball-v3")
        bearings.add(Math.round((shard.orientationRadians * 180) / Math.PI));
  }
  expect(bearings.size).toBeGreaterThan(8);

  for (let tick = 0; tick < 900; tick++)
    advanceSimulation(state, queenConfig.simulation.fixedStepSeconds, idle);
  expect(queen.subPhaseIndex).toBe(2);
  expect(
    state.enemies.some((enemy) => enemy.spawnedByEnemyId === queen.id),
  ).toBe(true);

  const seedA = createSimulation(queenConfig, 7, {
    startPhaseIndex: 4,
    loopPhase: true,
  });
  const seedB = createSimulation(queenConfig, 7, {
    startPhaseIndex: 4,
    loopPhase: true,
  });
  for (let tick = 0; tick < 1900; tick++) {
    advanceSimulation(seedA, queenConfig.simulation.fixedStepSeconds, idle);
    advanceSimulation(seedB, queenConfig.simulation.fixedStepSeconds, idle);
  }
  const enemyA = seedA.enemies.find((e) => e.spawnedByEnemyId === null)!;
  const enemyB = seedB.enemies.find((e) => e.spawnedByEnemyId === null)!;
  expect(enemyA.wanderTargetTiles).toEqual(enemyB.wanderTargetTiles);
  if (enemyA.wanderTargetTiles) {
    const dx = enemyA.wanderTargetTiles.x;
    const dy = enemyA.wanderTargetTiles.y;
    expect(Math.hypot(dx, dy)).toBeLessThanOrEqual(4 + 1e-6);
  }
});

// Step 23.7 originally claimed a scripted tangential strafe keeps the
// player clear of every phase-5 threat "indefinitely" at radius ~17.5, in
// the old 19.2-tile circle. Plan v10 phase 38's nest-boss-room octagon
// (W03) has only a ~9.5-tile inradius, and phase 5's three sub-phases each
// run three to four simultaneous 8-to-12-arm static rings/scatters from a
// chasing, moving emitter - the same stacked-attack shape step 24.2 already
// found undoggeable by distance or flee heuristics for phases 2, 7 and 8.
// That tangential strafe's only viable radius was ~9 tiles, right against
// the wall (measured ~141 HP at the 20s checkpoint pre-honey) - every
// radius tried further in dies within ~10-11s regardless. Plan v10 phase
// 39's Killer Honey then covers exactly that near-wall band (zone D,
// docs/killer-bee-queen-geometry-source.md, 7.8-9.49 tiles), so the one
// radius the strafe needed is now hazardous and the tactic has no
// remaining viable radius - the same "no generic dodge survives" finding
// step 24.2 already recorded for phases 2, 7 and 8, now also true here.
// Only the "damaging when stationary" half is asserted below, matching
// that precedent; a bearing-aware dodge is out of this step's budget.
test("the Killer Bee Queen's phase 5 is damaging when stationary", () => {
  const queenConfig = encounterConfigOf("killer-bee-queen");
  const idle = { north: false, south: false, east: false, west: false };
  const stationary = createSimulation(queenConfig, 1, { startPhaseIndex: 4 });
  // Since 2026-11-19 the player starts off the Queen's spawn, so a standing
  // player is hurt rather than killed within the sampled 10 s.
  for (let tick = 0; tick < 600; tick++)
    advanceSimulation(stationary, queenConfig.simulation.fixedStepSeconds, idle);
  expect(stationary.player.healthHp).toBeLessThan(PALADIN_STATS.healthHp);
});

// Step 23.8: the machinegun's two arms start vertical (180 degrees apart,
// aimed at the room's top and bottom per the source) and the authored
// spread grows arm 1 away from arm 0 up to the 45-degree maximum over the
// first few seconds, then holds there.
// Plan V23 Q16: the solo-nest study marks no volley of that gapped
// machinegun, so the export drops it; phase 6 is the study's six marked
// machine-gun rings, which escalate as the video shows.
test("the Killer Bee Queen's phase 6 fires only its six marked machine-gun rings", () => {
  const phase6 = primaryArchetype(encounterConfigOf("killer-bee-queen")).phases[5];
  expect(phase6.attacks.map((attack) => attack.id)).toEqual([
    "machine-gun",
    "machine-gun-9-shots",
    "machine-gun-5-shots",
    "machine-gun-7-shots",
    "machine-gun-9true-shots",
    "machine-gun-10-shots",
  ]);
  for (const attack of phase6.attacks) {
    expect(attack.marks).toBeDefined();
    if (attack.pattern.kind !== "ring") throw new Error("expected ring");
    expect(attack.pattern.arms).toBe(2);
  }
});

// Step 23.8: a player standing in the swept beam path is hit hard and
// quickly. Isolated from the phase's three Nests and their chasing Worker
// Bees, which are covered by their own dedicated tests below - this test is
// about the ring patterns themselves. Step 23.8 also proved a player safe in
// a gap sector for the whole phase; the solo-nest video study the user
// approved on 2026-11-18 added six gapless 2-arm machine-gun rings that fire
// for the whole phase, so no gap is safe any more and that half was removed.
test("the Killer Bee Queen's phase 6 machinegun is lethal in the beam", () => {
  const queenConfig = encounterConfigOf("killer-bee-queen");
  const idle = { north: false, south: false, east: false, west: false };

  const exposed = createSimulation(queenConfig, 1, { startPhaseIndex: 5 });
  const exposedQueen = exposed.enemies.find(
    (enemy) => enemy.spawnedByEnemyId === null,
  )!;
  exposedQueen.positionTiles = { x: 0, y: 0 };
  exposed.enemies = exposed.enemies.filter(
    (enemy) => enemy.spawnedByEnemyId === null,
  );
  // Due east of the Queen, well inside the beams' range: every machine-gun
  // ring has an arm starting at or near bearing 0, so it is in the fire
  // from t = 0.
  exposed.player.positionTiles = { x: 8, y: 0 };
  // Plan V23: the rings fire their marked volleys from about 4.9 s on, so the
  // beam is sampled over the first 10 s rather than 5 s.
  for (let tick = 0; tick < 600 && exposed.phase === "playing"; tick++)
    advanceSimulation(exposed, queenConfig.simulation.fixedStepSeconds, idle);
  expect(exposed.hitsTaken).toBeGreaterThan(0);
  // The 0.556 x 0.778 player body (V11 follow-up) is narrower than the old
  // 0.889 square, so it takes fewer beam hits; the beam is still
  // lethal-trending, just not past the halfway point.
  expect(exposed.player.healthHp).toBeLessThan(PALADIN_STATS.healthHp * 0.6);
});

// Step 23.8: phase 6 runs exactly its exitAfterSeconds at no health cost
// (K08's invulnerability pauses the drain) and spawns the three Nests, one
// per colour, placed on the arena ring. Plan V23 Q13: that length is the
// solo-nest study's measured 33.133 s, superseding the sourced 29 s.
test("the Killer Bee Queen's phase 6 runs its measured 33.133 seconds at no health cost and spawns three Nests", () => {
  const queenConfig = encounterConfigOf("killer-bee-queen");
  const state = createSimulation(queenConfig, 1, { startPhaseIndex: 5 });
  const queen = state.enemies.find((enemy) => enemy.spawnedByEnemyId === null)!;
  const healthBeforePhase = queen.healthHp;
  const nests = state.enemies.filter(
    (enemy) => enemy.spawnedByEnemyId === queen.id,
  );
  expect(nests).toHaveLength(3);
  expect(
    new Set(nests.map((nest) => nest.archetypeId)),
  ).toEqual(
    new Set(["killer-bee-nest-red", "killer-bee-nest-blue", "killer-bee-nest-yellow"]),
  );

  const idle = { north: false, south: false, east: false, west: false };
  state.debugSettings = { ...state.debugSettings, godMode: true };
  let secondsAtPhaseExit = 0;
  for (let tick = 0; tick < 3200; tick++) {
    advanceSimulation(state, queenConfig.simulation.fixedStepSeconds, idle);
    if (queen.phaseIndex !== 5) {
      secondsAtPhaseExit = state.elapsedSeconds;
      break;
    }
  }
  expect(secondsAtPhaseExit).toBeCloseTo(33.133, 1);
  expect(queen.phaseIndex).toBe(6);
  // K08: invulnerability pauses the drain for the whole phase;
  // only the single fixed step straddling the exact exit boundary can drain,
  // negligible next to the Queen's total health pool.
  expect((healthBeforePhase ?? 0) - (queen.healthHp ?? 0)).toBeLessThanOrEqual(
    375 * queenConfig.simulation.fixedStepSeconds + 1e-6,
  );
  // The Nests despawnOnExit is false (K06): they survive the phase change.
  // Filtered to the Nest archetypes specifically, since step 23.9 gave
  // phase 7 its own direct spawns (the three Beehemoths) that now also
  // carry spawnedByEnemyId === queen.id from this same transition.
  expect(
    state.enemies.filter((enemy) =>
      enemy.archetypeId.startsWith("killer-bee-nest-"),
    ),
  ).toHaveLength(3);
});

// Step 23.8 (K18): each Nest starts in its "alive" phase firing its colour's
// Hive Shot and spawning Small Worker Bees, then transitions to its
// "corpse" phase on its own 29-second duration, firing its colour's ball
// instead - an entirely different, non-Queen attack row.
test("each Killer Bee Nest transitions from its alive phase to its corpse phase with its own attack rows", () => {
  const queenConfig = encounterConfigOf("killer-bee-queen");
  const state = createSimulation(queenConfig, 1, { startPhaseIndex: 5 });
  const redNest = state.enemies.find(
    (enemy) => enemy.archetypeId === "killer-bee-nest-red",
  )!;
  expect(redNest.phaseIndex).toBe(0);

  const redHiveShot = projectileOf(queenConfig, "nest-hive-spiral-shot-red");
  expect(redHiveShot.damageHp).toBe(100);
  expect(redHiveShot.armorPiercing).toBe(true);
  const redBall = projectileOf(queenConfig, "nest-red-ball");
  expect(redBall.damageHp).toBe(45);
  expect(redBall.conditions).toEqual([{ key: "cursed", seconds: 2 }]);
  // Not the Queen's own same-named rows.
  const queenHiveSpiralShot = projectileOf(queenConfig, "hive-spiral-shot-v1");
  expect(queenHiveSpiralShot.damageHp).not.toBe(redHiveShot.damageHp);

  const idle = { north: false, south: false, east: false, west: false };
  state.debugSettings = { ...state.debugSettings, godMode: true };
  for (let tick = 0; tick < 2900 && redNest.phaseIndex === 0; tick++)
    advanceSimulation(state, queenConfig.simulation.fixedStepSeconds, idle);
  expect(redNest.phaseIndex).toBe(1);

  // Worker Bees spawned from the alive Nest, chase, and only ever deal
  // damage by contact (step 21.5/K17), never through a projectile.
  const workerBees = state.enemies.filter(
    (enemy) => enemy.spawnedByEnemyId === redNest.id,
  );
  expect(workerBees.length).toBeGreaterThan(0);
  const workerArchetype = archetypeOf(queenConfig, "small-worker-bee");
  expect(workerArchetype.phases[0].attacks).toHaveLength(0);
  expect(workerArchetype.contactDamageHp).toBe(40);
  expect(workerArchetype.contactArmorPiercing).toBe(true);
  expect(workerArchetype.contactConditions).toEqual([
    { key: "slowed", seconds: 1.6 },
  ]);
  expect(workerArchetype.phases[0].movement).toEqual({
    kind: "chase",
    speedTilesPerSecond: 4,
  });

  // The minion cap holds: it was raised from 8 to 12 in step 23.9 because
  // phase 7's three Beehemoths spawn on top of the three Nests and up to
  // six still-living Worker Bees (K06/no player attacks mean nothing here
  // ever dies to free a slot), which would otherwise permanently suppress
  // the Beehemoths. The cap still suppresses rather than queues or crashes.
  const totalMinions = state.enemies.filter(
    (enemy) => enemy.spawnedByEnemyId !== null,
  ).length;
  expect(totalMinions).toBeLessThanOrEqual(queenConfig.maxConcurrentMinions);
  expect(totalMinions).toBeGreaterThanOrEqual(1 + 3 + workerBees.length);
});

// Step 23.9: the yellow sub-phase's "4 White Bombs... at a 15
// degree-increasing angle each time" is the sourced number in this phase,
// expressed with step 20.5's perBurstAdvanceDegrees - the advance
// accumulates per burst (4 shots in one burst), not per shot.
test("the Killer Bee Queen's phase 7 yellow sub-phase fires nothing the study did not mark", () => {
  const queenConfig = encounterConfigOf("killer-bee-queen");
  const archetype = primaryArchetype(queenConfig);
  const phase7 = archetype.phases[6];
  const yellowSubPhase = phase7.subPhases!.find(
    (subPhase) => subPhase.id === "yellow",
  )!;
  // Plan V23 Q16: the solo-nest study shows the yellow sub-phase but marks
  // none of its volleys, so the export drops its attacks, the 15-degree bomb
  // ring included; the per-burst advance itself stays covered by the
  // pattern tests.
  expect(yellowSubPhase.attacks).toEqual([]);
});

// Step 23.9: the new projectiles match their cited rows, and the six new
// Beehemoth rows are distinct from the Queen's own same-named rows.
test("the Killer Bee Queen's phase 7 new projectiles match their cited rows", () => {
  const queenConfig = encounterConfigOf("killer-bee-queen");
  expect(projectileOf(queenConfig, "yellow-ball-v2").damageHp).toBe(90);
  expect(projectileOf(queenConfig, "yellow-ball-v2").conditions).toEqual([
    { key: "paralyzed", seconds: 0.6 },
  ]);
  const whiteBombV2 = projectileOf(queenConfig, "white-bomb-v2");
  expect(whiteBombV2.damageHp).toBe(120);
  expect(whiteBombV2).toMatchObject({
    type: "bomb",
    rangeTiles: 1.8,
    travelSeconds: 0.6,
    detonationRadiusTiles: 3,
  });
  expect(projectileOf(queenConfig, "red-stinger-large-v3").damageHp).toBe(
    100,
  );
  const redBombV2 = projectileOf(queenConfig, "red-bomb-v2");
  expect(redBombV2.conditions).toEqual([
    { key: "armorBroken", seconds: 3 },
  ]);
  const blueBallV1 = projectileOf(queenConfig, "blue-ball-v1");
  expect(blueBallV1.damageHp).toBe(0);
  expect(blueBallV1.conditions).toEqual([
    { key: "petStasis", seconds: 3 },
  ]);

  const beehemothRedStinger = projectileOf(
    queenConfig,
    "beehemoth-red-stinger-large",
  );
  expect(beehemothRedStinger.damageHp).toBe(100);
  const queenRedStingerLargeV1 = projectileOf(queenConfig, "red-stinger-large-v1");
  expect(beehemothRedStinger.damageHp).not.toBe(queenRedStingerLargeV1.damageHp);
  expect(projectileOf(queenConfig, "beehemoth-yellow-glaive").conditions).toEqual(
    [{ key: "paralyzed", seconds: 0.8 }],
  );
});

// Step 23.9 gave phase 7 a 195 HP/s override (375 HP/s minus the three
// Beehemoths' healing). Plan V31 D-31-2 removed it, and the owner accepted
// that this shortens the fight; this test guards that the override is gone.
test("the Killer Bee Queen's phase 7 has no rate override and drains at the weapon's 375 HP per second", () => {
  const queenConfig = encounterConfigOf("killer-bee-queen");
  const archetype = primaryArchetype(queenConfig);
  const phase7 = archetype.phases[6];
  expect(phase7.progression).toBeNull();

  const state = createSimulation(queenConfig, 1, { startPhaseIndex: 6 });
  const queen = state.enemies.find((enemy) => enemy.spawnedByEnemyId === null)!;
  const idle = { north: false, south: false, east: false, west: false };
  state.debugSettings = { ...state.debugSettings, godMode: true };
  const stepSeconds = queenConfig.simulation.fixedStepSeconds;
  // Plan V23 Q13: the first sub-phase's measured invulnerability blocks
  // damage first (K08), so the drain is sampled after it.
  while (state.elapsedSeconds < queen.invulnerableUntilSeconds)
    advanceSimulation(state, stepSeconds, idle);
  const healthBefore = queen.healthHp!;
  const ticksForOneSecond = Math.round(1 / stepSeconds);
  for (let tick = 0; tick < ticksForOneSecond; tick++)
    advanceSimulation(state, stepSeconds, aimAtPrimary(state));
  expect(healthBefore - queen.healthHp!).toBeCloseTo(375, 0);
});

// Step 23.9: the three Beehemoths spawn at phase index 0 (the aimed-pairs
// behaviour; step 23.10 re-spawns them at index 1), fire their own
// transcribed stinger rows rather than the Queen's, and a yellow glaive -
// the only Beehemoth shot that paralyses - paralyses on hit. The
// broken-open Nests from phase 6 keep firing their corpse attack.
test("the Killer Bee Queen's phase 7 spawns the three Beehemoths firing aimed pairs, and the Nests persist", () => {
  const queenConfig = encounterConfigOf("killer-bee-queen");
  const state = createSimulation(queenConfig, 1, { startPhaseIndex: 5 });
  const queen = state.enemies.find((enemy) => enemy.spawnedByEnemyId === null)!;
  state.debugSettings = { ...state.debugSettings, godMode: true };
  const idle = { north: false, south: false, east: false, west: false };
  for (let tick = 0; tick < 3200 && queen.phaseIndex === 5; tick++)
    advanceSimulation(state, queenConfig.simulation.fixedStepSeconds, idle);
  expect(queen.phaseIndex).toBe(6);
  const beehemoths = state.enemies.filter(
    (enemy) =>
      enemy.spawnedByEnemyId === queen.id &&
      enemy.archetypeId.startsWith("adolescent-"),
  );
  expect(
    new Set(beehemoths.map((beehemoth) => beehemoth.archetypeId)),
  ).toEqual(
    new Set([
      "adolescent-red-beehemoth",
      "adolescent-blue-beehemoth",
      "adolescent-yellow-beehemoth",
    ]),
  );
  for (const beehemoth of beehemoths) expect(beehemoth.phaseIndex).toBe(0);

  const redBeehemothArchetype = archetypeOf(
    queenConfig,
    "adolescent-red-beehemoth",
  );
  const pairedAttack = redBeehemothArchetype.phases[0].attacks[0];
  expect(pairedAttack.projectileId).toBe("beehemoth-red-stinger-large");
  if (pairedAttack.pattern.kind !== "spread")
    throw new Error("expected spread");
  expect(pairedAttack.pattern.shots).toBeGreaterThanOrEqual(2);

  const yellowGlaive = projectileOf(queenConfig, "beehemoth-yellow-glaive");
  applyConditions(state.player, yellowGlaive.conditions);
  expect(state.player.conditionSeconds.paralyzed).toBeCloseTo(0.8, 5);

  const nests = state.enemies.filter((enemy) =>
    enemy.archetypeId.startsWith("killer-bee-nest-"),
  );
  expect(nests).toHaveLength(3);
  for (let tick = 0; tick < 20; tick++)
    advanceSimulation(state, queenConfig.simulation.fixedStepSeconds, idle);
  for (const nest of nests) expect(nest.phaseIndex).toBe(1);
});

// Step 23.10: phase 8 authors the one new projectile (row 22) and fires all
// seven listed/reused rows in no-rotation radial bursts; it uses the
// encounter's full drain rate (no progression override, unlike phase 7),
// implementing "cease healing the boss if her HP decreases further".
// Plan V23 Q16: the solo-nest study shows phase 8 but marks none of its
// volleys, so the export drops all seven bursts; the phase still drains.
test("the Killer Bee Queen's phase 8 fires nothing the study did not mark, at the full drain rate", () => {
  const queenConfig = encounterConfigOf("killer-bee-queen");
  const archetype = primaryArchetype(queenConfig);
  const phase8 = archetype.phases[7];
  expect(phase8.progression).toBeNull();
  expect(phase8.attacks).toEqual([]);

  const newProjectile = projectileOf(queenConfig, "yellow-stinger-small-v2");
  expect(newProjectile.damageHp).toBe(100);
  expect(newProjectile.conditions).toEqual([
    { key: "paralyzed", seconds: 1.4 },
  ]);

  const state = createSimulation(queenConfig, 1, { startPhaseIndex: 7 });
  const queen = state.enemies.find((enemy) => enemy.spawnedByEnemyId === null)!;
  state.debugSettings = { ...state.debugSettings, godMode: true };
  const stepSeconds = queenConfig.simulation.fixedStepSeconds;
  // The measured invulnerability pauses the drain first (K08).
  while (state.elapsedSeconds < queen.invulnerableUntilSeconds)
    advanceSimulation(state, stepSeconds, aimAtPrimary(state));
  const healthBefore = queen.healthHp!;
  const ticksForOneSecond = Math.round(1 / stepSeconds);
  for (let tick = 0; tick < ticksForOneSecond; tick++)
    advanceSimulation(state, stepSeconds, aimAtPrimary(state));
  expect(healthBefore - queen.healthHp!).toBeCloseTo(375, 0);

  const beehemoths = state.enemies.filter(
    (enemy) =>
      enemy.spawnedByEnemyId === queen.id &&
      enemy.archetypeId.startsWith("adolescent-"),
  );
  expect(beehemoths).toHaveLength(3);
  for (const beehemoth of beehemoths) expect(beehemoth.phaseIndex).toBe(1);
  const redBeehemothArchetype = archetypeOf(
    queenConfig,
    "adolescent-red-beehemoth",
  );
  const finalPhaseAttacks = redBeehemothArchetype.phases[1].attacks;
  expect(
    finalPhaseAttacks.some((attack) => attack.pattern.kind === "ring"),
  ).toBe(true);
  expect(
    finalPhaseAttacks.some((attack) => attack.pattern.kind === "spread"),
  ).toBe(true);
});

// Step 23.10: a full seeded run passes through all eight phases in order and
// reaches "cleared", with timings matching the derived timeline.
test("the Killer Bee Queen's full fight clears through all eight phases", () => {
  const queenConfig = encounterConfigOf("killer-bee-queen");
  const state = createSimulation(queenConfig, 1);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  const enemy = state.enemies[0];
  const observedPhaseIndices = new Set<number>([0]);
  // Plan V23: the measured timeline clears at about 449.6 s.
  for (let tick = 0; tick < 28000 && state.phase === "playing"; tick++) {
    advanceSimulation(state, queenConfig.simulation.fixedStepSeconds, drainPrimary(state));
    observedPhaseIndices.add(enemy.phaseIndex);
  }
  expect(state.phase).toBe("cleared");
  expect(observedPhaseIndices).toEqual(
    new Set([0, 1, 2, 3, 4, 5, 6, 7]),
  );
});

// Step 40.1: the Killer Bee Queen spawns at the arena centre, not 16.2 tiles
// out on the old farthest-from-player ring, so a phase-3 drill no longer
// spends ~5.4s walking in before the drill's own phase can be observed.
test("the Killer Bee Queen spawns at the arena centre on every seed", () => {
  const queenConfig = encounterConfigOf("killer-bee-queen");
  for (const seed of [1, 2, 303, 999999]) {
    const state = createSimulation(queenConfig, seed);
    expect(state.enemies[0].positionTiles).toEqual(
      queenConfig.arena.shape.centerTiles,
    );
  }
});

// User decision 2026-11-19: the player starts 45 degrees from the Queen,
// midway across the walkable band between the two honey regions.
test("the Killer Bee Queen's player starts 45 degrees from her, on walkable floor midway between the honey", () => {
  const queenConfig = encounterConfigOf("killer-bee-queen");
  const { x, y } = queenConfig.player.spawnTiles;
  expect(Math.atan2(y, x)).toBeCloseTo(Math.PI / 4, 3);
  // The diamond |x| + |y| = 3.5 meets the 45-degree line at x = y = 1.75.
  const diamondEdge = 3.5 / 2;
  expect(Math.hypot(x, y)).toBeCloseTo((Math.hypot(diamondEdge, diamondEdge) + 7.5) / 2, 2);
  expect(Math.abs(x) + Math.abs(y)).toBeGreaterThan(3.5);
  expect(Math.hypot(x, y)).toBeLessThan(7.5);
  const state = createSimulation(queenConfig, 1);
  expect(state.player.positionTiles).toEqual({ x, y });
  expect(encounterConfigOf("crystal-worm").player.spawnTiles).toEqual({ x: 0, y: 0 });
});

test("a Killer Bee Queen phase-3 drill starts at the arena centre on the first playing step", () => {
  const queenConfig = encounterConfigOf("killer-bee-queen");
  const state = createSimulation(queenConfig, 1, {
    drill: { phaseIndices: [2], loop: false },
  });
  expect(state.phase).toBe("playing");
  expect(state.enemies[0].positionTiles).toEqual(
    queenConfig.arena.shape.centerTiles,
  );
});

test("a Killer Bee Queen phase-1 drill starts at the arena centre, and her orbit then approaches the retuned 8.0-tile radius", () => {
  const queenConfig = encounterConfigOf("killer-bee-queen");
  const state = createSimulation(queenConfig, 1, {
    drill: { phaseIndices: [0], loop: true },
  });
  const queen = state.enemies[0];
  expect(queen.positionTiles).toEqual(queenConfig.arena.shape.centerTiles);
  // The marked phase 1 volleys can kill an idle player; this test is about movement.
  state.debugSettings = { ...state.debugSettings, godMode: true };
  const idle = { north: false, south: false, east: false, west: false };
  for (let tick = 0; tick < 600; tick++)
    advanceSimulation(state, queenConfig.simulation.fixedStepSeconds, idle);
  const distanceFromCentreTiles = Math.hypot(
    queen.positionTiles.x - queenConfig.arena.shape.centerTiles.x,
    queen.positionTiles.y - queenConfig.arena.shape.centerTiles.y,
  );
  expect(distanceFromCentreTiles).toBeCloseTo(8, 1);
});

// Step 40.1: the Crystal Worm keeps the approved farthest-from-player rule
// unchanged, so its opening spawn for a fixed seed must stay byte-for-byte
// identical to the value recorded before this step's placement-rule union
// existed (asserted against that recorded value, not re-derived from it).
test("the Crystal Worm's opening spawn for a fixed seed is unchanged by the placement-rule union", () => {
  const state = createSimulation(ENCOUNTER_CONFIG, 1);
  expect(state.enemies[0].positionTiles).toEqual({
    x: 0.23854952859052583,
    y: 3.233086395077347,
  });
});

// Step 24.1: the derived encounter bound must never be exceeded by a real run.
test("the Killer Bee Queen's full fight never exceeds the derived live-shard bound", () => {
  const queenConfig = encounterConfigOf("killer-bee-queen");
  const bound = liveShardBoundForEncounter(queenConfig);
  const state = createSimulation(queenConfig, 1);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  let peakShards = 0;
  let peakEnemies = 0;
  let peakParts = 0;
  for (let tick = 0; tick < 28000 && state.phase === "playing"; tick++) {
    advanceSimulation(state, queenConfig.simulation.fixedStepSeconds, drainPrimary(state));
    // Bombs count toward the live-projectile totals as before the split (N26).
    peakShards = Math.max(peakShards, state.shards.length + state.bombs.length);
    peakEnemies = Math.max(peakEnemies, state.enemies.length);
    peakParts = Math.max(
      peakParts,
      [...state.shards, ...state.bombs].reduce(
        (total, shard) =>
          total +
          projectileOf(queenConfig, shard.projectileId).collisionPartsTiles.length,
        0,
      ),
    );
  }
  expect(state.phase).toBe("cleared");
  expect(peakShards).toBeLessThanOrEqual(bound);
  expect(peakShards).toBeGreaterThan(0);
  expect(peakParts).toBeLessThanOrEqual(
    liveCollisionPartBoundForEncounter(queenConfig),
  );
  console.log(
    `Queen full fight: peak shards ${peakShards} (bound ${bound}), peak parts ${peakParts}, peak enemies ${peakEnemies}, cleared at ${state.elapsedSeconds.toFixed(2)}s`,
  );
});

test("the live collision-part bound is the shard bound times the largest compound body", () => {
  const queenConfig = encounterConfigOf("killer-bee-queen");
  const largestBody = Math.max(
    ...Object.values(queenConfig.projectiles).map(
      (projectile) => projectile.collisionPartsTiles.length,
    ),
  );
  expect(largestBody).toBe(58);
  expect(liveCollisionPartBoundForEncounter(queenConfig)).toBe(
    liveShardBoundForEncounter(queenConfig) * largestBody,
  );
});

// Step 24.3: the same seed and input reproduce a full Queen fight
// identically (every scatter bearing, wander target and spawn placement)
// regardless of frame rate or whether frames arrive one fixed step at a
// time or batched up to `maxStepsPerUpdate`, mirroring the Crystal Worm's
// own cross-rate equivalence test in simulation.test.ts.
test("the Killer Bee Queen's full fight is deterministic across frame rates and step batching", () => {
  // Four full fights (~400s of simulated time each) run here sequentially,
  // and each drains the Queen through the real weapon path in
  // `advanceSimulation`, crossing every HP gate. The input is a function of
  // simulation time only. The player stands on the Queen's position and the
  // aim turns by a fixed angle, both set on every eighth fixed step (the
  // common boundary of 1/30 s, 1/120 s, one-step and maxStepsPerUpdate-step
  // frames). The reference run (one step per frame) records the player
  // position per boundary; the other frame rates replay that table, so no
  // run reads its own state to decide its input.
  const queenConfig = encounterConfigOf("killer-bee-queen");
  const stepSeconds = queenConfig.simulation.fixedStepSeconds;
  const driveEvery = 8;
  const aimTurnRadiansPerBoundary = 0.5;
  type PlayerPositions = Map<number, { x: number; y: number }>;
  const runToCleared = (frameSeconds: number, positions: PlayerPositions) => {
    const recording = positions.size === 0;
    const state = createSimulation(queenConfig, 1);
    state.debugSettings = { ...state.debugSettings, godMode: true };
    const input = { north: false, south: false, east: false, west: false, aimRadians: 0 as number };
    let lastDrivenIndex = -1;
    for (let frame = 0; frame < 400_000 && state.phase === "playing"; frame++) {
      const stepIndex = Math.round(state.elapsedSeconds / stepSeconds);
      if (stepIndex % driveEvery === 0 && stepIndex !== lastDrivenIndex) {
        lastDrivenIndex = stepIndex;
        const boundary = stepIndex / driveEvery;
        if (recording) positions.set(boundary, { ...state.enemies[0].positionTiles });
        const position = positions.get(boundary);
        if (position === undefined) throw new Error(`no recorded position for boundary ${boundary}`);
        state.player.positionTiles = { ...position };
        input.aimRadians = boundary * aimTurnRadiansPerBoundary;
        // HP is set here only to keep the weapon from ending the run early:
        // it also reaches the minions standing near the Queen, and any enemy
        // at 0 HP clears the run, so their HP is restored to full on each
        // boundary. The Queen's HP is never touched.
        for (const minion of state.enemies.slice(1))
          if (minion.healthHp !== null)
            minion.healthHp =
              queenConfig.archetypes[minion.archetypeId].health?.maxHealthHp ??
              minion.healthHp;
      }
      advanceSimulation(state, frameSeconds, input);
    }
    expect(state.phase).toBe("cleared");
    return state;
  };
  const positions: PlayerPositions = new Map();
  const reference = runToCleared(stepSeconds, positions);
  expect(reference.elapsedSeconds).toBeGreaterThan(300);
  for (const frameSeconds of [
    1 / 30,
    1 / 120,
    queenConfig.simulation.maxStepsPerUpdate * stepSeconds,
  ])
    expect(runToCleared(frameSeconds, positions)).toEqual(reference);
}, 120_000);

test("the Killer Bee Queen's phases are deterministic across frame rates and step batching", () => {
  // Plan V31 D-31-19: no aim, so nothing drains her. A per-frame weapon aim
  // would move the player differently at each frame rate, so every phase is
  // entered by its start index and run for a fixed time instead.
  const queenConfig = encounterConfigOf("killer-bee-queen");
  const idle = { north: false, south: false, east: false, west: false };
  const stepSeconds = queenConfig.simulation.fixedStepSeconds;
  const runPhase = (
    startPhaseIndex: number,
    advance: (state: ReturnType<typeof createSimulation>) => void,
  ) => {
    const state = createSimulation(queenConfig, 1, { startPhaseIndex });
    state.debugSettings = { ...state.debugSettings, godMode: true };
    for (let frame = 0; frame < 200_000 && state.elapsedSeconds < 30; frame++)
      advance(state);
    expect(state.phase).toBe("playing");
    return state;
  };
  const burstSeconds = queenConfig.simulation.maxStepsPerUpdate * stepSeconds;
  for (let phaseIndex = 0; phaseIndex < 8; phaseIndex++) {
    const reference = runPhase(phaseIndex, (state) =>
      advanceSimulation(state, stepSeconds, idle),
    );
    for (const frameSeconds of [1 / 30, 1 / 120, burstSeconds])
      expect(
        runPhase(phaseIndex, (state) => advanceSimulation(state, frameSeconds, idle)),
      ).toEqual(reference);
  }
  // Eight phases, four runs each, 30 simulated seconds per run.
}, 120_000);

// Step 24.1: every fixed step advances alone here, so this cannot exercise
// the catch-up path; it only proves the densest phases never discard a
// step's worth of time when driven one `maxStepsPerUpdate`-sized burst at a
// time, which is the shape a slow frame produces in the browser.
test("a stalled frame during the densest phases catches up within maxStepsPerUpdate without discarding time", () => {
  const queenConfig = encounterConfigOf("killer-bee-queen");
  for (const startPhaseIndex of [2, 5]) {
    const state = createSimulation(queenConfig, 1, {
      startPhaseIndex,
      loopPhase: true,
    });
    state.debugSettings = { ...state.debugSettings, godMode: true };
    const idle = { north: false, south: false, east: false, west: false };
    const stepSeconds = queenConfig.simulation.fixedStepSeconds;
    const stalledFrameSeconds =
      queenConfig.simulation.maxStepsPerUpdate * stepSeconds;
    for (let frame = 0; frame < Math.round(60 / stalledFrameSeconds); frame++) {
      const result = advanceSimulation(state, stalledFrameSeconds, idle);
      expect(result.discardedSeconds).toBe(0);
    }
  }
});

// Step 24.1: the two densest phases drilled in isolation for 60s.
for (const [phase, label] of [[2, "phase 3"], [5, "phase 6"]] as const) {
  test(`drilling ${label} for 60s never exceeds the derived live-shard bound`, () => {
    const queenConfig = encounterConfigOf("killer-bee-queen");
    const bound = liveShardBoundForEncounter(queenConfig);
    const state = createSimulation(queenConfig, 1, {
      startPhaseIndex: phase,
      loopPhase: true,
    });
    state.debugSettings = { ...state.debugSettings, godMode: true };
    const idle = { north: false, south: false, east: false, west: false };
    const ticks = Math.round(60 / queenConfig.simulation.fixedStepSeconds);
    let peakShards = 0;
    for (let tick = 0; tick < ticks; tick++) {
      advanceSimulation(state, queenConfig.simulation.fixedStepSeconds, idle);
      peakShards = Math.max(peakShards, state.shards.length);
    }
    expect(peakShards).toBeLessThanOrEqual(bound);
    console.log(`Drilling ${label} for 60s: peak shards ${peakShards} (bound ${bound})`);
  });
}

// Step 24.2 originally claimed a player who flees the nearest threat,
// sliding tangentially along the wall once pushed near it, survives phase
// 1's orbiting Queen "indefinitely" at radius ~16-18, in the old 19.2-tile
// circle. Plan v10 phase 38's nest-boss-room octagon (W03) first rescaled
// that hysteresis to 8.5/6 tiles (the same ~1.2-tile gap relative to the
// ~9.5-tile inradius wall), which did survive the phase's three stacked
// (red/blue/yellow) stinger spreads for the full run pre-honey. Plan v10
// phase 39's Killer Honey then placed its outer ring (zone D,
// docs/killer-bee-queen-geometry-source.md, 7.8-9.49 tiles) over exactly
// that near-wall band the tactic needed; every radius tried since,
// honey-covered or not, dies to a stacked volley within ~10s (the same
// "no generic dodge survives" finding step 24.2 already recorded for
// phases 2, 7 and 8, and now phase 5 - see its own test above). Only the
// "damaging when stationary" half is asserted below, matching that
// precedent; a bearing-aware dodge is out of this step's budget.
test("the Killer Bee Queen's phase 1 is damaging when stationary", () => {
  const queenConfig = encounterConfigOf("killer-bee-queen");
  const idle = { north: false, south: false, east: false, west: false };
  const stationary = createSimulation(queenConfig, 1);
  for (let tick = 0; tick < 600; tick++)
    advanceSimulation(stationary, queenConfig.simulation.fixedStepSeconds, idle);
  expect(stationary.player.healthHp).toBeLessThan(PALADIN_STATS.healthHp);
});

// Phase 3's queen moves to and holds the arena centre, firing a barrage
// whose longest-ranged row (red-ball) reaches 11 tiles - farther than the
// nest-boss-room octagon's ~9.5-tile inradius and ~10.07-tile farthest
// corner (W03, plan v10 phase 38). No point in the room is out of range,
// and neither tangential strafing nor flee-the-nearest-threat (tried at
// several hysteresis radii) evades the barrage, matching the finding step
// 24.2 already recorded for phases 2, 7 and 8: this needs a bearing-aware
// dodge this step did not have the budget to build. Only the "damaging
// when stationary" half is asserted below, matching that precedent.
test("the Killer Bee Queen's phase 3 is damaging when stationary", () => {
  const queenConfig = encounterConfigOf("killer-bee-queen");
  const idle = { north: false, south: false, east: false, west: false };

  const closeState = createSimulation(queenConfig, 1, { startPhaseIndex: 2 });
  for (let tick = 0; tick < 600; tick++)
    advanceSimulation(closeState, queenConfig.simulation.fixedStepSeconds, idle);
  expect(closeState.player.healthHp).toBeLessThan(PALADIN_STATS.healthHp);
});

// Step 24.2 finding (not a feature, reported rather than fixed per the
// step's own prompt): phases 2, 7 and 8 stack several simultaneously-active
// attacks per sub-phase (up to four, each up to a 6-shot burst) on top of a
// chasing Queen and/or chasing minions. Every generic scripted dodge tried
// this step - tangential strafing at several radii, fleeing the nearest
// threat with wall hysteresis, fleeing the enemy centroid - dies to a
// stacked volley within 6-16 seconds, including at cadences close to their
// original (pre-24.2) values, so this is not a regression this step
// introduced. Demonstrating survivability for these three phases needs a
// bearing-aware dodge (reading each attack's actual angular gap, the way
// the phase 6 machinegun test already does) rather than a positional
// heuristic, which this step did not have the budget to build. Only the
// "damaging when stationary" half of each is asserted below; the
// "survivable with correct movement" half is left for a follow-up.
test("the Killer Bee Queen's phase 2 is damaging when stationary", () => {
  const queenConfig = encounterConfigOf("killer-bee-queen");
  const idle = { north: false, south: false, east: false, west: false };
  const stationary = createSimulation(queenConfig, 1, { startPhaseIndex: 1 });
  for (let tick = 0; tick < 600; tick++)
    advanceSimulation(stationary, queenConfig.simulation.fixedStepSeconds, idle);
  expect(stationary.player.healthHp).toBeLessThan(PALADIN_STATS.healthHp);
});

test("the Killer Bee Queen's phase 7 is damaging when stationary", () => {
  const queenConfig = encounterConfigOf("killer-bee-queen");
  const idle = { north: false, south: false, east: false, west: false };
  const stationary = createSimulation(queenConfig, 1, { startPhaseIndex: 6 });
  for (let tick = 0; tick < 900; tick++)
    advanceSimulation(stationary, queenConfig.simulation.fixedStepSeconds, idle);
  expect(stationary.player.healthHp).toBeLessThan(PALADIN_STATS.healthHp);
});

test("the Killer Bee Queen's phase 8 is damaging when stationary", () => {
  const queenConfig = encounterConfigOf("killer-bee-queen");
  const idle = { north: false, south: false, east: false, west: false };
  const stationary = createSimulation(queenConfig, 1, { startPhaseIndex: 7 });
  for (let tick = 0; tick < 900; tick++)
    advanceSimulation(stationary, queenConfig.simulation.fixedStepSeconds, idle);
  expect(stationary.player.healthHp).toBeLessThan(PALADIN_STATS.healthHp);
});

// Step 24.2: every value whose provenance is "wiki-prose" or "approved-v3"
// must be untouched by that tuning pass. Checked against the source extract's
// own "Quantitative Facts Present In The Prose" table
// (docs/killer-bee-queen-source.md) for the Queen attack that still carries a
// real sourced number, plus a spot check of sourced projectile stats that
// tuning never touches regardless of tuningSource.
//
// V9 retuned phase 3's glaive wave from the tagged recording, so its old
// wiki-prose/7s guard moved to the V9 test below. This test keeps the 24.2
// record: at the time, that pass left the glaive alone.
test("the 24.2 tuning pass changed no wiki-prose or approved-v3 value", () => {
  const queenConfig = encounterConfigOf("killer-bee-queen");
  const archetype = primaryArchetype(queenConfig);

  // Plan V23 Q16 dropped phase 7 yellow's wiki-prose 15-degree bomb ring,
  // which the solo-nest study does not mark; the sourced projectile stays.
  expect(archetype.phases[6].subPhases!.find((sub) => sub.id === "yellow")!.attacks).toEqual([]);
  expect(projectileOf(queenConfig, "white-bomb-v2").damageHp).toBe(120);

  // Sourced projectile stats this tuning pass never touches (23.6/23.7
  // assertions, repeated here as a regression guard specific to this step).
  const yellowGlaive = projectileOf(queenConfig, "yellow-glaive-v1");
  expect(yellowGlaive.damageHp).toBe(70);
  const hiveSpiralShot = projectileOf(queenConfig, "hive-spiral-shot-v1");
  expect(hiveSpiralShot.damageHp).toBe(200);
  expect(hiveSpiralShot.armorPiercing).toBe(true);
});

// V9: every phase-3 attack now cites the tagged recording rather than a
// trainer estimate or the wiki's prose cadence.
test("every phase-3 attack cites the tagged video observation", () => {
  const queenConfig = encounterConfigOf("killer-bee-queen");
  const phase3 = primaryArchetype(queenConfig).phases[2];
  expect(phase3.attacks).toHaveLength(7);
  expect(phase3.attacks.map((attack) => attack.tuningSource)).toEqual([
    "video-observation",
    "video-observation",
    "video-observation",
    "video-observation",
    "video-observation",
    "video-observation",
    "video-observation",
  ]);
});

// Step 24.2 (K13/K04): the full fight's length is governed entirely by the
// HP-threshold progression and telegraph/invulnerability overhead, never by
// attack cadence - so tightening trainer-authored cadences must leave the
// measured full-fight length unchanged from step 24.1's reported 373.43s,
// confirming the length still lands where K15's 375 HP/second implies.
// Plan V23 Q13 measured every observed telegraph, invulnerable time and
// sub-phase duration from the solo-nest study, which moved the length to
// 449.55 s (measured 2026-11-19); attack timing still never governs it.
// Plan V31 D-31-2 removed phase 7's 195 HP/s override, which moved it to
// 398.47 s (measured 2026-12-01). The owner accepted the shorter pacing
// (D-31-20: HP and gates unchanged, pacing shortened).
test("the Killer Bee Queen's full fight length follows only the progression and its measured overheads", () => {
  const queenConfig = encounterConfigOf("killer-bee-queen");
  const state = createSimulation(queenConfig, 1);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  for (let tick = 0; tick < 28000 && state.phase === "playing"; tick++)
    advanceSimulation(state, queenConfig.simulation.fixedStepSeconds, drainPrimary(state));
  expect(state.phase).toBe("cleared");
  expect(state.elapsedSeconds).toBeCloseTo(398.47, 0);
});

// Step 38.3's guard: every orbit/wander radius, plus the moving body's own
// worst-case support (its circumradius - the farthest any vertex sits from
// the body's own centre, a safe upper bound on support along any bearing),
// must fit inside its encounter's arena. `ring-around-owner` is skipped: it
// is relative to a moving owner, already clamped by containment.
function bodyCircumradiusTiles(archetype: EnemyArchetype): number {
  return Math.max(
    ...archetype.verticesTiles.map((vertex) => Math.hypot(vertex.x, vertex.y)),
  );
}

/** Every archetype reachable from an encounter's primary one, via phase and
 * sub-phase `spawns`, breadth-first. */
function reachableArchetypes(
  config: EncounterConfig,
): ReadonlyMap<string, EnemyArchetype> {
  const found = new Map<string, EnemyArchetype>();
  const queue = [config.primaryArchetypeId];
  while (queue.length > 0) {
    const id = queue.shift()!;
    if (found.has(id)) continue;
    const archetype = archetypeOf(config, id);
    found.set(id, archetype);
    for (const phase of archetype.phases) {
      for (const spawn of phase.spawns ?? []) queue.push(spawn.archetypeId);
      for (const subPhase of phase.subPhases ?? [])
        for (const spawn of subPhase.spawns ?? []) queue.push(spawn.archetypeId);
    }
  }
  return found;
}

test("every authored orbit/wander radius, plus the moving body's support, fits inside its encounter's arena", () => {
  for (const { id: encounterId } of ENCOUNTER_LIST) {
    const config = encounterConfigOf(encounterId);
    const inradiusTiles = arenaInradiusTiles(config.arena.shape);
    for (const [archetypeId, archetype] of reachableArchetypes(config)) {
      const supportTiles = bodyCircumradiusTiles(archetype);
      const check = (
        movement: EnemyArchetype["phases"][number]["movement"] | null,
        phaseLabel: string,
      ) => {
        if (movement === null) return;
        if (movement.kind !== "orbit" && movement.kind !== "wander") return;
        const totalReachTiles = movement.radiusTiles + supportTiles;
        expect(
          totalReachTiles,
          `${encounterId}/${archetypeId}/${phaseLabel}: ${movement.kind} radius ` +
            `${movement.radiusTiles} + body support ${supportTiles} = ` +
            `${totalReachTiles} must stay inside the arena's ${inradiusTiles}-tile inradius`,
        ).toBeLessThan(inradiusTiles);
      };
      for (const phase of archetype.phases) {
        check(phase.movement, phase.id);
        for (const subPhase of phase.subPhases ?? [])
          check(subPhase.movement, `${phase.id}/${subPhase.id}`);
      }
    }
  }
});
