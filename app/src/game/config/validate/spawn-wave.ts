import type { Vector2 } from "../../models";
import {
  frozenList,
  oneOf,
  optionalField,
  positiveNumber,
  readPoint,
  record,
  reject,
  safeCount,
  text,
} from "./primitives";

/** Plan V51 DC-V51-5: a repeating wave of hazards at arena-relative positions. */
export type AuthoredSpawnWave = Readonly<{
  archetype: string;
  firstSpawnSeconds: number;
  everySeconds: number;
  patterns: readonly (readonly Vector2[])[];
  maxConcurrent: number;
  patternSelection?: "random" | "cycle";
  maxWaves?: number;
}>;

const patternSelections = ["random", "cycle"] as const;

/** The shortest repeat interval: one step of the 60 Hz simulation, so a wave catch-up always advances. */
const minimumWaveIntervalSeconds = 1 / 60;

export function validateSpawnWaves(
  value: unknown,
  path: string,
  maxConcurrentMinions: number,
): readonly AuthoredSpawnWave[] {
  const wavesReason = "must be a non-empty array of spawn waves";
  return frozenList(value, path, wavesReason, wavesReason, (entry, at) => {
      const wave = record(entry, at);
      if (!Array.isArray(wave.patterns) || wave.patterns.length === 0)
        reject(`${at}.patterns`, "must be a non-empty array of patterns");
      const maxConcurrent = safeCount(wave.maxConcurrent, `${at}.maxConcurrent`);
      if (maxConcurrent > maxConcurrentMinions)
        reject(`${at}.maxConcurrent`, "must not exceed encounter.maxConcurrentMinions");
      const everySeconds = positiveNumber(wave.everySeconds, `${at}.everySeconds`);
      if (everySeconds < minimumWaveIntervalSeconds)
        reject(`${at}.everySeconds`, "must be at least one 60 Hz simulation step (1/60 s)");
      return Object.freeze({
        archetype: text(wave.archetype, `${at}.archetype`),
        firstSpawnSeconds: positiveNumber(wave.firstSpawnSeconds, `${at}.firstSpawnSeconds`),
        everySeconds,
        patterns: Object.freeze(
          wave.patterns.map((pattern: unknown, patternIndex: number) => {
            const positionsReason = "must be a non-empty array of positions";
            return frozenList(
              pattern,
              `${at}.patterns[${patternIndex}]`,
              positionsReason,
              positionsReason,
              readPoint,
            );
          }),
        ),
        maxConcurrent,
        ...optionalField(wave, "patternSelection", at, (selection, fieldPath) =>
          oneOf(
            selection,
            fieldPath,
            patternSelections,
            'must be "random" or "cycle"',
          ),
        ),
        ...optionalField(wave, "maxWaves", at, safeCount),
      });
  });
}
