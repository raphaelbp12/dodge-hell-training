import type { HistoryStorage } from "./attempts";

export const CUSTOM_BOSSES_STORAGE_KEY = "dodge-hell-training.custom-bosses";

/** The "Custom bosses" feature flag: off until the player turns it on, and off when storage is blocked. */
export function readCustomBosses(getStorage: () => HistoryStorage): boolean {
  try {
    return getStorage().getItem(CUSTOM_BOSSES_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export function saveCustomBosses(getStorage: () => HistoryStorage, shown: boolean): void {
  try {
    getStorage().setItem(CUSTOM_BOSSES_STORAGE_KEY, String(shown));
  } catch {
    // Blocked or full storage: the choice lasts for this visit only.
  }
}
