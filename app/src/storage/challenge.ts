import type { HistoryStorage } from "./attempts";

export const CHALLENGE_STORAGE_KEY = "dodge-hell-training.challenge";
/** Version 2 dropped the bests of the six-fight playlists: a count or a completion of other fights means nothing here. */
export const CHALLENGE_SCHEMA_VERSION = 2;

/** Plan V54 DC-V54-20: the best result of one playlist. Run progress is never stored (DC-V54-18). */
export type ChallengeBest = Readonly<{ entriesCleared: number; completed: boolean }>;
export type ChallengeBestSnapshot = Readonly<{
  schemaVersion: 2;
  playlists: Readonly<Record<string, ChallengeBest>>;
}>;

const NO_STORAGE: HistoryStorage = { getItem: () => null, setItem: () => undefined };
const EMPTY_BEST: ChallengeBest = Object.freeze({ entriesCleared: 0, completed: false });

function validBest(value: unknown): value is ChallengeBest {
  // A null or non-object value throws or reads undefined fields here; parseSnapshot's try/catch turns the throw into empty.
  const { entriesCleared, completed } = value as Record<string, unknown>;
  return Number.isSafeInteger(entriesCleared) && (entriesCleared as number) >= 0 && typeof completed === "boolean";
}

/** A missing, malformed or wrong-version value reads as empty. */
function parseSnapshot(text: string | null): Record<string, ChallengeBest> {
  try {
    // Null, primitives and a missing playlists map throw or yield nothing below; the catch reads them as empty.
    const value: unknown = JSON.parse(String(text));
    const { schemaVersion, playlists } = value as Record<string, unknown>;
    if (schemaVersion !== CHALLENGE_SCHEMA_VERSION) return {};
    const result: Record<string, ChallengeBest> = {};
    for (const [id, best] of Object.entries(playlists as object)) {
      if (!validBest(best)) return {};
      result[id] = { entriesCleared: best.entriesCleared, completed: best.completed };
    }
    return result;
  } catch {
    return {};
  }
}

export class ChallengeBestStore {
  private bests: Record<string, ChallengeBest> = {};
  private storage: HistoryStorage = NO_STORAGE;

  constructor(getStorage: () => HistoryStorage) {
    try {
      const storage = getStorage();
      this.bests = parseSnapshot(storage.getItem(CHALLENGE_STORAGE_KEY));
      this.storage = storage;
    } catch {
      // storage stays NO_STORAGE
    }
  }

  read(playlistId: string): ChallengeBest {
    return this.bests[playlistId] ?? EMPTY_BEST;
  }

  /** Keeps the larger `entriesCleared`; `completed` never goes back to false. */
  record(playlistId: string, entriesCleared: number, completed: boolean): void {
    const current = this.read(playlistId);
    this.bests = {
      ...this.bests,
      [playlistId]: {
        entriesCleared: Math.max(current.entriesCleared, entriesCleared),
        completed: current.completed || completed,
      },
    };
    const snapshot: ChallengeBestSnapshot = { schemaVersion: CHALLENGE_SCHEMA_VERSION, playlists: this.bests };
    try {
      this.storage.setItem(CHALLENGE_STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      this.storage = NO_STORAGE;
    }
  }
}
