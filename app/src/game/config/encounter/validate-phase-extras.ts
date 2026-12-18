import type {
  EncounterConfig,
  PhaseSpawnSpec,
  PhaseSpec,
  PhaseVariantSpec,
} from "./types";
import { assertNonnegative } from "../stats";
import {
  assertPositive,
  assertPositiveSafeInteger,
  validateAttackSpec,
} from "./validate-attack";

export function validateSpawnSpecs(
  config: EncounterConfig,
  spawns: readonly PhaseSpawnSpec[] | null,
  phaseLevel: boolean,
): void {
  if (spawns === null) return;
  if (spawns.length === 0) throw new RangeError("spawns must not be an empty array");
  for (const spawn of spawns) validateSpawnSpec(config, spawn, phaseLevel);
}

function validateSpawnSpec(
  config: EncounterConfig,
  spawn: PhaseSpawnSpec,
  phaseLevel: boolean,
): void {
  if (!phaseLevel) {
    const extra = spawn as PhaseSpawnSpec & Record<string, unknown>;
    for (const field of ["firstSpawnSeconds", "everySeconds", "maxConcurrent"])
      if (extra[field] !== undefined)
        throw new RangeError(`${field} must only be authored on a phase-level spawn`);
  }
  if (!Number.isSafeInteger(spawn.count) || spawn.count <= 0)
    throw new RangeError("spawn count must be a positive safe integer");
  if (spawn.count > config.maxConcurrentMinions)
    throw new RangeError("spawn count must not exceed maxConcurrentMinions");
  if (!config.archetypes[spawn.archetypeId])
    throw new RangeError("spawn archetypeId must name a defined archetype");
  const spawnedPhases = config.archetypes[spawn.archetypeId].phases;
  if (
    !Number.isSafeInteger(spawn.startPhaseIndex) ||
    spawn.startPhaseIndex < 0 ||
    spawn.startPhaseIndex >= spawnedPhases.length
  )
    throw new RangeError(
      "spawn startPhaseIndex must index the spawned archetype's phases",
    );
  if (spawn.firstSpawnSeconds !== undefined)
    assertNonnegative(spawn.firstSpawnSeconds, "firstSpawnSeconds");
  if (spawn.everySeconds !== undefined)
    assertPositive(spawn.everySeconds, "everySeconds");
  if (spawn.maxConcurrent !== undefined)
    assertPositiveSafeInteger(spawn.maxConcurrent, "maxConcurrent");
  if (spawn.placement.kind === "offsets-from-owner") {
    if (spawn.placement.instances.length !== spawn.count)
      throw new RangeError("count must equal the number of placement instances");
  } else if (spawn.placement.kind === "ring-around-owner")
    assertPositive(spawn.placement.radiusTiles, "radiusTiles");
  else if (spawn.placement.kind === "random-cross-around-owner") {
    if (spawn.count !== 4)
      throw new RangeError("count must be 4 for random-cross-around-owner");
    assertNonnegative(spawn.placement.minRadiusTiles, "minRadiusTiles");
    assertNonnegative(spawn.placement.maxRadiusTiles, "maxRadiusTiles");
    if (spawn.placement.maxRadiusTiles < spawn.placement.minRadiusTiles)
      throw new RangeError("maxRadiusTiles must be at least minRadiusTiles");
  } else {
    assertPositive(spawn.placement.ringRadiusFraction, "ringRadiusFraction");
    if (spawn.placement.ringRadiusFraction >= 1)
      throw new RangeError("ringRadiusFraction must be inside the arena, below 1");
  }
}

export function validatePhaseVariants(config: EncounterConfig, phase: PhaseSpec): void {
  const variants = phase.variants;
  if (variants === undefined) return;
  if (!Array.isArray(variants) || variants.length < 2)
    throw new RangeError("variants must be an array of at least two variants");
  if (phase.subPhases !== null)
    throw new RangeError("variants must not be combined with subPhases");
  const ids = new Set<string>();
  variants.forEach((variant, index) => {
    validateVariantSpec(config, variant, `variants[${index}]`);
    if (ids.has(variant.id))
      throw new RangeError(`variants[${index}].id must be unique`);
    ids.add(variant.id);
  });
}

function validateVariantSpec(
  config: EncounterConfig,
  variant: PhaseVariantSpec,
  path: string,
): void {
  if (typeof variant.id !== "string" || variant.id.trim().length === 0)
    throw new RangeError(`${path}.id must be a nonempty string`);
  assertPositive(variant.weight, "variant weight");
  assertNonnegative(variant.invulnerableOnEnterSeconds, "invulnerableOnEnterSeconds");
  for (const attack of variant.attacks) validateAttackSpec(config, attack);
  validateSpawnSpecs(config, variant.spawns, true);
}

export function validateHealPerLivingMinionSpec(
  config: EncounterConfig,
  phase: PhaseSpec,
): void {
  const heal = phase.healPerLivingMinion;
  if (heal === undefined) return;
  if (!Array.isArray(heal.archetypeIds) || heal.archetypeIds.length === 0)
    throw new RangeError("healPerLivingMinion.archetypeIds must not be empty");
  if (new Set(heal.archetypeIds).size !== heal.archetypeIds.length)
    throw new RangeError("healPerLivingMinion.archetypeIds must not repeat an archetype id");
  assertPositive(heal.amountHp, "healPerLivingMinion.amountHp");
  assertNonnegative(heal.firstAfterSeconds, "healPerLivingMinion.firstAfterSeconds");
  assertPositive(heal.everySeconds, "healPerLivingMinion.everySeconds");
  for (const id of heal.archetypeIds)
    if (!config.archetypes[id])
      throw new RangeError("healPerLivingMinion.archetypeIds must name defined archetypes");
}
