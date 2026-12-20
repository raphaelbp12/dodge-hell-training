import type { HistoryStorage } from "./attempts";
import { StoredPreference } from "./stored-preference";

export const CUSTOM_BOSSES_STORAGE_KEY = "dodge-hell-training.custom-bosses";

/** The "Custom bosses" feature flag: off until the player turns it on, and off when storage is blocked. */
const customBosses = (getStorage: () => HistoryStorage) =>
  new StoredPreference(getStorage, CUSTOM_BOSSES_STORAGE_KEY, (value) => value === true, false, "overwrite");

export function readCustomBosses(getStorage: () => HistoryStorage): boolean {
  return customBosses(getStorage).get();
}

export function saveCustomBosses(getStorage: () => HistoryStorage, shown: boolean): void {
  customBosses(getStorage).set(shown);
}
