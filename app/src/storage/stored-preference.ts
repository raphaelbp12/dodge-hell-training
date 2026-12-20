import type { HistoryStorage } from "./attempts";

export const OPTIONS_STORAGE_KEY = "dodge-hell-training.options";

/** One JSON value under one storage key. Blocked or full storage keeps the value for the visit. */
export class StoredPreference<T> {
  private value: T;
  private storage: HistoryStorage | null = null;
  private readonly key: string;

  constructor(getStorage: () => HistoryStorage, key: string, parse: (value: unknown) => T, fallback: T) {
    this.key = key;
    this.value = fallback;
    let text: string | null = null;
    try {
      const storage = getStorage();
      text = storage.getItem(key);
      this.storage = storage;
    } catch {}
    try {
      if (text !== null) this.value = parse(JSON.parse(text));
    } catch {} // corrupt text: keep the default, the next set overwrites it
  }

  get(): T {
    return this.value;
  }

  set(value: T): void {
    this.value = value;
    try {
      this.storage?.setItem(this.key, JSON.stringify(value));
    } catch {
      this.storage = null;
    }
  }
}
