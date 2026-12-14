import { describe, expect, test } from "vitest";
import {
  acceptsGameplayKeys,
  gameplayFocus,
  nextOverlaysVisible,
  shownWhenVisible,
  weaponZoneShown,
} from "./overlay-visibility";

describe("acceptsGameplayKeys (H is ignored while paused and on other screens)", () => {
  test.each(["countdown", "playing"])("accepts keys in %s with host focus", (phase) => {
    expect(acceptsGameplayKeys(true, phase)).toBe(true);
  });
  test.each(["paused", "home", "ended"])("ignores keys in %s", (phase) => {
    expect(acceptsGameplayKeys(true, phase)).toBe(false);
  });
  test("ignores keys without host focus", () => {
    expect(acceptsGameplayKeys(false, "playing")).toBe(false);
  });
});

describe("gameplayFocus", () => {
  const inMain = { inAppMain: true, inTextField: false };
  test("live play needs the host focused, wherever else focus is", () => {
    expect(gameplayFocus(true, false, inMain)).toBe(true);
    expect(gameplayFocus(false, false, inMain)).toBe(false);
  });
  test("a replay accepts focus anywhere in main but not outside it or in a text field", () => {
    expect(gameplayFocus(false, true, inMain)).toBe(true);
    expect(gameplayFocus(true, true, { inAppMain: false, inTextField: false })).toBe(false);
    expect(gameplayFocus(true, true, { inAppMain: true, inTextField: true })).toBe(false);
  });
});

describe("weaponZoneShown", () => {
  test("draws only with an aim, while playing, with overlays visible", () => {
    expect(weaponZoneShown(0.5, "playing", true)).toBe(true);
    expect(weaponZoneShown(0.5, "playing", false)).toBe(false);
    expect(weaponZoneShown(null, "playing", true)).toBe(false);
    expect(weaponZoneShown(0.5, "paused", true)).toBe(false);
  });
});

describe("nextOverlaysVisible", () => {
  test("H flips the flag and a second press restores it", () => {
    const hidden = nextOverlaysVisible(true, { code: "KeyH", repeat: false });
    expect(hidden).toBe(false);
    expect(nextOverlaysVisible(hidden, { code: "KeyH", repeat: false })).toBe(true);
  });

  test("a held key (repeat) flips once", () => {
    expect(nextOverlaysVisible(false, { code: "KeyH", repeat: true })).toBe(false);
  });

  test("other keys leave the flag alone", () => {
    expect(nextOverlaysVisible(true, { code: "KeyO", repeat: false })).toBe(true);
  });
});

test("shownWhenVisible keeps the items while visible and drops them while hidden", () => {
  expect(shownWhenVisible(true, [1, 2])).toEqual([1, 2]);
  expect(shownWhenVisible(false, [1, 2])).toEqual([]);
});
