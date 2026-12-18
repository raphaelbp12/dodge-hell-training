import type { AuthoredAttack } from "./attack";
import { validateBody } from "./body";
import type { AuthoredBody } from "./body";
import { validateMovement } from "./movement";
import type { AuthoredMovement } from "./movement";
import type { ConditionApplication } from "../../simulation/conditions";
import type { Vector2 } from "../../models";
import {
  boolean,
  finiteNumber,
  frozenList,
  nonnegativeNumber,
  oneOf,
  optionalField,
  positiveNumber,
  readPoint,
  record,
  reject,
  text,
} from "./primitives";
import { validateConditions } from "./projectile";
import { validateSpawnWaves } from "./spawn-wave";
import type { AuthoredSpawnWave } from "./spawn-wave";
import {
  validateExitWhenSpawnsDestroyed,
  validateHealPerLivingMinion,
  validatePhaseSpawns,
  validatePhaseVariants,
  validateScopeAttacks,
  type AuthoredPhaseHealPerLivingMinion,
  type AuthoredPhaseSpawn,
  type AuthoredPhaseVariant,
} from "./monster-phase";

export type {
  AuthoredPhaseHealPerLivingMinion,
  AuthoredPhaseSpawn,
  AuthoredPhaseVariant,
  AuthoredSpawnPlacement,
} from "./monster-phase";

export type AuthoredProgression = Readonly<{ kind: "none" }>;

export type AuthoredSelfHeal = Readonly<{
  amountHp: number;
  atHpFractions: readonly number[];
}>;

function validateSelfHeal(value: unknown, path: string): AuthoredSelfHeal {
  const selfHeal = record(value, path);
  const amountHp = positiveNumber(selfHeal.amountHp, `${path}.amountHp`);
  if (!Array.isArray(selfHeal.atHpFractions) || selfHeal.atHpFractions.length === 0)
    reject(`${path}.atHpFractions`, "must be a nonempty array of HP fractions");
  const atHpFractions = Object.freeze(
    selfHeal.atHpFractions.map((fraction, index) => {
      const at = `${path}.atHpFractions[${index}]`;
      const number = finiteNumber(fraction, at);
      if (number <= 0 || number > 1) reject(at, "must be in the range (0, 1]");
      return number;
    }),
  );
  return Object.freeze({ amountHp, atHpFractions });
}

export type AuthoredHealth = Readonly<{
  maxHealthHp: number;
  progression: AuthoredProgression;
  /** DC-V35-5: at 0 HP the primary enemy is replaced instead of clearing the run. */
  respawnOnDeath?: boolean;
}>;

export function validateProgression(
  value: unknown,
  path: string,
): AuthoredProgression {
  const progression = record(value, path);
  if (progression.kind === "none") return Object.freeze({ kind: "none" });
  // D-31-2, D-31-18: "simulated-dps" is removed; only the player drains HP.
  reject(`${path}.kind`, 'must be "none" ("simulated-dps" was removed)');
}

function validateHealth(value: unknown, path: string): AuthoredHealth {
  const health = record(value, path);
  return Object.freeze({
    maxHealthHp: positiveNumber(health.maxHealthHp, `${path}.maxHealthHp`),
    progression:
      health.progression === undefined
        ? Object.freeze({ kind: "none" })
        : validateProgression(health.progression, `${path}.progression`),
    ...optionalField(health, "respawnOnDeath", path, boolean),
  });
}

/** Names resolved against the presentation layer's own palette (Phaser owns the hex values). */
export const TELEGRAPH_COLOR_NAMES = [
  "white",
  "amber",
  "red",
  "violet",
  "cyan",
] as const;

export type TelegraphColorName = (typeof TELEGRAPH_COLOR_NAMES)[number];

function validateTelegraphColor(value: unknown, path: string): TelegraphColorName {
  return oneOf(
    text(value, path),
    path,
    TELEGRAPH_COLOR_NAMES,
    `must be one of ${TELEGRAPH_COLOR_NAMES.join(", ")}`,
  );
}

/** Both phases and sub-phases author these two times, adjacent in their results. */
function validateTelegraphTimes(
  scope: Record<string, unknown>,
  path: string,
): Pick<AuthoredSubPhase, "telegraphSeconds" | "invulnerableOnEnterSeconds"> {
  return {
    telegraphSeconds: nonnegativeNumber(
      scope.telegraphSeconds,
      `${path}.telegraphSeconds`,
    ),
    invulnerableOnEnterSeconds: nonnegativeNumber(
      scope.invulnerableOnEnterSeconds,
      `${path}.invulnerableOnEnterSeconds`,
    ),
  };
}

export type AuthoredSubPhase = Readonly<{
  id: string;
  durationSeconds: number;
  telegraphSeconds: number;
  invulnerableOnEnterSeconds: number;
  /** `null` means the phase's own movement continues for this sub-phase. */
  movement: AuthoredMovement | null;
  attacks: readonly AuthoredAttack[];
  spawns: readonly AuthoredPhaseSpawn[] | null;
}>;

function validateSubPhase(
  value: unknown,
  path: string,
  projectileIds: ReadonlySet<string>,
  seenAttackIds: Set<string>,
  maxConcurrentMinions: number,
): AuthoredSubPhase {
  const subPhase = record(value, path);
  if (!Array.isArray(subPhase.attacks))
    reject(`${path}.attacks`, "must be an array of attacks");
  for (const field of ["variants", "retireOnEnter", "healPerLivingMinion"])
    if (subPhase[field] !== undefined)
      reject(`${path}.${field}`, "must only be authored on a top-level phase");
  return Object.freeze({
    id: text(subPhase.id, `${path}.id`),
    durationSeconds: positiveNumber(
      subPhase.durationSeconds,
      `${path}.durationSeconds`,
    ),
    ...validateTelegraphTimes(subPhase, path),
    movement:
      subPhase.movement === undefined || subPhase.movement === null
        ? null
        : validateMovement(subPhase.movement, `${path}.movement`),
    attacks: validateScopeAttacks(
      subPhase.attacks,
      path,
      projectileIds,
      seenAttackIds,
    ),
    spawns: validatePhaseSpawns(
      subPhase.spawns,
      `${path}.spawns`,
      maxConcurrentMinions,
      false,
    ),
  });
}

function validateSubPhases(
  value: unknown,
  path: string,
  projectileIds: ReadonlySet<string>,
  seenAttackIds: Set<string>,
  maxConcurrentMinions: number,
): readonly AuthoredSubPhase[] | null {
  if (value === undefined || value === null) return null;
  return frozenList(
    value,
    path,
    "must be an array of sub-phases",
    "must define at least one sub-phase",
    (subPhase, subPhasePath) =>
      validateSubPhase(
        subPhase,
        subPhasePath,
        projectileIds,
        seenAttackIds,
        maxConcurrentMinions,
      ),
  );
}

export type AuthoredPhase = Readonly<{
  id: string;
  enterAtHpFraction: number;
  exitAfterSeconds: number | null;
  /** DC-V59-26: seconds of the survive clock, counted from the phase's entry. Never with `exitAfterSeconds`. */
  exitAfterClockSeconds?: number;
  /** DC-V60-2: the phase also ends when every enemy of its own `spawns` is destroyed (or `{ count, delaySeconds }` are lost). Needs `exitAfterSeconds`. */
  exitWhenSpawnsDestroyed?:
    | true
    | Readonly<{ count: number; delaySeconds: number }>;
  /** Weighted variants chosen once at entry; only on a non-first phase without sub-phases. */
  variants?: readonly AuthoredPhaseVariant[];
  /** Removes the enemy after entry spawns resolve, e.g. a hive falling at 90% health. */
  retireOnEnter?: true;
  /** Heals the owner per live owner-spawned minion of these archetypes on a phase-relative schedule. */
  healPerLivingMinion?: AuthoredPhaseHealPerLivingMinion;
  telegraphSeconds: number;
  invulnerableOnEnterSeconds: number;
  telegraphColor: TelegraphColorName;
  movement: AuthoredMovement;
  progression: AuthoredProgression | null;
  attacks: readonly AuthoredAttack[];
  subPhases: readonly AuthoredSubPhase[] | null;
  spawns: readonly AuthoredPhaseSpawn[] | null;
  /** Replaces the archetype's contact damage while this phase is active. */
  contactDamageHp?: number;
  /** Replaces the archetype's contact cooldown while this phase is active. */
  contactCooldownSeconds?: number;
}>;

function validatePhase(
  value: unknown,
  path: string,
  projectileIds: ReadonlySet<string>,
  maxConcurrentMinions: number,
): AuthoredPhase {
  const phase = record(value, path);
  if (!Array.isArray(phase.attacks))
    reject(`${path}.attacks`, "must be an array of attacks");
  const enterAtHpFraction = finiteNumber(
    phase.enterAtHpFraction,
    `${path}.enterAtHpFraction`,
  );
  if (enterAtHpFraction <= 0 || enterAtHpFraction > 1)
    reject(`${path}.enterAtHpFraction`, "must be in the range (0, 1]");
  const exitAfterSeconds =
    phase.exitAfterSeconds === null
      ? null
      : positiveNumber(phase.exitAfterSeconds, `${path}.exitAfterSeconds`);
  if (exitAfterSeconds !== null && phase.exitAfterClockSeconds !== undefined)
    reject(`${path}.exitAfterClockSeconds`, "must be absent on a phase with exitAfterSeconds");
  if (phase.retireOnEnter !== undefined && phase.retireOnEnter !== true)
    reject(`${path}.retireOnEnter`, "must be true when present");
  const exitWhenSpawnsDestroyed = validateExitWhenSpawnsDestroyed(
    phase.exitWhenSpawnsDestroyed,
    `${path}.exitWhenSpawnsDestroyed`,
  );
  const seenAttackIds = new Set<string>();
  const attacks = validateScopeAttacks(phase.attacks, path, projectileIds, seenAttackIds);
  const subPhases = validateSubPhases(
    phase.subPhases,
    `${path}.subPhases`,
    projectileIds,
    seenAttackIds,
    maxConcurrentMinions,
  );
  const spawns = validatePhaseSpawns(
    phase.spawns,
    `${path}.spawns`,
    maxConcurrentMinions,
    true,
  );
  const variants = validatePhaseVariants(
    phase.variants,
    `${path}.variants`,
    projectileIds,
    maxConcurrentMinions,
  );
  if (variants !== undefined && subPhases !== null)
    reject(`${path}.variants`, "must not be combined with subPhases");
  if (exitWhenSpawnsDestroyed !== undefined) {
    if (exitAfterSeconds === null)
      reject(`${path}.exitWhenSpawnsDestroyed`, "needs exitAfterSeconds as its time limit");
    if (spawns === null && variants === undefined)
      reject(`${path}.exitWhenSpawnsDestroyed`, "needs phase-level spawns");
    if (variants?.some((variant) => variant.spawns === null))
      reject(
        `${path}.exitWhenSpawnsDestroyed`,
        "needs phase-level spawns in every variant",
      );
  }
  return Object.freeze({
    id: text(phase.id, `${path}.id`),
    enterAtHpFraction,
    exitAfterSeconds,
    ...optionalField(phase, "exitAfterClockSeconds", path, positiveNumber),
    ...(exitWhenSpawnsDestroyed === undefined ? {} : { exitWhenSpawnsDestroyed }),
    ...(variants === undefined ? {} : { variants }),
    ...(phase.retireOnEnter === true ? { retireOnEnter: true as const } : {}),
    ...optionalField(phase, "healPerLivingMinion", path, validateHealPerLivingMinion),
    ...validateTelegraphTimes(phase, path),
    telegraphColor: validateTelegraphColor(
      phase.telegraphColor,
      `${path}.telegraphColor`,
    ),
    movement: validateMovement(phase.movement, `${path}.movement`),
    progression:
      phase.progression === null
        ? null
        : validateProgression(phase.progression, `${path}.progression`),
    attacks,
    subPhases,
    spawns,
    ...optionalField(phase, "contactDamageHp", path, nonnegativeNumber),
    ...optionalField(phase, "contactCooldownSeconds", path, nonnegativeNumber),
  });
}

/**
 * Phases are authored in strictly descending `enterAtHpFraction`, with the
 * first fixed at exactly 1 (K09). Rejects an empty array, a first fraction
 * other than 1, and an ascending or duplicated threshold.
 */
function validatePhases(
  value: unknown,
  path: string,
  projectileIds: ReadonlySet<string>,
  maxConcurrentMinions: number,
): readonly AuthoredPhase[] {
  const phases = frozenList(
    value,
    path,
    "must be an array of phases",
    "must define at least one phase",
    (phase, phasePath) =>
      validatePhase(phase, phasePath, projectileIds, maxConcurrentMinions),
  );
  if (phases[0].enterAtHpFraction !== 1)
    reject(`${path}[0].enterAtHpFraction`, "must be exactly 1");
  if (phases[0].variants !== undefined)
    reject(`${path}[0].variants`, "must only be authored on a non-first phase");
  for (let index = 1; index < phases.length; index++) {
    const previous = phases[index - 1];
    const current = phases[index];
    // A phase costs no health when it exits by duration instead of by
    // threshold (K08/K09), so the next phase may repeat its entry fraction
    // only in that case - step 23.2's phase 6 into phase 7.
    const repeatsAfterScriptedDuration =
      current.enterAtHpFraction === previous.enterAtHpFraction &&
      (previous.exitAfterSeconds !== null || previous.exitAfterClockSeconds !== undefined);
    if (
      current.enterAtHpFraction >= previous.enterAtHpFraction &&
      !repeatsAfterScriptedDuration
    )
      reject(
        `${path}[${index}].enterAtHpFraction`,
        "must be strictly less than the previous phase's, unless the previous phase exits by duration",
      );
  }
  if (phases[phases.length - 1].exitWhenSpawnsDestroyed !== undefined)
    reject(`${path}[${phases.length - 1}].exitWhenSpawnsDestroyed`, "must be absent on the last phase");
  return phases;
}

export type AuthoredArchetype = Readonly<{
  id: string;
  spawnTiles: Vector2;
  body: AuthoredBody;
  /** Omitted entirely by an archetype with no sourced hit-point total, e.g. the Crystal Worm. */
  health?: AuthoredHealth;
  contactDamageHp: number;
  contactConditions: readonly ConditionApplication[];
  contactArmorPiercing: boolean;
  /** Trainer-authored (K17): the source gives no contact rate. Unused while contactDamageHp is 0. */
  contactCooldownSeconds: number;
  blocksPlayer: boolean;
  /**
   * N17: the enemy's starting movement heading. Required only if one of its
   * attacks, in any phase or sub-phase, aims `front` (phase 52).
   */
  initialHeadingDegrees?: number;
  spawnWaves?: readonly AuthoredSpawnWave[];
  /** Removes the enemy once its spawn age reaches this many seconds. */
  despawnAfterSeconds?: number;
  /** One heal per fixed step per threshold crossed, once each, clamped at max HP. */
  selfHeal?: AuthoredSelfHeal;
  /** Presentation only; absent draws the body as an enemy. */
  drawAs?: "ground-hazard" | "hidden";
  phases: readonly AuthoredPhase[];
}>;

function validateDrawAs(value: unknown, path: string): "ground-hazard" | "hidden" {
  return oneOf(value, path, ["ground-hazard", "hidden"], 'must be "ground-hazard" or "hidden"');
}

function validateArchetype(
  value: unknown,
  id: string,
  projectileIds: ReadonlySet<string>,
  maxConcurrentMinions: number,
): AuthoredArchetype {
  const path = `enemies.archetypes.${id}`;
  const archetype = record(value, path);
  return Object.freeze({
    id,
    spawnTiles: readPoint(archetype.spawnTiles, `${path}.spawnTiles`),
    body: validateBody(archetype.body, `${path}.body`),
    ...optionalField(archetype, "health", path, validateHealth),
    contactDamageHp: nonnegativeNumber(
      archetype.contactDamageHp,
      `${path}.contactDamageHp`,
    ),
    contactConditions: validateConditions(
      archetype.contactConditions,
      `${path}.contactConditions`,
    ),
    contactArmorPiercing: boolean(
      archetype.contactArmorPiercing,
      `${path}.contactArmorPiercing`,
    ),
    contactCooldownSeconds: nonnegativeNumber(
      archetype.contactCooldownSeconds,
      `${path}.contactCooldownSeconds`,
    ),
    blocksPlayer: boolean(archetype.blocksPlayer, `${path}.blocksPlayer`),
    ...optionalField(archetype, "initialHeadingDegrees", path, finiteNumber),
    ...optionalField(archetype, "spawnWaves", path, (waves, wavesPath) =>
      validateSpawnWaves(waves, wavesPath, maxConcurrentMinions),
    ),
    ...optionalField(archetype, "despawnAfterSeconds", path, positiveNumber),
    ...optionalField(archetype, "selfHeal", path, validateSelfHeal),
    ...optionalField(archetype, "drawAs", path, validateDrawAs),
    phases: validatePhases(
      archetype.phases,
      `${path}.phases`,
      projectileIds,
      maxConcurrentMinions,
    ),
  });
}

/** Every phase-level spawn of a phase, including the variants' spawns. */
function phaseLevelSpawns(phase: AuthoredPhase): readonly AuthoredPhaseSpawn[] {
  return [
    ...(phase.spawns ?? []),
    ...(phase.variants ?? []).flatMap((variant) => variant.spawns ?? []),
  ];
}

/** DC-V60-8 (added after review): the early exit counts by owner and archetype, so no other source may spawn it alive. */
function rejectUncountedSpawnSources(id: string, archetype: AuthoredArchetype): void {
  archetype.phases.forEach((phase, index) => {
    if (phase.exitWhenSpawnsDestroyed === undefined) return;
    const path = `enemies.archetypes.${id}.phases[${index}].exitWhenSpawnsDestroyed`;
    // `validatePhase` has already refused the field without phase-level spawns.
    const spawnedIds = new Set(phaseLevelSpawns(phase).map((spawn) => spawn.archetype));
    for (const spawned of spawnedIds) {
      if (phase.subPhases?.some((sub) => sub.spawns?.some((spawn) => spawn.archetype === spawned)))
        reject(path, `cannot be used when a sub-phase of the same phase also spawns ${spawned}`);
      if (archetype.spawnWaves?.some((wave) => wave.archetype === spawned))
        reject(path, `cannot be used when a spawn wave also spawns ${spawned}`);
      const keptByEarlier = archetype.phases.slice(0, index).some((earlier) =>
        [
          ...phaseLevelSpawns(earlier),
          ...(earlier.subPhases ?? []).flatMap((sub) => sub.spawns ?? []),
        ].some((spawn) => spawn.archetype === spawned && !spawn.despawnOnExit),
      );
      if (keptByEarlier)
        reject(path, `cannot be used when an earlier phase keeps ${spawned} alive on exit`);
    }
  });
}

export function validateArchetypes(
  value: unknown,
  projectileIds: ReadonlySet<string>,
  maxConcurrentMinions: number,
): Readonly<Record<string, AuthoredArchetype>> {
  const data = record(value, "enemies");
  const archetypes = record(data.archetypes, "enemies.archetypes");
  const ids = Object.keys(archetypes);
  if (ids.length === 0)
    reject("enemies.archetypes", "must define at least one archetype");
  const built = Object.freeze(
    Object.fromEntries(
      ids.map((id) => [
        id,
        validateArchetype(archetypes[id], id, projectileIds, maxConcurrentMinions),
      ]),
    ),
  );
  for (const [id, archetype] of Object.entries(built)) {
    rejectUncountedSpawnSources(id, archetype);
    for (const [waveIndex, wave] of (archetype.spawnWaves ?? []).entries())
      if (!built[wave.archetype])
        reject(
          `enemies.archetypes.${id}.spawnWaves[${waveIndex}].archetype`,
          "must name an archetype defined in game/data/enemies/",
        );
    for (const [phaseIndex, phase] of archetype.phases.entries()) {
      if (phase.healPerLivingMinion !== undefined)
        for (const healId of phase.healPerLivingMinion.archetypeIds)
          if (!built[healId])
            reject(
              `enemies.archetypes.${id}.phases[${phaseIndex}].healPerLivingMinion.archetypeIds`,
              "must name an archetype defined in game/data/enemies/",
            );
      const spawnScopes: readonly Readonly<{
        spawns: readonly AuthoredPhaseSpawn[];
        path: string;
      }>[] = [
        {
          spawns: phase.spawns ?? [],
          path: `enemies.archetypes.${id}.phases[${phaseIndex}].spawns`,
        },
        ...(phase.variants ?? []).map((variant, variantIndex) => ({
          spawns: variant.spawns ?? [],
          path: `enemies.archetypes.${id}.phases[${phaseIndex}].variants[${variantIndex}].spawns`,
        })),
      ];
      for (const { spawns, path } of spawnScopes) {
        for (const spawn of spawns) {
          const spawned = built[spawn.archetype];
          if (!spawned)
            reject(
              path,
              "archetype must name an archetype defined in game/data/enemies/",
            );
          if (spawn.startPhaseIndex >= spawned.phases.length)
            reject(
              path,
              "startPhaseIndex must be within the spawned archetype's phase count",
            );
          if (phase.exitWhenSpawnsDestroyed !== undefined && spawned.health === undefined)
            reject(
              `enemies.archetypes.${id}.phases[${phaseIndex}].exitWhenSpawnsDestroyed`,
              "needs every spawned archetype to have health, or the phase could never end early",
            );
        }
      }
    }
  }
  return built;
}
