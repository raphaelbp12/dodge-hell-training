import { validateAttack } from "./attack";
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
  nonnegativeNumber,
  positiveNumber,
  readPoint,
  record,
  reject,
  safeCount,
  safeNonnegativeCount,
  text,
} from "./primitives";
import { validateConditions } from "./projectile";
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
    ...(health.respawnOnDeath !== undefined
      ? { respawnOnDeath: boolean(health.respawnOnDeath, `${path}.respawnOnDeath`) }
      : {}),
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
  const name = text(value, path);
  if (!TELEGRAPH_COLOR_NAMES.includes(name as TelegraphColorName))
    reject(path, `must be one of ${TELEGRAPH_COLOR_NAMES.join(", ")}`);
  return name as TelegraphColorName;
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
    telegraphSeconds: nonnegativeNumber(
      subPhase.telegraphSeconds,
      `${path}.telegraphSeconds`,
    ),
    invulnerableOnEnterSeconds: nonnegativeNumber(
      subPhase.invulnerableOnEnterSeconds,
      `${path}.invulnerableOnEnterSeconds`,
    ),
    movement:
      subPhase.movement === undefined || subPhase.movement === null
        ? null
        : validateMovement(subPhase.movement, `${path}.movement`),
    attacks: Object.freeze(
      subPhase.attacks.map((attack, index) =>
        validateAttack(
          attack,
          `${path}.attacks[${index}]`,
          projectileIds,
          seenAttackIds,
        ),
      ),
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
  if (!Array.isArray(value)) reject(path, "must be an array of sub-phases");
  if (value.length === 0) reject(path, "must define at least one sub-phase");
  return Object.freeze(
    value.map((subPhase, index) =>
      validateSubPhase(
        subPhase,
        `${path}[${index}]`,
        projectileIds,
        seenAttackIds,
        maxConcurrentMinions,
      ),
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
    const ringRadiusFraction = positiveNumber(
      placement.ringRadiusFraction,
      `${path}.ringRadiusFraction`,
    );
    if (ringRadiusFraction >= 1)
      reject(`${path}.ringRadiusFraction`, "must be inside the arena, below 1");
    return Object.freeze({ kind: "arena-ring", ringRadiusFraction });
  }
  if (placement.kind === "offsets-from-owner") {
    if (!Array.isArray(placement.instances) || placement.instances.length === 0)
      reject(`${path}.instances`, "must be a non-empty array");
    const derivedHeading = placement.headingFromOwnerBearingOffsetDegrees;
    return Object.freeze({
      kind: "offsets-from-owner",
      ...(derivedHeading === undefined
        ? {}
        : {
            headingFromOwnerBearingOffsetDegrees: finiteNumber(
              derivedHeading,
              `${path}.headingFromOwnerBearingOffsetDegrees`,
            ),
          }),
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
            ...(instance.initialAttackDelaySeconds === undefined
              ? {}
              : {
                  initialAttackDelaySeconds: nonnegativeNumber(
                    instance.initialAttackDelaySeconds,
                    `${at}.initialAttackDelaySeconds`,
                  ),
                }),
            ...(instance.orbitPhaseDegrees === undefined
              ? {}
              : {
                  orbitPhaseDegrees: finiteNumber(
                    instance.orbitPhaseDegrees,
                    `${at}.orbitPhaseDegrees`,
                  ),
                }),
            ...(instance.headingDegrees === undefined
              ? {}
              : {
                  headingDegrees: finiteNumber(
                    instance.headingDegrees,
                    `${at}.headingDegrees`,
                  ),
                }),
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
  if (!Array.isArray(value)) reject(path, "must be an array of spawns");
  if (value.length === 0) reject(path, "must define at least one spawn");
  return Object.freeze(
    value.map((spawn, index) =>
      validatePhaseSpawn(spawn, `${path}[${index}]`, maxConcurrentMinions),
    ),
  );
}

export type AuthoredPhase = Readonly<{
  id: string;
  enterAtHpFraction: number;
  exitAfterSeconds: number | null;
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
  const seenAttackIds = new Set<string>();
  return Object.freeze({
    id: text(phase.id, `${path}.id`),
    enterAtHpFraction,
    exitAfterSeconds,
    telegraphSeconds: nonnegativeNumber(
      phase.telegraphSeconds,
      `${path}.telegraphSeconds`,
    ),
    invulnerableOnEnterSeconds: nonnegativeNumber(
      phase.invulnerableOnEnterSeconds,
      `${path}.invulnerableOnEnterSeconds`,
    ),
    telegraphColor: validateTelegraphColor(
      phase.telegraphColor,
      `${path}.telegraphColor`,
    ),
    movement: validateMovement(phase.movement, `${path}.movement`),
    progression:
      phase.progression === null
        ? null
        : validateProgression(phase.progression, `${path}.progression`),
    attacks: Object.freeze(
      phase.attacks.map((attack, index) =>
        validateAttack(
          attack,
          `${path}.attacks[${index}]`,
          projectileIds,
          seenAttackIds,
        ),
      ),
    ),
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
    ...(phase.contactDamageHp === undefined
      ? {}
      : {
          contactDamageHp: nonnegativeNumber(
            phase.contactDamageHp,
            `${path}.contactDamageHp`,
          ),
        }),
    ...(phase.contactCooldownSeconds === undefined
      ? {}
      : {
          contactCooldownSeconds: nonnegativeNumber(
            phase.contactCooldownSeconds,
            `${path}.contactCooldownSeconds`,
          ),
        }),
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
  if (!Array.isArray(value)) reject(path, "must be an array of phases");
  if (value.length === 0) reject(path, "must define at least one phase");
  const phases = value.map((phase, index) =>
    validatePhase(
      phase,
      `${path}[${index}]`,
      projectileIds,
      maxConcurrentMinions,
    ),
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
      previous.exitAfterSeconds !== null;
    if (
      current.enterAtHpFraction >= previous.enterAtHpFraction &&
      !repeatsAfterScriptedDuration
    )
      reject(
        `${path}[${index}].enterAtHpFraction`,
        "must be strictly less than the previous phase's, unless the previous phase exits by duration",
      );
  }
  return Object.freeze(phases);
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
  /** Presentation only; absent draws the body as an enemy. */
  drawAs?: "ground-hazard" | "hidden";
  phases: readonly AuthoredPhase[];
}>;

function validateDrawAs(value: unknown, path: string): "ground-hazard" | "hidden" {
  if (value !== "ground-hazard" && value !== "hidden")
    reject(path, 'must be "ground-hazard" or "hidden"');
  return value;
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
    ...(archetype.health !== undefined
      ? { health: validateHealth(archetype.health, `${path}.health`) }
      : {}),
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
    ...(archetype.initialHeadingDegrees === undefined
      ? {}
      : {
          initialHeadingDegrees: finiteNumber(
            archetype.initialHeadingDegrees,
            `${path}.initialHeadingDegrees`,
          ),
        }),
    ...(archetype.spawnWaves === undefined
      ? {}
      : {
          spawnWaves: validateSpawnWaves(
            archetype.spawnWaves,
            `${path}.spawnWaves`,
            maxConcurrentMinions,
          ),
        }),
    ...(archetype.despawnAfterSeconds === undefined
      ? {}
      : {
          despawnAfterSeconds: positiveNumber(
            archetype.despawnAfterSeconds,
            `${path}.despawnAfterSeconds`,
          ),
        }),
    ...(archetype.drawAs === undefined
      ? {}
      : { drawAs: validateDrawAs(archetype.drawAs, `${path}.drawAs`) }),
    phases: validatePhases(
      archetype.phases,
      `${path}.phases`,
      projectileIds,
      maxConcurrentMinions,
    ),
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
      }
    }
  }
  return built;
}
