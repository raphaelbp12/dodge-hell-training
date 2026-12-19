import { expect, test, vi } from "vitest";
import { CUSTOM_BOSSES_STORAGE_KEY, readCustomBosses, saveCustomBosses } from "./featureFlags";

const boundary = (value: string | null) => ({ getItem: vi.fn(() => value), setItem: vi.fn() });

test.each([
  [null, false],
  ["true", true],
  ["false", false],
  ["1", false],
  ["{", false],
])("a saved value of %s reads as %s", (text, shown) => {
  const storage = boundary(text);
  expect(readCustomBosses(() => storage)).toBe(shown);
  expect(storage.getItem).toHaveBeenCalledWith(CUSTOM_BOSSES_STORAGE_KEY);
});

test.each([true, false])("saving %s writes it under the flag's own key", (shown) => {
  const storage = boundary(null);
  saveCustomBosses(() => storage, shown);
  expect(storage.setItem).toHaveBeenCalledExactlyOnceWith(CUSTOM_BOSSES_STORAGE_KEY, String(shown));
});

test("blocked storage reads as off and does not stop the page", () => {
  const blocked = () => {
    throw Error("blocked");
  };
  expect(readCustomBosses(blocked)).toBe(false);
  expect(() => saveCustomBosses(blocked, true)).not.toThrow();
});
