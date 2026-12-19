import { rejectDrawGroupProblems, validateAttack } from "./attack";
import type { AuthoredAttack } from "./attack";
import { validateEnemyBody } from "./body";
import type { AuthoredEnemyBody } from "./body";
import { validateMovement } from "./movement";
import type { AuthoredMovement } from "./movement";
import type { ConditionApplication, ConditionKey } from "../../simulation/conditions";
import type { Vector2 } from "../../models";
import {
  boolean,
  clockMultiplier,
  finiteNumber,
  frozenList,
  nonnegativeNumber,
  oneOf,
  optionalField,
  positiveNumber,
  readPoint,
  record,
  reject,
  ringRadiusFraction,
  safeCount,
  safeNonnegativeCount,
  text,
} from "./primitives";
import { validateConditions, validatePermanentConditions } from "./projectile";
import { validateSpawnWaves } from "./spawn-wave";
import type { AuthoredSpawnWave } from "./spawn-wave";

export type AuthoredProgression = Readonly<{ kind: "none" }>;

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

function validateScopeAttacks(
  attacks: readonly unknown[],
  path: string,
  projectileIds: ReadonlySet<string>,
  seenAttackIds: Set<string>,
): readonly AuthoredAttack[] {
  return Object.freeze(
    attacks.map((attack, index) =>
      validateAttack(
        attack,
        `${path}.attacks[${index}]`,
        projectileIds,
        seenAttackIds,
      ),
    ),
  );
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

export type AuthoredSpawnPlacement =
  | Readonly<{ kind: "ring-around-owner"; radiusTiles: number }>
  | Readonly<{ kind: "arena-ring"; ringRadiusFraction: number }>
  | Readonly<{
      kind: "offsets-from-owner";
      /** Each instance faces its owner's bearing plus this offset; excludes per-instance headings. */
      headingFromOwnerBearingOffsetDegrees?: number;
      instances: readonly Readonly<{
        offsetTiles: Vector2;
        headingDegrees?: number;
        /** Replaces the instance's cadence attacks' initial delay. */
        initialAttackDelaySeconds?: number;
        /** Replaces the spawned minion's orbit initial phase, in degrees. */
        orbitPhaseDegrees?: number;
      }>[];
    }>;

function validateSpawnPlacement(
  value: unknown,
  path: string,
): AuthoredSpawnPlacement {
  const placement = record(value, path);
  if (placement.kind !== "offsets-from-owner")
    for (const field of [
      "headingFromOwnerBearingOffsetDegrees",
      "initialAttackDelaySeconds",
      "orbitPhaseDegrees",
    ])
      if (placement[field] !== undefined)
        reject(`${path}.${field}`, 'must only be present when kind is "offsets-from-owner"');
  if (placement.kind === "ring-around-owner") {
    return Object.freeze({
      kind: "ring-around-owner",
      radiusTiles: positiveNumber(
        placement.radiusTiles,
        `${path}.radiusTiles`,
      ),
    });
  }
  if (placement.kind === "arena-ring") {
    return Object.freeze({
      kind: "arena-ring",
      ringRadiusFraction: ringRadiusFraction(
        placement.ringRadiusFraction,
        `${path}.ringRadiusFraction`,
      ),
    });
  }
  if (placement.kind === "offsets-from-owner") {
    if (!Array.isArray(placement.instances) || placement.instances.length === 0)
      reject(`${path}.instances`, "must be a non-empty array");
    const derivedHeading = placement.headingFromOwnerBearingOffsetDegrees;
    return Object.freeze({
      kind: "offsets-from-owner",
      ...optionalField(
        placement,
        "headingFromOwnerBearingOffsetDegrees",
        path,
        finiteNumber,
      ),
      instances: Object.freeze(
        placement.instances.map((entry: unknown, index: number) => {
          const at = `${path}.instances[${index}]`;
          const instance = record(entry, at);
          if (derivedHeading !== undefined && instance.headingDegrees !== undefined)
            reject(
              `${at}.headingDegrees`,
              "must not be present when the placement derives headings from the owner bearing",
            );
          return Object.freeze({
            offsetTiles: readPoint(instance.offsetTiles, `${at}.offsetTiles`),
            ...optionalField(instance, "initialAttackDelaySeconds", at, nonnegativeNumber),
            ...optionalField(instance, "orbitPhaseDegrees", at, finiteNumber),
            ...optionalField(instance, "headingDegrees", at, finiteNumber),
          });
        }),
      ),
    });
  }
  reject(`${path}.kind`, 'must be "ring-around-owner" or "arena-ring"');
}

export type AuthoredPhaseSpawn = Readonly<{
  archetype: string;
  count: number;
  despawnOnExit: boolean;
  startPhaseIndex: number;
  placement: AuthoredSpawnPlacement;
}>;

function validatePhaseSpawn(
  value: unknown,
  path: string,
  maxConcurrentMinions: number,
): AuthoredPhaseSpawn {
  const spawn = record(value, path);
  const count = safeCount(spawn.count, `${path}.count`);
  if (count > maxConcurrentMinions)
    reject(`${path}.count`, "must not exceed encounter.maxConcurrentMinions");
  const placement = validateSpawnPlacement(spawn.placement, `${path}.placement`);
  if (
    placement.kind === "offsets-from-owner" &&
    placement.instances.length !== count
  )
    reject(`${path}.count`, "must equal the number of placement instances");
  return Object.freeze({
    archetype: text(spawn.archetype, `${path}.archetype`),
    count,
    despawnOnExit: boolean(spawn.despawnOnExit, `${path}.despawnOnExit`),
    startPhaseIndex:
      spawn.startPhaseIndex === undefined
        ? 0
        : safeNonnegativeCount(spawn.startPhaseIndex, `${path}.startPhaseIndex`),
    placement,
  });
}

function validatePhaseSpawns(
  value: unknown,
  path: string,
  maxConcurrentMinions: number,
): readonly AuthoredPhaseSpawn[] | null {
  if (value === undefined || value === null) return null;
  return frozenList(
    value,
    path,
    "must be an array of spawns",
    "must define at least one spawn",
    (spawn, spawnPath) => validatePhaseSpawn(spawn, spawnPath, maxConcurrentMinions),
  );
}

export type AuthoredPhase = Readonly<{
  id: string;
  enterAtHpFraction: number;
  exitAfterSeconds: number | null;
  /** DC-V59-26: seconds of the survive clock, counted from the phase's entry. Never with `exitAfterSeconds`. */
  exitAfterClockSeconds?: number;
  /** DC-V61-6: while the sword touches the primary enemy in this phase, the survive clock runs this many times faster. */
  strikeClockMultiplier?: number;
  playerConditions?: readonly ConditionKey[];
  /** DC-V60-2: the phase also ends when every enemy of its own `spawns` is destroyed. Needs `exitAfterSeconds`. */
  exitWhenSpawnsDestroyed?: true;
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
  if (phase.exitWhenSpawnsDestroyed !== undefined) {
    if (phase.exitWhenSpawnsDestroyed !== true)
      reject(`${path}.exitWhenSpawnsDestroyed`, "must be true when present");
    if (exitAfterSeconds === null)
      reject(`${path}.exitWhenSpawnsDestroyed`, "needs exitAfterSeconds as its time limit");
    if (phase.spawns === undefined || phase.spawns === null)
      reject(`${path}.exitWhenSpawnsDestroyed`, "needs phase-level spawns");
  }
  const seenAttackIds = new Set<string>();
  const built: AuthoredPhase = Object.freeze({
    id: text(phase.id, `${path}.id`),
    enterAtHpFraction,
    exitAfterSeconds,
    ...optionalField(phase, "exitAfterClockSeconds", path, positiveNumber),
    ...optionalField(phase, "strikeClockMultiplier", path, clockMultiplier),
    ...optionalField(phase, "playerConditions", path, validatePermanentConditions),
    ...(phase.exitWhenSpawnsDestroyed === undefined ? {} : { exitWhenSpawnsDestroyed: true as const }),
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
    attacks: validateScopeAttacks(phase.attacks, path, projectileIds, seenAttackIds),
    subPhases: validateSubPhases(
      phase.subPhases,
      `${path}.subPhases`,
      projectileIds,
      seenAttackIds,
      maxConcurrentMinions,
    ),
    spawns: validatePhaseSpawns(
      phase.spawns,
      `${path}.spawns`,
      maxConcurrentMinions,
    ),
    ...optionalField(phase, "contactDamageHp", path, nonnegativeNumber),
    ...optionalField(phase, "contactCooldownSeconds", path, nonnegativeNumber),
  });
  rejectDrawGroupProblems(path, built);
  return built;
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
  if (phases[phases.length - 1].exitWhenSpawnsDestroyed)
    reject(`${path}[${phases.length - 1}].exitWhenSpawnsDestroyed`, "must be absent on the last phase");
  return phases;
}

export type AuthoredArchetype = Readonly<{
  id: string;
  spawnTiles: Vector2;
  body: AuthoredEnemyBody;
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
    body: validateEnemyBody(archetype.body, `${path}.body`),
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
    ...optionalField(archetype, "drawAs", path, validateDrawAs),
    phases: validatePhases(
      archetype.phases,
      `${path}.phases`,
      projectileIds,
      maxConcurrentMinions,
    ),
  });
}

/** DC-V60-8 (added after review): the early exit counts by owner and archetype, so no other source may spawn it alive. */
function rejectUncountedSpawnSources(id: string, archetype: AuthoredArchetype): void {
  archetype.phases.forEach((phase, index) => {
    if (!phase.exitWhenSpawnsDestroyed) return;
    const path = `enemies.archetypes.${id}.phases[${index}].exitWhenSpawnsDestroyed`;
    // `validatePhase` has already refused the field without phase-level spawns.
    for (const { archetype: spawned } of phase.spawns!) {
      if (phase.subPhases?.some((sub) => sub.spawns?.some((spawn) => spawn.archetype === spawned)))
        reject(path, `cannot be used when a sub-phase of the same phase also spawns ${spawned}`);
      if (archetype.spawnWaves?.some((wave) => wave.archetype === spawned))
        reject(path, `cannot be used when a spawn wave also spawns ${spawned}`);
      const keptByEarlier = archetype.phases.slice(0, index).some((earlier) =>
        [...(earlier.spawns ?? []), ...(earlier.subPhases ?? []).flatMap((sub) => sub.spawns ?? [])].some(
          (spawn) => spawn.archetype === spawned && !spawn.despawnOnExit,
        ),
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
      for (const spawn of phase.spawns ?? []) {
        const spawned = built[spawn.archetype];
        if (!spawned)
          reject(
            `enemies.archetypes.${id}.phases[${phaseIndex}].spawns`,
            "archetype must name an archetype defined in game/data/enemies/",
          );
        if (spawn.startPhaseIndex >= spawned.phases.length)
          reject(
            `enemies.archetypes.${id}.phases[${phaseIndex}].spawns`,
            "startPhaseIndex must be within the spawned archetype's phase count",
          );
        if (phase.exitWhenSpawnsDestroyed && spawned.health === undefined)
          reject(
            `enemies.archetypes.${id}.phases[${phaseIndex}].exitWhenSpawnsDestroyed`,
            "needs every spawned archetype to have health, or the phase could never end early",
          );
      }
    }
  }
  return built;
}
