import { validateAttack } from "./attack";
import type { AuthoredAttack } from "./attack";
import type { Vector2 } from "../../models";
import {
  boolean,
  finiteNumber,
  frozenList,
  nonnegativeNumber,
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

export function validateScopeAttacks(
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

export type AuthoredSpawnPlacement =
  | Readonly<{ kind: "ring-around-owner"; radiusTiles: number }>
  | Readonly<{ kind: "arena-ring"; ringRadiusFraction: number }>
  | Readonly<{
      kind: "random-cross-around-owner";
      minRadiusTiles: number;
      maxRadiusTiles: number;
    }>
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
  if (placement.kind !== "random-cross-around-owner")
    for (const field of ["minRadiusTiles", "maxRadiusTiles"])
      if (placement[field] !== undefined)
        reject(
          `${path}.${field}`,
          'must only be present when kind is "random-cross-around-owner"',
        );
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
  if (placement.kind === "random-cross-around-owner") {
    const minRadiusTiles = nonnegativeNumber(
      placement.minRadiusTiles,
      `${path}.minRadiusTiles`,
    );
    const maxRadiusTiles = nonnegativeNumber(
      placement.maxRadiusTiles,
      `${path}.maxRadiusTiles`,
    );
    if (maxRadiusTiles < minRadiusTiles)
      reject(`${path}.maxRadiusTiles`, "must be at least minRadiusTiles");
    return Object.freeze({
      kind: "random-cross-around-owner",
      minRadiusTiles,
      maxRadiusTiles,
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
  /** Delay from phase entry for the first scheduled spawn; absent means 0. */
  firstSpawnSeconds?: number;
  /** Repeats until phase exit when present; absent means a one-time (or immediate) spawn. */
  everySeconds?: number;
  /** Live owner + archetype cap for this spec; absent means only the global minion cap. */
  maxConcurrent?: number;
}>;

function validatePhaseSpawn(
  value: unknown,
  path: string,
  maxConcurrentMinions: number,
  phaseLevel: boolean,
): AuthoredPhaseSpawn {
  const spawn = record(value, path);
  if (!phaseLevel)
    for (const field of ["firstSpawnSeconds", "everySeconds", "maxConcurrent"])
      if (spawn[field] !== undefined)
        reject(`${path}.${field}`, "must only be authored on a phase-level spawn");
  const count = safeCount(spawn.count, `${path}.count`);
  if (count > maxConcurrentMinions)
    reject(`${path}.count`, "must not exceed encounter.maxConcurrentMinions");
  const placement = validateSpawnPlacement(spawn.placement, `${path}.placement`);
  if (
    placement.kind === "offsets-from-owner" &&
    placement.instances.length !== count
  )
    reject(`${path}.count`, "must equal the number of placement instances");
  if (placement.kind === "random-cross-around-owner" && count !== 4)
    reject(`${path}.count`, "must be 4 for random-cross-around-owner");
  return Object.freeze({
    archetype: text(spawn.archetype, `${path}.archetype`),
    count,
    despawnOnExit: boolean(spawn.despawnOnExit, `${path}.despawnOnExit`),
    startPhaseIndex:
      spawn.startPhaseIndex === undefined
        ? 0
        : safeNonnegativeCount(spawn.startPhaseIndex, `${path}.startPhaseIndex`),
    placement,
    ...optionalField(spawn, "firstSpawnSeconds", path, nonnegativeNumber),
    ...optionalField(spawn, "everySeconds", path, positiveNumber),
    ...optionalField(spawn, "maxConcurrent", path, safeCount),
  });
}

export function validatePhaseSpawns(
  value: unknown,
  path: string,
  maxConcurrentMinions: number,
  phaseLevel: boolean,
): readonly AuthoredPhaseSpawn[] | null {
  if (value === undefined || value === null) return null;
  return frozenList(
    value,
    path,
    "must be an array of spawns",
    "must define at least one spawn",
    (spawn, spawnPath) =>
      validatePhaseSpawn(spawn, spawnPath, maxConcurrentMinions, phaseLevel),
  );
}

export type AuthoredPhaseVariant = Readonly<{
  id: string;
  weight: number;
  invulnerableOnEnterSeconds: number;
  attacks: readonly AuthoredAttack[];
  spawns: readonly AuthoredPhaseSpawn[] | null;
}>;

function validatePhaseVariant(
  value: unknown,
  path: string,
  projectileIds: ReadonlySet<string>,
  maxConcurrentMinions: number,
): AuthoredPhaseVariant {
  const variant = record(value, path);
  if (!Array.isArray(variant.attacks))
    reject(`${path}.attacks`, "must be an array of attacks");
  // Variants are alternatives: attack ids are unique within one variant, and the
  // base phase's attacks/spawns may restate the default variant for research/export.
  const seenAttackIds = new Set<string>();
  return Object.freeze({
    id: text(variant.id, `${path}.id`),
    weight: positiveNumber(variant.weight, `${path}.weight`),
    invulnerableOnEnterSeconds: nonnegativeNumber(
      variant.invulnerableOnEnterSeconds,
      `${path}.invulnerableOnEnterSeconds`,
    ),
    attacks: validateScopeAttacks(variant.attacks, path, projectileIds, seenAttackIds),
    spawns: validatePhaseSpawns(
      variant.spawns,
      `${path}.spawns`,
      maxConcurrentMinions,
      true,
    ),
  });
}

export function validatePhaseVariants(
  value: unknown,
  path: string,
  projectileIds: ReadonlySet<string>,
  maxConcurrentMinions: number,
): readonly AuthoredPhaseVariant[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || value.length < 2)
    reject(path, "must be an array of at least two variants");
  const ids = new Set<string>();
  const variants = Object.freeze(
    value.map((entry, index) => {
      const variant = validatePhaseVariant(
        entry,
        `${path}[${index}]`,
        projectileIds,
        maxConcurrentMinions,
      );
      if (ids.has(variant.id)) reject(`${path}[${index}].id`, "must be unique");
      ids.add(variant.id);
      return variant;
    }),
  );
  return variants;
}

export type AuthoredPhaseHealPerLivingMinion = Readonly<{
  archetypeIds: readonly string[];
  amountHp: number;
  firstAfterSeconds: number;
  everySeconds: number;
}>;

export function validateHealPerLivingMinion(
  value: unknown,
  path: string,
): AuthoredPhaseHealPerLivingMinion {
  const heal = record(value, path);
  if (!Array.isArray(heal.archetypeIds) || heal.archetypeIds.length === 0)
    reject(`${path}.archetypeIds`, "must be a nonempty array of archetype ids");
  const archetypeIds = heal.archetypeIds.map((id, index) =>
    text(id, `${path}.archetypeIds[${index}]`),
  );
  if (new Set(archetypeIds).size !== archetypeIds.length)
    reject(`${path}.archetypeIds`, "must not repeat an archetype id");
  return Object.freeze({
    archetypeIds: Object.freeze(archetypeIds),
    amountHp: positiveNumber(heal.amountHp, `${path}.amountHp`),
    firstAfterSeconds: nonnegativeNumber(
      heal.firstAfterSeconds,
      `${path}.firstAfterSeconds`,
    ),
    everySeconds: positiveNumber(heal.everySeconds, `${path}.everySeconds`),
  });
}

export function validateExitWhenSpawnsDestroyed(
  value: unknown,
  path: string,
): true | Readonly<{ count: number; delaySeconds: number }> | undefined {
  if (value === undefined) return undefined;
  if (value === true) return true;
  const exit = record(value, path);
  return Object.freeze({
    count: safeCount(exit.count, `${path}.count`),
    delaySeconds: nonnegativeNumber(exit.delaySeconds, `${path}.delaySeconds`),
  });
}
