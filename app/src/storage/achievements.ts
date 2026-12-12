import { isRecord } from "../game/config/validate/primitives";
import type { HistoryStorage } from "./attempts";

export const ACHIEVEMENTS_STORAGE_KEY = "dodge-hell-training.achievements";
export const ACHIEVEMENTS_SCHEMA_VERSION = 1;

export type EarnedMedal = Readonly<{ id: string; earnedAt: number }>;

function isEarnedMedal(value: unknown): value is EarnedMedal {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.earnedAt === "number" &&
    Number.isFinite(value.earnedAt) &&
    value.earnedAt >= 0
  );
}

/** Earned medals, kept for good even after their attempt leaves the history. */
export class AchievementStore {
  private storage: HistoryStorage | null = null;
  private earnedList: readonly EarnedMedal[] = Object.freeze([]);
  private readonly knownIds: ReadonlySet<string>;

  constructor(getStorage: () => HistoryStorage, knownIds: readonly string[]) {
    this.knownIds = new Set(knownIds);
    try {
      const storage = getStorage();
      const text = storage.getItem(ACHIEVEMENTS_STORAGE_KEY);
      if (text !== null) {
        const parsed: unknown = JSON.parse(text);
        if (
          !isRecord(parsed) ||
          parsed.schemaVersion !== ACHIEVEMENTS_SCHEMA_VERSION ||
          !Array.isArray(parsed.earned) ||
          !parsed.earned.every(isEarnedMedal)
        ) {
          throw new TypeError("Unrecognized achievements");
        }
        // A medal retired from the game is dropped; the rest stay earned.
        this.earnedList = this.normalised(parsed.earned);
      }
      this.storage = storage;
    } catch {
      // Unreadable or unrecognised: `storage` stays null, so the saved text is never overwritten.
    }
  }

  private normalised(list: readonly EarnedMedal[]): readonly EarnedMedal[] {
    const seen = new Set<string>();
    return Object.freeze(
      list
        .filter(({ id }) => {
          if (!this.knownIds.has(id) || seen.has(id)) return false;
          seen.add(id);
          return true;
        })
        .map(({ id, earnedAt }) => Object.freeze({ id, earnedAt })),
    );
  }

  earned(): readonly EarnedMedal[] {
    return this.earnedList;
  }

  /** Records the given ids as earned at `now`; returns those not held before. */
  earn(ids: readonly string[], now: number): string[] {
    const held = new Set(this.earnedList.map(({ id }) => id));
    const fresh = [...new Set(ids)].filter(
      (id) => this.knownIds.has(id) && !held.has(id),
    );
    if (fresh.length === 0) return fresh;
    this.earnedList = this.normalised([
      ...this.earnedList,
      ...fresh.map((id) => ({ id, earnedAt: now })),
    ]);
    try {
      this.storage?.setItem(
        ACHIEVEMENTS_STORAGE_KEY,
        JSON.stringify({
          schemaVersion: ACHIEVEMENTS_SCHEMA_VERSION,
          earned: this.earnedList,
        }),
      );
    } catch {
      this.storage = null;
    }
    return fresh;
  }
}
