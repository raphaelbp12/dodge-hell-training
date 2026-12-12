import difficultiesData from "../data/difficulties.json";
import { ENCOUNTER_CONFIGS } from "./encounter/authored";
import type { EncounterConfig } from "./encounter/types";
import { finiteNumber, isRecord, positiveNumber, reject, safeCount } from "./validate/primitives";

/** Plan V54 DC-V54-5: the three fixed levels, in ascending order of difficulty. */
export const DIFFICULTY_IDS = ["easy", "normal", "hard"] as const;
export type Difficulty = (typeof DIFFICULTY_IDS)[number];

/** Plan V54 DC-V54-4: multipliers over the baseline, plus a survive time for a survive encounter. All values are trainer-authored placeholders (DC-V54-11). */
export type DifficultySpec = Readonly<{
  fireRateMultiplier: number;
  damageMultiplier: number;
  healthMultiplier: number;
  /** Seconds; present exactly when the encounter is a survive encounter. */
  surviveSeconds?: number;
}>;

export type DifficultyData = Readonly<{
  difficultiesVersion: number;
  encounters: Readonly<Record<string, Readonly<Record<Difficulty, DifficultySpec>>>>;
}>;

const MULTIPLIER_KEYS = ["fireRateMultiplier", "damageMultiplier", "healthMultiplier"] as const;

/**
 * DC-V54-12 and DC-V54-13: a defeat encounter has a primary with health that does not respawn;
 * every other encounter is a survive encounter.
 */
export function isDefeatEncounter(config: EncounterConfig): boolean {
  const health = config.archetypes[config.primaryArchetypeId]?.health;
  return health !== undefined && health.respawnOnDeath !== true;
}

function readSpec(value: unknown, path: string, isDefeat: boolean, isNormal: boolean): DifficultySpec {
  if (!isRecord(value)) reject(path, "must be an object");
  for (const key of Object.keys(value))
    if (![...MULTIPLIER_KEYS, "surviveSeconds"].includes(key)) reject(`${path}.${key}`, "is not a known field");
  const [fireRateMultiplier, damageMultiplier, healthMultiplier] = MULTIPLIER_KEYS.map((key) => {
    const multiplier = positiveNumber(value[key], `${path}.${key}`);
    if (isNormal && multiplier !== 1) reject(`${path}.${key}`, "must equal 1 on normal");
    return multiplier;
  });
  if (isDefeat) {
    if (value.surviveSeconds !== undefined)
      reject(`${path}.surviveSeconds`, "must be absent on a defeat encounter");
    return { fireRateMultiplier, damageMultiplier, healthMultiplier };
  }
  return {
    fireRateMultiplier,
    damageMultiplier,
    healthMultiplier,
    surviveSeconds: positiveNumber(value.surviveSeconds, `${path}.surviveSeconds`),
  };
}

/** Validates the difficulty file against the encounters it covers; rejects with the path of the offending value. */
export function validateDifficulties(
  data: unknown,
  encounters: Readonly<Record<string, EncounterConfig>>,
): DifficultyData {
  if (!isRecord(data)) reject("difficulties", "must be an object");
  const version = finiteNumber(data.difficultiesVersion, "difficultiesVersion");
  if (!Number.isSafeInteger(version) || version <= 0) reject("difficultiesVersion", "must be a positive integer");
  if (!isRecord(data.encounters)) reject("encounters", "must be an object");
  const authored = data.encounters;
  for (const id of Object.keys(authored))
    if (!(id in encounters)) reject(`encounters.${id}`, "names an unknown encounter");
  const result: Record<string, Record<Difficulty, DifficultySpec>> = {};
  for (const [id, config] of Object.entries(encounters)) {
    const entry = authored[id];
    if (!isRecord(entry)) reject(`encounters.${id}`, "is missing");
    for (const key of Object.keys(entry))
      if (!(DIFFICULTY_IDS as readonly string[]).includes(key))
        reject(`encounters.${id}.${key}`, "is not easy, normal or hard");
    const isDefeat = isDefeatEncounter(config);
    result[id] = Object.fromEntries(
      DIFFICULTY_IDS.map((difficulty) => [
        difficulty,
        readSpec(entry[difficulty], `encounters.${id}.${difficulty}`, isDefeat, difficulty === "normal"),
      ]),
    ) as Record<Difficulty, DifficultySpec>;
  }
  return { difficultiesVersion: safeCount(version, "difficultiesVersion"), encounters: result };
}

export const DIFFICULTIES: DifficultyData = Object.freeze(
  validateDifficulties(difficultiesData, ENCOUNTER_CONFIGS),
);

export function difficultySpecOf(encounterId: string, difficulty: Difficulty): DifficultySpec {
  const spec = DIFFICULTIES.encounters[encounterId]?.[difficulty];
  if (!spec) throw new RangeError(`No difficulty ${difficulty} for encounter ${encounterId}`);
  return spec;
}
