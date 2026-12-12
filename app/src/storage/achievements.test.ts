import { expect, test, vi } from "vitest";
import { HISTORY_STORAGE_KEY } from "./attempts";
import { ZOOM_STORAGE_KEY } from "./zoom";
import {
  ACHIEVEMENTS_SCHEMA_VERSION,
  ACHIEVEMENTS_STORAGE_KEY,
  AchievementStore,
} from "./achievements";

const KNOWN = ["a", "b", "c"];

function boundary(value: string | null = null) {
  return { getItem: vi.fn(() => value), setItem: vi.fn() };
}
const saved = (earned: unknown, schemaVersion: unknown = 1) =>
  JSON.stringify({ schemaVersion, earned });

test("uses its own versioned key", () => {
  expect(ACHIEVEMENTS_STORAGE_KEY).toBe("dodge-hell-training.achievements");
  expect(ACHIEVEMENTS_SCHEMA_VERSION).toBe(1);
  expect(ACHIEVEMENTS_STORAGE_KEY).not.toBe(HISTORY_STORAGE_KEY);
  expect(ACHIEVEMENTS_STORAGE_KEY).not.toBe(ZOOM_STORAGE_KEY);
});

test("starts empty without saved data and does not write on load", () => {
  const storage = boundary();
  const store = new AchievementStore(() => storage, KNOWN);
  expect(store.earned()).toEqual([]);
  expect(storage.getItem).toHaveBeenCalledWith(ACHIEVEMENTS_STORAGE_KEY);
  expect(storage.setItem).not.toHaveBeenCalled();
});

test("reads valid saved medals, including time zero, frozen", () => {
  const storage = boundary(
    saved([
      { id: "a", earnedAt: 0 },
      { id: "c", earnedAt: 1700000000000, extra: true },
    ]),
  );
  const store = new AchievementStore(() => storage, KNOWN);
  expect(store.earned()).toEqual([
    { id: "a", earnedAt: 0 },
    { id: "c", earnedAt: 1700000000000 },
  ]);
  expect(Object.isFrozen(store.earned())).toBe(true);
  expect(Object.isFrozen(store.earned()[0])).toBe(true);
  expect(storage.setItem).not.toHaveBeenCalled();
});

test("drops unknown ids and later duplicates from saved data", () => {
  const storage = boundary(
    saved([
      { id: "zz", earnedAt: 5 },
      { id: "b", earnedAt: 1 },
      { id: "b", earnedAt: 2 },
    ]),
  );
  const store = new AchievementStore(() => storage, KNOWN);
  expect(store.earned()).toEqual([{ id: "b", earnedAt: 1 }]);
});

test.each([
  ["malformed JSON", "{"],
  ["null", "null"],
  ["an array", "[]"],
  ["no version", JSON.stringify({ earned: [] })],
  ["a newer version", saved([], 2)],
  ["a string version", saved([], "1")],
  ["earned not an array", saved({})],
  ["a null entry", saved([null])],
  ["a numeric id", saved([{ id: 1, earnedAt: 1 }])],
  ["a missing time", saved([{ id: "a" }])],
  ["a string time", saved([{ id: "a", earnedAt: "1" }])],
  ["a negative time", saved([{ id: "a", earnedAt: -1 }])],
  ["one bad entry among good ones", saved([{ id: "b", earnedAt: 1 }, { id: "c", earnedAt: "1" }])],
  ["an infinite time", '{"schemaVersion":1,"earned":[{"id":"a","earnedAt":1e999}]}'],
])("rejects %s, keeps the saved text and earns for this visit only", (_, text) => {
  const storage = boundary(text);
  const store = new AchievementStore(() => storage, KNOWN);
  expect(store.earned()).toEqual([]);
  expect(store.earn(["a"], 9)).toEqual(["a"]);
  expect(store.earned()).toEqual([{ id: "a", earnedAt: 9 }]);
  expect(storage.setItem).not.toHaveBeenCalled();
});

test("survives storage that is unavailable or throws on read", () => {
  const unavailable = new AchievementStore(() => {
    throw new Error("blocked");
  }, KNOWN);
  expect(unavailable.earn(["b"], 3)).toEqual(["b"]);
  const storage = {
    getItem: vi.fn(() => {
      throw new Error("denied");
    }),
    setItem: vi.fn(),
  };
  const store = new AchievementStore(() => storage, KNOWN);
  expect(store.earn(["a"], 1)).toEqual(["a"]);
  expect(storage.setItem).not.toHaveBeenCalled();
});

test("earns new known ids once, saves them in order and returns only the new ones", () => {
  const storage = boundary(saved([{ id: "b", earnedAt: 1 }]));
  const store = new AchievementStore(() => storage, KNOWN);
  expect(store.earn(["c", "zz", "b", "a", "c"], 50)).toEqual(["c", "a"]);
  expect(store.earned()).toEqual([
    { id: "b", earnedAt: 1 },
    { id: "c", earnedAt: 50 },
    { id: "a", earnedAt: 50 },
  ]);
  expect(Object.isFrozen(store.earned())).toBe(true);
  expect(storage.setItem).toHaveBeenCalledExactlyOnceWith(
    ACHIEVEMENTS_STORAGE_KEY,
    '{"schemaVersion":1,"earned":[{"id":"b","earnedAt":1},{"id":"c","earnedAt":50},{"id":"a","earnedAt":50}]}',
  );
});

test("re-earning held, unknown or no ids changes and writes nothing", () => {
  const storage = boundary();
  const store = new AchievementStore(() => storage, KNOWN);
  store.earn(["a"], 1);
  storage.setItem.mockClear();
  for (const ids of [["a"], ["zz"], []]) expect(store.earn(ids, 2)).toEqual([]);
  expect(store.earned()).toEqual([{ id: "a", earnedAt: 1 }]);
  expect(storage.setItem).not.toHaveBeenCalled();
});

test("a failing write keeps the medal for this visit and stops further writes", () => {
  const storage = boundary();
  storage.setItem.mockImplementation(() => {
    throw new Error("quota");
  });
  const store = new AchievementStore(() => storage, KNOWN);
  expect(store.earn(["a"], 1)).toEqual(["a"]);
  expect(store.earn(["b"], 2)).toEqual(["b"]);
  expect(store.earned().map(({ id }) => id)).toEqual(["a", "b"]);
  expect(storage.setItem).toHaveBeenCalledTimes(1);
});

test("round-trips through a real store", () => {
  const map = new Map<string, string>();
  const storage = {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
  };
  new AchievementStore(() => storage, KNOWN).earn(["c"], 7);
  expect(new AchievementStore(() => storage, KNOWN).earned()).toEqual([
    { id: "c", earnedAt: 7 },
  ]);
});
