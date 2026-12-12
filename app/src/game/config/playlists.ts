import { DIFFICULTY_IDS, isDefeatEncounter, type Difficulty } from "./difficulties";
import { ENCOUNTER_CONFIGS } from "./encounter/authored";
import type { EncounterConfig } from "./encounter/types";
import { isRecord, oneOf, reject, text } from "./validate/primitives";

/** Plan V54 DC-V54-29, DC-V54-30: one challenge entry, an encounter at a difficulty, optionally a one-shot phase drill. */
export type PlaylistEntry = Readonly<{
  encounterId: string;
  difficulty: Difficulty;
  /** Zero-based top-level phase indices of the encounter's primary archetype, increasing; defeat encounters only. */
  drillPhaseIndices?: readonly number[];
}>;

export type Playlist = Readonly<{
  /** Equals the file name; it is the storage key of the playlist's best result. */
  id: string;
  displayName: string;
  entries: readonly PlaylistEntry[];
}>;

const PLAYLIST_KEYS = ["id", "displayName", "entries"];
const ENTRY_KEYS = ["encounterId", "difficulty", "drillPhaseIndices"];
/** The shipped playlists come first, in this order; any other follows by id. */
const FIXED_ORDER = ["easy", "normal", "hard"];

function rejectUnknownKeys(value: Record<string, unknown>, allowed: readonly string[], path: string): void {
  for (const key of Object.keys(value)) if (!allowed.includes(key)) reject(`${path}.${key}`, "is not a known field");
}

function readDrill(value: unknown, path: string, config: EncounterConfig): readonly number[] {
  if (!Array.isArray(value) || value.length === 0) reject(path, "must be a nonempty list");
  if (!isDefeatEncounter(config)) reject(path, "is allowed only on a defeat encounter");
  const phaseCount = config.archetypes[config.primaryArchetypeId].phases.length;
  const indices: readonly unknown[] = value;
  indices.forEach((index, position) => {
    const itemPath = `${path}[${position}]`;
    if (typeof index !== "number" || !Number.isInteger(index) || index < 0 || index >= phaseCount)
      reject(itemPath, `must be a phase index from 0 to ${phaseCount - 1}`);
    if (position > 0 && index <= (indices[position - 1] as number)) reject(itemPath, "must be greater than the one before");
  });
  return Object.freeze([...(indices as number[])]);
}

function readEntry(
  value: unknown,
  path: string,
  encounters: Readonly<Record<string, EncounterConfig>>,
): PlaylistEntry {
  if (!isRecord(value)) reject(path, "must be an object");
  rejectUnknownKeys(value, ENTRY_KEYS, path);
  const encounterId = text(value.encounterId, `${path}.encounterId`);
  const config = encounters[encounterId];
  if (!config) reject(`${path}.encounterId`, "names an unknown encounter");
  const difficulty = oneOf(value.difficulty, `${path}.difficulty`, DIFFICULTY_IDS, "must be easy, normal or hard");
  if (value.drillPhaseIndices === undefined) return Object.freeze({ encounterId, difficulty });
  return Object.freeze({
    encounterId,
    difficulty,
    drillPhaseIndices: readDrill(value.drillPhaseIndices, `${path}.drillPhaseIndices`, config),
  });
}

/** Validates one playlist file; `file` is its name without the extension and prefixes every rejection path. */
export function validatePlaylist(
  value: unknown,
  file: string,
  encounters: Readonly<Record<string, EncounterConfig>>,
): Playlist {
  if (!isRecord(value)) reject(file, "must be an object");
  rejectUnknownKeys(value, PLAYLIST_KEYS, file);
  const id = text(value.id, `${file}.id`);
  if (id !== file) reject(`${file}.id`, "must equal the file name");
  const displayName = text(value.displayName, `${file}.displayName`);
  if (!Array.isArray(value.entries) || value.entries.length === 0)
    reject(`${file}.entries`, "must be a nonempty list");
  const entries: readonly unknown[] = value.entries;
  return Object.freeze({
    id,
    displayName,
    entries: Object.freeze(entries.map((entry, index) => readEntry(entry, `${file}.entries[${index}]`, encounters))),
  });
}

/** Easy, normal, hard, then any other playlist by id; an id used twice is rejected. */
export function orderPlaylists(playlists: readonly Playlist[]): readonly Playlist[] {
  const seen = new Set<string>();
  for (const playlist of playlists) {
    if (seen.has(playlist.id)) reject(playlist.id, "is used by more than one playlist file");
    seen.add(playlist.id);
  }
  const rank = (id: string): number => {
    const index = FIXED_ORDER.indexOf(id);
    return index === -1 ? FIXED_ORDER.length : index;
  };
  return Object.freeze(
    [...playlists].sort((a, b) => rank(a.id) - rank(b.id) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)),
  );
}

/** Validates every discovered file (keyed by path) and returns them in order. */
export function loadPlaylists(
  files: Readonly<Record<string, unknown>>,
  encounters: Readonly<Record<string, EncounterConfig>>,
): readonly Playlist[] {
  return orderPlaylists(
    Object.entries(files).map(([path, value]) =>
      validatePlaylist(value, /([^/]+)\.json$/.exec(path)?.[1] ?? path, encounters),
    ),
  );
}

const PLAYLIST_FILES = import.meta.glob("../data/playlists/*.json", {
  eager: true,
  import: "default",
}) as Record<string, unknown>;

export const PLAYLISTS: readonly Playlist[] = loadPlaylists(PLAYLIST_FILES, ENCOUNTER_CONFIGS);

export function playlistOf(id: string): Playlist {
  const playlist = PLAYLISTS.find((candidate) => candidate.id === id);
  if (!playlist) throw new RangeError(`Unknown playlist: ${id}`);
  return playlist;
}
