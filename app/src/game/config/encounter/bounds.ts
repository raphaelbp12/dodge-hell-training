import type { ArmPattern } from "../data";
import type {
  AttackCadence,
  AttackMarks,
  AttackPattern,
  AttackSpec,
  EncounterConfig,
  EnemyArchetype,
  ProjectileSpec,
} from "./types";
import { primaryArchetype, projectileOf } from "./lookup";
import { resolveShardLifetime } from "../../simulation/projectiles";

/**
 * Worst-case live shards for one enemy of this archetype: every shard emitted
 * within one shard lifetime. Replaces the retired study's stale literal, and
 * step 17.4 asserts the browser bound against this rather than a hand-picked
 * number.
 */
/** A projectile's lifetime, however its motion kind derives it; a staged shard lives through both stages. */
function lifetimeSecondsOf(
  config: EncounterConfig,
  projectile: ProjectileSpec,
): number {
  if (projectile.type === "bomb") return projectile.travelSeconds;
  if (projectile.motion.kind === "staged")
    return (
      projectile.motion.firstStageSeconds +
      lifetimeSecondsOf(config, projectileOf(config, projectile.motion.nextProjectileId))
    );
  // `resolveShardLifetime` already derives each motion kind's lifetime (range over speed, boomerang, accelerating, step).
  return resolveShardLifetime(projectile).lifetimeSeconds;
}

/**
 * Worst case across every attack of this archetype, summed: each attack
 * fires on its own clock, so an enemy's shard bound is the sum of its
 * attacks' individual bounds, not just the first attack's (G: step 20.1
 * keeps exactly one attack per archetype; this sum already generalises
 * correctly once step 20.2 allows more).
 */
/** Final shots one arm pattern fires, nested without limit (N10). */
function armShotCount(armPattern: ArmPattern | undefined): number {
  if (!armPattern || armPattern.kind === "single") return 1;
  if (armPattern.kind === "ring")
    return armPattern.arms * armShotCount(armPattern.armPattern);
  return armPattern.shots;
}

/**
 * The shortest wait a cadence can produce: the smallest authored cooldown less
 * the most a ramp can take off. Bounds the live-shard count (K11).
 */
export function shortestCooldownSeconds(cadence: AttackCadence): number {
  const cooldowns = cadence.cooldownChoicesSeconds ?? [cadence.cooldownAfterLastShotSeconds ?? 0];
  return (
    Math.min(...cooldowns) -
    (cadence.cooldownRamp?.maxShortenSeconds ?? cadence.cooldownStepRamp?.maxShortenSeconds ?? 0)
  );
}

/** Shots one volley of this pattern fires at once. */
export function shotsPerVolley(pattern: AttackPattern): number {
  if (pattern.kind === "one-of")
    return Math.max(...pattern.patterns.map(shotsPerVolley));
  return pattern.kind === "ring"
    ? pattern.arms * armShotCount(pattern.armPattern)
    : pattern.shots;
}

/**
 * The longest lifetime any shot of this attack can have: across every
 * projectile choice and, for a linear bullet with speed choices, its slowest
 * selected speed (a selected speed replaces the catalog speed).
 */
function longestLifetimeSeconds(config: EncounterConfig, attack: AttackSpec): number {
  const speeds = attack.speedChoicesTilesPerSecond;
  return Math.max(
    ...(attack.projectileChoiceIds ?? [attack.projectileId]).map((id) => {
      const projectile = projectileOf(config, id);
      if (
        speeds === undefined ||
        projectile.type === "bomb" ||
        projectile.motion.kind !== "linear"
      )
        return lifetimeSecondsOf(config, projectile);
      return projectile.motion.rangeTiles / Math.min(...speeds);
    }),
  );
}

/** Worst-case concurrently-live shards one authored attack can sustain. */
export function attackShardBound(
  config: EncounterConfig,
  attack: AttackSpec,
): number {
  const { pattern, cadence } = attack;
  const origins = attack.volleyOrigins;
  const originCount =
    origins?.randomSets !== undefined
      ? Math.max(...origins.randomSets.map((set) => set.indices.length))
      : origins?.companion === undefined
        ? 1
        : 2;
  if (cadence?.kind === "probabilistic") {
    // DC-V47-11: assume every attempt succeeds; the pending emission adds one volley.
    return (
      shotsPerVolley(pattern) *
      originCount *
      (Math.ceil(longestLifetimeSeconds(config, attack) / cadence.attemptEverySeconds) + 1)
    );
  }
  const projectile = projectileOf(config, attack.projectileId);
  if (cadence === undefined)
    return (
      shotsPerVolley(pattern) *
      originCount *
      markedVolleyBound(attack.marks, lifetimeSecondsOf(config, projectile))
    );
  const groupSeconds =
    (cadence.shotsPerBurst - 1) * cadence.shotIntervalSeconds +
    shortestCooldownSeconds(cadence);
  return (
    shotsPerVolley(pattern) *
    originCount *
    cadence.shotsPerBurst *
    Math.ceil(lifetimeSecondsOf(config, projectile) / groupSeconds)
  );
}

/**
 * Worst-case marked volleys alive at once: every volley without a period;
 * with one, a cycle's volleys times the cycles that can overlap one lifetime.
 */
function markedVolleyBound(marks: AttackMarks, lifetimeSeconds: number): number {
  const perCycle = marks.bursts.reduce((sum, burst) => sum + burst.length, 0);
  if (marks.periodSeconds === undefined) return perCycle;
  const flat = marks.bursts.flat();
  const cycleSeconds = flat[flat.length - 1] - flat[0];
  return (
    perCycle *
    (Math.ceil((lifetimeSeconds + cycleSeconds) / marks.periodSeconds) + 1)
  );
}

/** Sum across a concurrently-firing attack set (phase or sub-phase). */
function attackSetShardBound(
  config: EncounterConfig,
  attacks: readonly AttackSpec[],
): number {
  return attacks.reduce(
    (total, attack) => total + attackShardBound(config, attack),
    0,
  );
}

/**
 * Only one phase is ever active per enemy at a time, so the bound is the
 * worst case across an enemy's own phase - the max over phases. Within a
 * phase its own attacks and at most one sub-phase fire concurrently, so a
 * phase's bound sums its own attacks with the max across its sub-phases.
 */
export function liveShardBoundPerEnemy(
  config: EncounterConfig,
  archetype: EnemyArchetype,
): number {
  return Math.max(
    ...archetype.phases.map((phase) => {
      const subPhaseMax = phase.subPhases?.length
        ? Math.max(
            ...phase.subPhases.map((subPhase) =>
              attackSetShardBound(config, subPhase.attacks),
            ),
          )
        : 0;
      const phaseAttacksMax = Math.max(
        attackSetShardBound(config, phase.attacks),
        ...(phase.variants ?? []).map((variant) =>
          attackSetShardBound(config, variant.attacks),
        ),
      );
      return phaseAttacksMax + subPhaseMax;
    }),
  );
}

/**
 * Per encounter: the primary archetype's own bound times its max concurrent
 * enemy count, plus every minion archetype's bound times the shared
 * `maxConcurrentMinions` cap (step 24.1).
 */
export function liveShardBoundForEncounter(config: EncounterConfig): number {
  const primaryBound =
    liveShardBoundPerEnemy(config, primaryArchetype(config)) *
    config.spawns.maxConcurrent;
  const minionBound = Object.entries(config.archetypes)
    .filter(([id]) => id !== config.primaryArchetypeId)
    .reduce(
      (total, [, archetype]) =>
        total + liveShardBoundPerEnemy(config, archetype),
      0,
    );
  return primaryBound + minionBound * config.maxConcurrentMinions;
}

/**
 * Conservative live collision-part bound: the shard bound times the largest
 * compound body in the catalog. The hive shot currently supplies the largest
 * body (58 rectangles), so this is a derived cap rather than a round number.
 */
export function liveCollisionPartBoundForEncounter(
  config: EncounterConfig,
): number {
  const largestBody = Math.max(
    ...Object.values(config.projectiles).map(
      (projectile) => projectile.collisionPartsTiles.length,
    ),
  );
  return liveShardBoundForEncounter(config) * largestBody;
}
