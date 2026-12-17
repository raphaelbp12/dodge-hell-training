import { expect, test, vi } from "vitest";
import type { PlayerSkinId } from "../game/config/skins";
import { SkinPreference, SKIN_STORAGE_KEY } from "./skin";

function boundary(value: string | null = null) {
  return { getItem: vi.fn(() => value), setItem: vi.fn() };
}

test("defaults to paladin and reads a saved skin without writing", () => {
  expect(new SkinPreference(() => boundary()).get()).toBe("paladin");
  const storage = boundary('"scout"');
  expect(new SkinPreference(() => storage).get()).toBe("scout");
  expect(storage.getItem).toHaveBeenCalledWith(SKIN_STORAGE_KEY);
  expect(storage.setItem).not.toHaveBeenCalled();
});

test.each(["{", "null", "1", '"ghost"', "scout"])(
  "falls back to paladin on stored %s and keeps the stored text",
  (text) => {
    const storage = boundary(text);
    const preference = new SkinPreference(() => storage);
    expect(preference.get()).toBe("paladin");
    preference.set("scout");
    expect(preference.get()).toBe("scout");
    expect(storage.setItem).not.toHaveBeenCalled();
  },
);

test("writes a change once and rejects an unknown id", () => {
  const storage = boundary();
  const preference = new SkinPreference(() => storage);
  preference.set("scout");
  preference.set("scout");
  expect(storage.setItem).toHaveBeenCalledExactlyOnceWith(
    SKIN_STORAGE_KEY,
    '"scout"',
  );
  expect(() => preference.set("ghost" as PlayerSkinId)).toThrow(RangeError);
  expect(preference.get()).toBe("scout");
});

test.each(["getter", "read", "quota"])("%s failure keeps a visit-local value", (failure) => {
  const storage = boundary();
  if (failure === "read")
    storage.getItem.mockImplementation(() => {
      throw Error("blocked");
    });
  if (failure === "quota")
    storage.setItem.mockImplementation(() => {
      throw Error("quota");
    });
  const preference = new SkinPreference(() => {
    if (failure === "getter") throw Error("blocked");
    return storage;
  });
  preference.set("scout");
  expect(preference.get()).toBe("scout");
});
