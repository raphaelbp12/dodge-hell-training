// Test support (plan V22 A07): the projectile catalog, split by motion
// kind and by the bomb type, for property-test generators.
import { ENCOUNTER_CONFIGS } from "../config/encounter/authored";
import { ENCOUNTER_CONFIG } from "../config/encounter/build";
import { type AttackSpec, type CadencedAttackSpec, type BombSpec, type BulletSpec, type EncounterConfig, type EnemyArchetype, type PhaseSpec, type SubPhaseSpec } from "../config/encounter/types";
import { primaryArchetype } from "../config/encounter/lookup";
import type { AttackMarks } from "../config/encounter/types";
import type { SimulationInput } from "../models";
import { derivedMarkPeriod } from "./marks";
import { advanceSimulation, createSimulation } from "./simulation";

export type CatalogEntry<Spec> = Readonly<{
  encounterId: string;
  config: EncounterConfig;
  projectile: Spec;
}>;

const bullets: CatalogEntry<BulletSpec>[] = [];
const bombs: CatalogEntry<BombSpec>[] = [];
for (const [encounterId, config] of Object.entries(ENCOUNTER_CONFIGS)) {
  for (const projectile of Object.values(config.projectiles)) {
    if (projectile.type === "bomb")
      bombs.push({ encounterId, config, projectile });
    else bullets.push({ encounterId, config, projectile });
  }
}

/**
 * No shipped projectile uses the `turning`, `wavy`, `accelerating` or `path` motion today, so a derived
 * variant of the first shipped linear bullet stands in for each missing kind.
 * The values are the source rows already used by `projectiles.test.ts`: turning
 * at 70 degrees per second and wavy at 0.8 tiles and 1 Hz, both over 16 tiles.
 * They are test inputs, not gameplay values.
 */
function derivedCurvedEntries(): CatalogEntry<BulletSpec>[] {
  const template = bullets.find((entry) => entry.projectile.motion.kind === "linear");
  if (!template) return [];
  const present = new Set(bullets.map((entry) => entry.projectile.motion.kind));
  const derived: CatalogEntry<BulletSpec>[] = [];
  const withProjectile = (projectile: BulletSpec): CatalogEntry<BulletSpec> => ({
    ...template,
    config: {
      ...template.config,
      projectiles: { ...template.config.projectiles, [projectile.id]: projectile },
    },
    projectile,
  });
  if (!present.has("turning"))
    derived.push(
      withProjectile({
        ...template.projectile,
        id: `${template.projectile.id}-derived-turning`,
        motion: { kind: "turning", rangeTiles: 16, turnRateDegreesPerSecond: 70 },
      }),
    );
  if (!present.has("wavy"))
    derived.push(
      withProjectile({
        ...template.projectile,
        id: `${template.projectile.id}-derived-wavy`,
        motion: { kind: "wavy", rangeTiles: 16, amplitudeTiles: 0.8, frequencyHz: 1 },
      }),
    );
  if (!present.has("accelerating"))
    derived.push(
      withProjectile({
        ...template.projectile,
        id: `${template.projectile.id}-derived-accelerating`,
        motion: {
          kind: "accelerating",
          rangeTiles: 16,
          delaySeconds: 0.5,
          accelerationTilesPerSecondSquared: 4,
          finalSpeedTilesPerSecond: template.projectile.speedTilesPerSecond + 4,
        },
      }),
    );
  if (!present.has("path"))
    derived.push(
      withProjectile({
        ...template.projectile,
        id: `${template.projectile.id}-derived-path`,
        motion: {
          kind: "path",
          legs: [{ seconds: 0.5 }, { seconds: 1, turnDegrees: 90, turnRateDegreesPerSecond: 40, endSpeedTilesPerSecond: 1 }],
        },
      }),
    );
  return derived;
}
bullets.push(...derivedCurvedEntries());

export const SHIPPED_BOMBS: readonly CatalogEntry<BombSpec>[] = bombs;

/** Shipped bullets of one motion kind. */
export function shippedBullets(
  kind: BulletSpec["motion"]["kind"],
): readonly CatalogEntry<BulletSpec>[] {
  return bullets.filter((entry) => entry.projectile.motion.kind === kind);
}

export const SHIPPED_BULLETS: readonly CatalogEntry<BulletSpec>[] = bullets;

/** Narrows a shipped attack to its cadence form; throws on a marked attack (plan V23 Q10). */
export function cadenced<T extends AttackSpec>(attack: T | undefined): T & CadencedAttackSpec {
  if (!attack || attack.cadence === undefined) throw new Error("expected a cadence attack");
  return attack as T & CadencedAttackSpec;
}

/**
 * Plan V30 D-30-4 to D-30-9: each attack's effective repeat period, in the
 * order of `attacks`. An authored `periodSeconds` wins and stays out of the
 * maximum. Every other marked attack, single-mark ones included, uses the
 * segment's derived period: the largest cycle `lastMark + (lastMark -
 * firstMark) / (markCount - 1)` among those with two or more marks, counted
 * over the flattened mark list. An attack without marks has no period.
 * Returns `undefined` when no attack yields a cycle and no period is derived
 * (the open edge of plan V30: an all-single-mark segment).
 * Test-only: production calls `derivedMarkPeriod`.
 */
export function effectiveMarkPeriods(
  attacks: readonly Readonly<{ marks?: AttackMarks }>[],
): (number | undefined)[] | undefined {
  const derived = derivedMarkPeriod(attacks);
  if (derived === undefined) return undefined;
  return attacks.map(({ marks }) =>
    marks === undefined ? undefined : (marks.periodSeconds ?? derived),
  );
}

/** A player input with no key held. */
export const IDLE_INPUT: SimulationInput = { north: false, south: false, east: false, west: false };

/** The fixed step shared by the shipped config and every config derived from it. */
export const STEP_SECONDS = ENCOUNTER_CONFIG.simulation.fixedStepSeconds;

/** A run with `godMode` set, so the player cannot be hurt. */
export function startGodMode(config: EncounterConfig, seed = 1, godMode = true) {
  const state = createSimulation(config, seed);
  state.debugSettings = { ...state.debugSettings, godMode };
  return state;
}

/** Advances a run `count` steps of `stepSeconds` with no input. */
export function advanceIdle(state: Parameters<typeof advanceSimulation>[0], stepSeconds: number, count = 1): void {
  for (let i = 0; i < count; i++) advanceSimulation(state, stepSeconds, IDLE_INPUT);
}

// Leucoryx counter values from docs/leucoryx-encounter.md v7, shared by its data, simulation and soak tests.

/** Converts a raw source pixel to arena tiles: playable rectangle centre (1632, 1536), 64 px per tile. */
export const leucoryxTiles = (rawX: number, rawY: number) => ({ x: (rawX - 1632) / 64, y: (rawY - 1536) / 64 });

/** Sheet section 3: the 16 guns as raw pixel x, y and heading in degrees, in table order. */
export const LEUCORYX_RAW_GUNS = [
  [864, 832, 0],
  [864, 704, 0],
  [864, 576, 0],
  [864, 448, 0],
  [2400, 896, 180],
  [2400, 768, 180],
  [2400, 640, 180],
  [2400, 512, 180],
  [864, 2560, 0],
  [864, 2432, 0],
  [864, 2304, 0],
  [864, 2176, 0],
  [2400, 2624, 180],
  [2400, 2496, 180],
  [2400, 2368, 180],
  [2400, 2240, 180],
] as const;

/** Sheet section 5: the three 25-bit tank templates, indexed i + 12 for i = -12..12. */
export const LEUCORYX_TANK_TEMPLATES = [
  "1 1 1 1 1 1 0 0 1 1 1 0 0 0 1 1 1 0 0 1 1 1 1 1 1",
  "1 1 0 0 0 0 0 1 1 1 1 1 1 1 1 1 1 1 0 0 0 0 0 1 1",
  "0 0 0 1 1 1 1 1 0 0 1 1 1 1 1 0 0 1 1 1 1 1 0 0 0",
].map((row) => row.split(" ").map(Number));

/** Sheet section 5: 17 portal columns x = -11.76 + 1.47i, two decimals as authored (`+ 0` turns -0 into 0). */
export const LEUCORYX_PORTAL_COLUMNS = Array.from({ length: 17 }, (_, i) => Number((-11.76 + 1.47 * i).toFixed(2)) + 0);
/** Sheet section 5: 24 portal rows y = -17.25 + 1.5k. */
export const LEUCORYX_PORTAL_ROWS = Array.from({ length: 24 }, (_, k) => -17.25 + 1.5 * k);
/** Sheet section 5: phase p takes the rows with k mod 3 = p, top row first and x ascending. */
export const LEUCORYX_PORTAL_PATTERNS = [0, 1, 2].map((phase) =>
  LEUCORYX_PORTAL_ROWS.filter((_, k) => k % 3 === phase).flatMap((y) =>
    LEUCORYX_PORTAL_COLUMNS.map((x) => ({ x, y })),
  ),
);

const PRIMARY = primaryArchetype(ENCOUNTER_CONFIG);

/** Test base config: the player's weapon deals 10 HP/s (D-31-19: damage comes through the weapon path). */
const BASE_DPS = 10;
export function withWeaponDps(config: EncounterConfig, dps: number): EncounterConfig {
  return {
    ...config,
    player: { ...config.player, weapon: { ...config.player.weapon, dpsHpPerSecond: dps } },
  };
}
export const TEST_CONFIG = withWeaponDps(ENCOUNTER_CONFIG, BASE_DPS);

export const PRIMARY_ATTACK = cadenced(PRIMARY.phases[0].attacks[0]);
export const STATIONARY_MOVEMENT = { kind: "stationary" as const };

/**
 * An owner archetype with one phase that cycles between two sub-phases
 * (step 22.4). `sub0`/`sub1` overrides let each test tailor duration,
 * invulnerability, movement override and spawns independently.
 */
export function ownerConfig(
  sub0: Partial<SubPhaseSpec> = {},
  sub1: Partial<SubPhaseSpec> = {},
  extraArchetypes: Readonly<Record<string, EnemyArchetype>> = {},
  maxConcurrentMinions = ENCOUNTER_CONFIG.maxConcurrentMinions,
): EncounterConfig {
  const subPhases: SubPhaseSpec[] = [
    {
      id: "sub0",
      durationSeconds: 2 * STEP_SECONDS,
      telegraphSeconds: 0,
      invulnerableOnEnterSeconds: 0,
      movement: null,
      attacks: [{ ...PRIMARY_ATTACK, id: "sub0-attack" }],
      spawns: null,
      ...sub0,
    },
    {
      id: "sub1",
      durationSeconds: 2 * STEP_SECONDS,
      telegraphSeconds: 0,
      invulnerableOnEnterSeconds: 0,
      movement: null,
      attacks: [{ ...PRIMARY_ATTACK, id: "sub1-attack" }],
      spawns: null,
      ...sub1,
    },
  ];
  const phases: PhaseSpec[] = [
    {
      id: "p1",
      enterAtHpFraction: 1,
      exitAfterSeconds: null,
      telegraphSeconds: 0,
      invulnerableOnEnterSeconds: 0,
      telegraphColor: "amber",
      movement: STATIONARY_MOVEMENT,
      progression: { kind: "none" },
      subPhases,
      spawns: null,
      attacks: [{ ...PRIMARY_ATTACK, id: "owner-attack" }],
    },
  ];
  const archetype: EnemyArchetype = {
    ...PRIMARY,
    health: {
      maxHealthHp: 100000,
      progression: { kind: "none" },
    },
    phases,
  };
  return withWeaponDps(
    {
      ...TEST_CONFIG,
      maxConcurrentMinions,
      archetypes: { [PRIMARY.id]: archetype, ...extraArchetypes },
    },
    1000,
  );
}
