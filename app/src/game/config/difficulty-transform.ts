import type { Difficulty } from "./difficulties";
import { difficultySpecOf } from "./difficulties";
import { validateAttackTiming } from "./validate/attack";
import type {
  AttackMarks,
  AttackSpec,
  EncounterConfig,
  EnemyArchetype,
  PhaseSpec,
  ProjectileSpec,
  SubPhaseSpec,
} from "./encounter/types";

/** The three multipliers one difficulty level applies (Plan V54 DC-V54-4). */
export type DifficultyMultipliers = Readonly<{
  fireRateMultiplier: number;
  damageMultiplier: number;
  healthMultiplier: number;
}>;

// Some shipped damage is fractional (77.5); at 1 the value stays as authored so the baseline is the identity.
const wholeHp = (value: number, multiplier: number): number =>
  multiplier === 1 ? value : Math.round(value * multiplier);

function scaleCadence(cadence: AttackSpec["cadence"], rate: number): AttackSpec["cadence"] {
  if (cadence === undefined) return cadence;
  if (cadence.kind === "probabilistic")
    return { ...cadence, attemptEverySeconds: cadence.attemptEverySeconds / rate };
  const { cooldownAfterLastShotSeconds, cooldownChoicesSeconds, cooldownRamp, cooldownStepRamp } = cadence;
  return {
    ...cadence,
    ...(cooldownAfterLastShotSeconds === undefined
      ? {}
      : { cooldownAfterLastShotSeconds: cooldownAfterLastShotSeconds / rate }),
    ...(cooldownChoicesSeconds === undefined
      ? {}
      : { cooldownChoicesSeconds: cooldownChoicesSeconds.map((seconds) => seconds / rate) }),
    // The ramp's start and step timing stay put; every shortening is a cooldown duration (or its rate) and scales.
    ...(cooldownRamp === undefined
      ? {}
      : {
          cooldownRamp: {
            ...cooldownRamp,
            shortenSecondsPerSecond: cooldownRamp.shortenSecondsPerSecond / rate,
            maxShortenSeconds: cooldownRamp.maxShortenSeconds / rate,
          },
        }),
    ...(cooldownStepRamp === undefined
      ? {}
      : {
          cooldownStepRamp: {
            ...cooldownStepRamp,
            shortenSeconds: cooldownStepRamp.shortenSeconds / rate,
            maxShortenSeconds: cooldownStepRamp.maxShortenSeconds / rate,
          },
        }),
  } as AttackSpec["cadence"];
}

/** DC-V54-7: gaps scale about the segment's earliest marked offset; the lead-in stays put. */
function scaleMarks(marks: AttackMarks, anchor: number, rate: number): AttackMarks {
  // At 1 the offsets are returned as authored: the arithmetic below would add float noise.
  const move = (offset: number) => (rate === 1 ? offset : anchor + (offset - anchor) / rate);
  return {
    ...marks,
    bursts: marks.bursts.map((burst) => burst.map(move)),
    ...(marks.periodSeconds === undefined ? {} : { periodSeconds: marks.periodSeconds / rate }),
    ...(marks.stopAfterSeconds === undefined ? {} : { stopAfterSeconds: move(marks.stopAfterSeconds) }),
  };
}

function scaleSegmentAttacks(attacks: readonly AttackSpec[], rate: number): readonly AttackSpec[] {
  let anchor = Infinity;
  for (const attack of attacks)
    if (attack.marks !== undefined)
      for (const burst of attack.marks.bursts) for (const offset of burst) anchor = Math.min(anchor, offset);
  return attacks.map((attack) =>
    attack.marks === undefined
      ? ({ ...attack, ...(attack.cadence === undefined ? {} : { cadence: scaleCadence(attack.cadence, rate) }) } as AttackSpec)
      : { ...attack, marks: scaleMarks(attack.marks, anchor, rate) },
  );
}

function scaleSubPhase(subPhase: SubPhaseSpec, rate: number): SubPhaseSpec {
  return { ...subPhase, attacks: scaleSegmentAttacks(subPhase.attacks, rate) };
}

function scalePhase(phase: PhaseSpec, multipliers: DifficultyMultipliers): PhaseSpec {
  const { fireRateMultiplier: rate, damageMultiplier: damage, healthMultiplier: health } = multipliers;
  return {
    ...phase,
    attacks: scaleSegmentAttacks(phase.attacks, rate),
    ...(phase.variants === undefined
      ? {}
      : {
          variants: phase.variants.map((variant) => ({
            ...variant,
            attacks: scaleSegmentAttacks(variant.attacks, rate),
          })),
        }),
    subPhases: phase.subPhases === null ? null : phase.subPhases.map((subPhase) => scaleSubPhase(subPhase, rate)),
    ...(phase.contactDamageHp === undefined ? {} : { contactDamageHp: wholeHp(phase.contactDamageHp, damage) }),
    ...(phase.healPerLivingMinion === undefined
      ? {}
      : {
          healPerLivingMinion: {
            ...phase.healPerLivingMinion,
            amountHp: wholeHp(phase.healPerLivingMinion.amountHp, health),
          },
        }),
  };
}

function scaleArchetype(archetype: EnemyArchetype, multipliers: DifficultyMultipliers): EnemyArchetype {
  const { damageMultiplier: damage, healthMultiplier: health } = multipliers;
  return {
    ...archetype,
    contactDamageHp: wholeHp(archetype.contactDamageHp, damage),
    ...(archetype.health === undefined
      ? {}
      : { health: { ...archetype.health, maxHealthHp: wholeHp(archetype.health.maxHealthHp, health) } }),
    ...(archetype.selfHeal === undefined
      ? {}
      : { selfHeal: { ...archetype.selfHeal, amountHp: wholeHp(archetype.selfHeal.amountHp, health) } }),
    phases: archetype.phases.map((phase) => scalePhase(phase, multipliers)),
  };
}

const mapValues = <T, R>(record: Readonly<Record<string, T>>, map: (value: T) => R): Record<string, R> =>
  Object.fromEntries(Object.entries(record).map(([key, value]) => [key, map(value)]));

/**
 * Plan V54 DC-V54-6 to DC-V54-9: a new configuration with a difficulty's damage, health and
 * fire-rate multipliers applied. Pure; it is the only place a multiplier is read. It does not set
 * `rulesVersion` or `surviveSeconds`.
 */
export function applyDifficultyMultipliers(
  config: EncounterConfig,
  multipliers: DifficultyMultipliers,
): EncounterConfig {
  const result: EncounterConfig = {
    ...config,
    projectiles: mapValues(
      config.projectiles,
      (projectile): ProjectileSpec => ({
        ...projectile,
        damageHp: wholeHp(projectile.damageHp, multipliers.damageMultiplier),
      }),
    ),
    archetypes: mapValues(config.archetypes, (archetype) => scaleArchetype(archetype, multipliers)),
  };
  assertScaledValues(result, multipliers);
  return result;
}

const wholeNumberAtLeast = (value: number, minimum: number, inclusive: boolean): boolean =>
  Number.isFinite(value) && Number.isInteger(value) && (inclusive ? value >= minimum : value > minimum);

function assertDamage(value: number, path: string): void {
  if (!wholeNumberAtLeast(value, 0, true)) throw new RangeError(`${path} damage must be a finite whole number >= 0`);
}

function assertSegment(attacks: readonly AttackSpec[], path: string): void {
  attacks.forEach((attack, index) => validateAttackTiming(attack, `${path}.attacks[${index}]`));
}

/**
 * Plan V54 DC-V54-31 (approved deviation): only the scaled values are checked, and directly, not
 * through `validateEncounterConfig`, which most shipped static configurations never passed as a whole.
 * A multiplier of 1 leaves its values as authored, so that check is skipped. Each scaled cadence and
 * marks block goes through the authored timing rules; each scaled damage must be a finite whole
 * number >= 0, and each scaled maximum health, self-heal and heal-per-minion amount a finite whole
 * number > 0.
 */
function assertScaledValues(config: EncounterConfig, multipliers: DifficultyMultipliers): void {
  const { fireRateMultiplier: rate, damageMultiplier: damage, healthMultiplier: health } = multipliers;
  if (damage !== 1)
    for (const [id, projectile] of Object.entries(config.projectiles))
      assertDamage(projectile.damageHp, `projectiles.${id}`);
  for (const [id, archetype] of Object.entries(config.archetypes)) {
    const path = `archetypes.${id}`;
    if (damage !== 1) assertDamage(archetype.contactDamageHp, path);
    if (health !== 1 && archetype.health !== undefined && !wholeNumberAtLeast(archetype.health.maxHealthHp, 0, false))
      throw new RangeError(`${path} max health must be a finite whole number > 0`);
    if (health !== 1 && archetype.selfHeal !== undefined && !wholeNumberAtLeast(archetype.selfHeal.amountHp, 0, false))
      throw new RangeError(`${path} self-heal health must be a finite whole number > 0`);
    archetype.phases.forEach((phase, index) => {
      const phasePath = `${path}.phases[${index}]`;
      if (damage !== 1 && phase.contactDamageHp !== undefined) assertDamage(phase.contactDamageHp, phasePath);
      if (
        health !== 1 &&
        phase.healPerLivingMinion !== undefined &&
        !wholeNumberAtLeast(phase.healPerLivingMinion.amountHp, 0, false)
      )
        throw new RangeError(`${phasePath} heal-per-living-minion health must be a finite whole number > 0`);
      if (rate === 1) return;
      assertSegment(phase.attacks, phasePath);
      phase.variants?.forEach((variant, variantIndex) =>
        assertSegment(variant.attacks, `${phasePath}.variants[${variantIndex}]`),
      );
      phase.subPhases?.forEach((subPhase, subIndex) =>
        assertSegment(subPhase.attacks, `${phasePath}.subPhases[${subIndex}]`),
      );
    });
  }
}

/** The shipped transform: a configuration at one named difficulty level (`encounterId` selects the row). */
export function applyDifficulty(
  config: EncounterConfig,
  encounterId: string,
  difficulty: Difficulty,
): EncounterConfig {
  return applyDifficultyMultipliers(config, difficultySpecOf(encounterId, difficulty));
}
