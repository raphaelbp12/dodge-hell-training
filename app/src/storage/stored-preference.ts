import type { HistoryStorage } from "./attempts";

export const OPTIONS_STORAGE_KEY = "dodge-hell-training.options";

/**
 * What `set` does after the stored value could not be read. Unparseable text: "keep" leaves it, the
 * others overwrite it. A read that throws: only "overwrite" still writes.
 */
export type UnreadablePolicy = "keep" | "overwrite-text" | "overwrite";

/** One JSON value under one storage key. Blocked or full storage keeps the value for the visit. */
export class StoredPreference<T> {
  private value: T;
  private storage: HistoryStorage | null = null;
  private readonly key: string;

  constructor(
    getStorage: () => HistoryStorage,
    key: string,
    parse: (value: unknown) => T,
    fallback: T,
    unreadable: UnreadablePolicy = "overwrite-text",
  ) {
    this.key = key;
    this.value = fallback;
    let text: string | null = null;
    try {
      const storage = getStorage();
      if (unreadable === "overwrite") this.storage = storage;
      text = storage.getItem(key);
      this.storage = storage;
    } catch {}
    try {
      if (text !== null) this.value = parse(JSON.parse(text));
    } catch {
      // Corrupt text: keep the default.
      if (unreadable === "keep") this.storage = null;
    }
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
