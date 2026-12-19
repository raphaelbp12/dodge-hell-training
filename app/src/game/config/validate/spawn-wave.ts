import type { Vector2 } from "../../models";
import type { AuthoredArchetype } from "./monster";
import {
  finiteNumber,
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

/**
 * Plan V51 DC-V51-5: a repeating wave of hazards at arena-relative positions.
 * The JSON authors either `patterns` or a `grid`; a grid arrives here already
 * expanded into `patterns`.
 */
export type AuthoredSpawnWave = Readonly<{
  archetype: string;
  firstSpawnSeconds: number;
  everySeconds: number;
  patterns: readonly (readonly Vector2[])[];
  maxConcurrent: number;
  patternSelection?: "random" | "cycle";
}>;

const patternSelections = ["random", "cycle"] as const;

/** The shortest repeat interval: one step of the 60 Hz simulation, so a wave catch-up always advances. */
const minimumWaveIntervalSeconds = 1 / 60;

/** Grid positions are rounded to a millionth of a tile, so `-11.76 + 1.47 * 15` lands on 10.29, not 10.290000000000001. */
const gridStepsPerTile = 1e6;

function readAxis(value: unknown, path: string) {
  const axis = record(value, path);
  return {
    firstTiles: finiteNumber(axis.firstTiles, `${path}.firstTiles`),
    stepTiles: positiveNumber(axis.stepTiles, `${path}.stepTiles`),
    count: safeCount(axis.count, `${path}.count`),
  };
}

/**
 * A `grid` is a rectangular lattice of arena-relative positions split into
 * `rowGroups` patterns: pattern p holds the rows k with k % rowGroups === p,
 * top row first and x ascending. It expands here into ordinary `patterns`, so
 * the runtime only ever sees position lists.
 */
function gridPatterns(value: unknown, path: string, maxConcurrent: number): readonly (readonly Vector2[])[] {
  const grid = record(value, path);
  const columns = readAxis(grid.columns, `${path}.columns`);
  const rows = readAxis(grid.rows, `${path}.rows`);
  const rowGroups = safeCount(grid.rowGroups, `${path}.rowGroups`);
  if (rowGroups > rows.count) reject(`${path}.rowGroups`, "must not exceed rows.count");
  // Checked before expanding, so an oversized grid is rejected without being built.
  if (columns.count * Math.ceil(rows.count / rowGroups) > maxConcurrent)
    reject(`${path}`, "has a row group larger than maxConcurrent, which would cut its last positions");
  const at = (axis: typeof columns, index: number) =>
    Math.round((axis.firstTiles + axis.stepTiles * index) * gridStepsPerTile) / gridStepsPerTile + 0;
  return Object.freeze(
    Array.from({ length: rowGroups }, (_, group) =>
      Object.freeze(
        Array.from({ length: rows.count }, (_, row) => row)
          .filter((row) => row % rowGroups === group)
          .flatMap((row) =>
            Array.from({ length: columns.count }, (_, column) => ({ x: at(columns, column), y: at(rows, row) })),
          ),
      ),
    ),
  );
}

function listedPatterns(value: unknown, path: string, maxConcurrent: number): readonly (readonly Vector2[])[] {
  if (!Array.isArray(value) || value.length === 0) reject(path, "must be a non-empty array of patterns");
  return Object.freeze(
    value.map((pattern: unknown, patternIndex: number) => {
      const positionsReason = "must be a non-empty array of positions";
      const patternPath = `${path}[${patternIndex}]`;
      const positions = frozenList(pattern, patternPath, positionsReason, positionsReason, readPoint);
      if (positions.length > maxConcurrent)
        reject(patternPath, "has more positions than maxConcurrent, which would cut its last positions");
      return positions;
    }),
  );
}

export function validateSpawnWaves(
  value: unknown,
  path: string,
  maxConcurrentMinions: number,
): readonly AuthoredSpawnWave[] {
  const wavesReason = "must be a non-empty array of spawn waves";
  return frozenList(value, path, wavesReason, wavesReason, (entry, at) => {
      const wave = record(entry, at);
      if ((wave.patterns === undefined) === (wave.grid === undefined))
        reject(at, "must author exactly one of patterns or grid");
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
        patterns:
          wave.grid === undefined
            ? listedPatterns(wave.patterns, `${at}.patterns`, maxConcurrent)
            : gridPatterns(wave.grid, `${at}.grid`, maxConcurrent),
        maxConcurrent,
        ...optionalField(wave, "patternSelection", at, (selection, fieldPath) =>
          oneOf(
            selection,
            fieldPath,
            patternSelections,
            'must be "random" or "cycle"',
          ),
        ),
      });
  });
}

/** DC-V60-8 (added after review): the early exit counts by owner and archetype, so no other source may spawn it alive. */
export function rejectUncountedSpawnSources(id: string, archetype: AuthoredArchetype): void {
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
