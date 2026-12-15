// Test support (plan V22 A07): the projectile catalog, split by motion
// kind and by the bomb type, for property-test generators.
import { ENCOUNTER_CONFIGS } from "../config/encounter/authored";
import { ENCOUNTER_CONFIG } from "../config/encounter/build";
import { type AttackSpec, type CadencedAttackSpec, type BombSpec, type BulletSpec, type EncounterConfig } from "../config/encounter/types";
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
 * No shipped projectile uses the `turning`, `wavy` or `accelerating` motion today, so a derived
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
