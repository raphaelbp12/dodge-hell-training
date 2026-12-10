import type { Vector2 } from "../../models";
import { positiveNumber, readPoint, record, reject, safeCount, text } from "./primitives";

/** Plan V51 DC-V51-5: a repeating wave of hazards at arena-relative positions. */
export type AuthoredSpawnWave = Readonly<{
  archetype: string;
  firstSpawnSeconds: number;
  everySeconds: number;
  patterns: readonly (readonly Vector2[])[];
  maxConcurrent: number;
}>;

/** The shortest repeat interval: one step of the 60 Hz simulation, so a wave catch-up always advances. */
const minimumWaveIntervalSeconds = 1 / 60;

export function validateSpawnWaves(
  value: unknown,
  path: string,
  maxConcurrentMinions: number,
): readonly AuthoredSpawnWave[] {
  if (!Array.isArray(value) || value.length === 0)
    reject(path, "must be a non-empty array of spawn waves");
  return Object.freeze(
    value.map((entry: unknown, index: number) => {
      const at = `${path}[${index}]`;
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
            const patternPath = `${at}.patterns[${patternIndex}]`;
            if (!Array.isArray(pattern) || pattern.length === 0)
              reject(patternPath, "must be a non-empty array of positions");
            return Object.freeze(
              pattern.map((point: unknown, pointIndex: number) =>
                readPoint(point, `${patternPath}[${pointIndex}]`),
              ),
            );
          }),
        ),
        maxConcurrent,
      });
    }),
  );
}
