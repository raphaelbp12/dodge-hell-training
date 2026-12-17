import { describe, expect, test, vi } from "vitest";
import { HISTORY_STORAGE_KEY } from "./attempts";
import { CHALLENGE_SCHEMA_VERSION, CHALLENGE_STORAGE_KEY, ChallengeBestStore } from "./challenge";
import { ZOOM_STORAGE_KEY } from "./zoom";

function memory(initial: string | null = null) {
  const values = new Map<string, string>();
  if (initial !== null) values.set(CHALLENGE_STORAGE_KEY, initial);
  return {
    values,
    getItem: vi.fn((key: string) => values.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => void values.set(key, value)),
  };
}
const EMPTY = { entriesCleared: 0, completed: false };

describe("ChallengeBestStore", () => {
  test("the key is its own and the schema is version 2", () => {
    expect(CHALLENGE_STORAGE_KEY).toBe("dodge-hell-training.challenge");
    expect(new Set([CHALLENGE_STORAGE_KEY, HISTORY_STORAGE_KEY, ZOOM_STORAGE_KEY]).size).toBe(3);
    expect(CHALLENGE_SCHEMA_VERSION).toBe(2);
  });

  test("reads empty for an unknown playlist and writes nothing", () => {
    const storage = memory();
    expect(new ChallengeBestStore(() => storage).read("easy")).toEqual(EMPTY);
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  test("round trips through a new instance and stores the snapshot shape", () => {
    const storage = memory();
    new ChallengeBestStore(() => storage).record("easy", 4, false);
    expect(JSON.parse(storage.values.get(CHALLENGE_STORAGE_KEY) ?? "")).toEqual({
      schemaVersion: 2,
      playlists: { easy: { entriesCleared: 4, completed: false } },
    });
    expect(new ChallengeBestStore(() => storage).read("easy")).toEqual({ entriesCleared: 4, completed: false });
  });

  test("a lower later result does not replace a higher one", () => {
    const store = new ChallengeBestStore(() => memory());
    store.record("easy", 5, false);
    store.record("easy", 2, false);
    expect(store.read("easy").entriesCleared).toBe(5);
    store.record("easy", 6, false);
    expect(store.read("easy").entriesCleared).toBe(6);
  });

  test("completed is sticky", () => {
    const store = new ChallengeBestStore(() => memory());
    store.record("easy", 6, true);
    store.record("easy", 1, false);
    expect(store.read("easy")).toEqual({ entriesCleared: 6, completed: true });
    store.record("easy", 6, false);
    expect(store.read("easy").completed).toBe(true);
  });

  test("a later completion upgrades a stored non-complete best", () => {
    const store = new ChallengeBestStore(() => memory());
    store.record("easy", 3, false);
    store.record("easy", 3, true);
    expect(store.read("easy")).toEqual({ entriesCleared: 3, completed: true });
  });

  test("two playlists do not affect each other, also after a reload", () => {
    const storage = memory();
    const store = new ChallengeBestStore(() => storage);
    store.record("easy", 3, false);
    store.record("hard", 6, true);
    const reloaded = new ChallengeBestStore(() => storage);
    expect(reloaded.read("easy")).toEqual({ entriesCleared: 3, completed: false });
    expect(reloaded.read("hard")).toEqual({ entriesCleared: 6, completed: true });
    expect(reloaded.read("normal")).toEqual(EMPTY);
  });

  test.each([
    ["malformed JSON", "{"],
    ["null", "null"],
    ["a best of the six-fight playlists", JSON.stringify({ schemaVersion: 1, playlists: { easy: { entriesCleared: 6, completed: true } } })],
    ["a later schema version", JSON.stringify({ schemaVersion: 3, playlists: { easy: { entriesCleared: 3, completed: true } } })],
    ["a missing playlists map", JSON.stringify({ schemaVersion: 2 })],
    ["a malformed best", JSON.stringify({ schemaVersion: 2, playlists: { easy: { entriesCleared: -1, completed: "yes" } } })],
    ["a fractional count", JSON.stringify({ schemaVersion: 2, playlists: { easy: { entriesCleared: 1.5, completed: false } } })],
  ])("%s reads as empty and the next write overwrites it", (_name, text) => {
    const storage = memory(text);
    const store = new ChallengeBestStore(() => storage);
    expect(store.read("easy")).toEqual(EMPTY);
    store.record("normal", 2, false);
    expect(JSON.parse(storage.values.get(CHALLENGE_STORAGE_KEY) ?? "")).toEqual({
      schemaVersion: 2,
      playlists: { normal: { entriesCleared: 2, completed: false } },
    });
  });

  test("a storage that throws on read reads as empty and does not break recording", () => {
    const store = new ChallengeBestStore(() => ({
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => undefined,
    }));
    expect(store.read("easy")).toEqual(EMPTY);
    expect(() => store.record("easy", 2, false)).not.toThrow();
  });

  test("a storage that cannot be obtained reads as empty", () => {
    const store = new ChallengeBestStore(() => {
      throw new Error("denied");
    });
    expect(store.read("easy")).toEqual(EMPTY);
    expect(() => store.record("easy", 2, false)).not.toThrow();
  });

  test("a storage that throws on write does not break play and the best stays for this visit", () => {
    const store = new ChallengeBestStore(() => ({
      getItem: () => null,
      setItem: () => {
        throw new Error("quota");
      },
    }));
    expect(() => store.record("easy", 2, false)).not.toThrow();
    expect(store.read("easy").entriesCleared).toBe(2);
  });

  test("a stored zero best is valid and read back", () => {
    const text = JSON.stringify({ schemaVersion: 2, playlists: { easy: { entriesCleared: 0, completed: true } } });
    expect(new ChallengeBestStore(() => memory(text)).read("easy")).toEqual({ entriesCleared: 0, completed: true });
  });

  test("each field is validated on its own", () => {
    for (const best of [{ entriesCleared: -1, completed: false }, { entriesCleared: 1, completed: "yes" }]) {
      const text = JSON.stringify({ schemaVersion: 2, playlists: { ok: { entriesCleared: 2, completed: true }, bad: best } });
      expect(new ChallengeBestStore(() => memory(text)).read("ok")).toEqual(EMPTY);
    }
  });

  test("after a failed write no further writes are attempted", () => {
    const setItem = vi.fn(() => {
      throw new Error("quota");
    });
    const store = new ChallengeBestStore(() => ({ getItem: () => null, setItem }));
    store.record("easy", 1, false);
    store.record("easy", 2, false);
    expect(setItem).toHaveBeenCalledTimes(1);
  });

  test("stores nothing but best results", () => {
    const storage = memory();
    new ChallengeBestStore(() => storage).record("easy", 1, false);
    expect([...storage.values.keys()]).toEqual([CHALLENGE_STORAGE_KEY]);
    expect(Object.keys(JSON.parse(storage.values.get(CHALLENGE_STORAGE_KEY) ?? ""))).toEqual(["schemaVersion", "playlists"]);
  });
});
