import { expect, test, vi } from "vitest";
import { DEFAULT_GAME_OPTIONS, parseGameOptions } from "../game/config/options";
import { OPTIONS_STORAGE_KEY, StoredPreference } from "./stored-preference";

function memory() {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
}

const open = (storage: () => ReturnType<typeof memory>) =>
  new StoredPreference(storage, OPTIONS_STORAGE_KEY, parseGameOptions, DEFAULT_GAME_OPTIONS);
const muted = { ...DEFAULT_GAME_OPTIONS, sounds: { ...DEFAULT_GAME_OPTIONS.sounds, muted: true } };

test("a value written is read back under the options key", () => {
  const storage = memory();
  expect(open(() => storage).get()).toEqual(DEFAULT_GAME_OPTIONS);
  open(() => storage).set(muted);
  expect(storage.getItem("dodge-hell-training.options")).not.toBeNull();
  expect(open(() => storage).get()).toEqual(muted);
});

test("corrupt text gives the default and can be overwritten", () => {
  const storage = memory();
  storage.setItem(OPTIONS_STORAGE_KEY, "{");
  const preference = open(() => storage);
  expect(preference.get()).toEqual(DEFAULT_GAME_OPTIONS);
  preference.set(muted);
  expect(open(() => storage).get()).toEqual(muted);
});

test("storage that throws keeps the value for the visit", () => {
  const fail = () => {
    throw new Error("blocked");
  };
  for (const storage of [fail, () => ({ ...memory(), getItem: fail }), () => ({ ...memory(), setItem: fail })]) {
    const preference = open(storage);
    expect(preference.get()).toEqual(DEFAULT_GAME_OPTIONS);
    preference.set(muted);
    expect(preference.get()).toEqual(muted);
  }
});

test.each([
  ["keep", "{", 0],
  ["keep", null, 0],
  ["overwrite-text", "{", 1],
  ["overwrite-text", null, 0],
  ["overwrite", "{", 1],
  ["overwrite", null, 1],
] as const)("%s: after unreadable text %s (null: the read throws) it writes %i times", (policy, text, writes) => {
  const setItem = vi.fn();
  const getItem = () => {
    if (text === null) throw new Error("blocked");
    return text;
  };
  new StoredPreference(() => ({ getItem, setItem }), "key", JSON.stringify, "", policy).set("next");
  expect(setItem).toHaveBeenCalledTimes(writes);
});
