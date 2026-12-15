import { expect, test } from "vitest";
import { ENCOUNTER_LIST } from "../../game/config/encounter";
import { PLAYLISTS } from "../../game/config/playlists";
import { replayNickname, replayTitle } from "./replayNames";

test("the same seed always gives the same name", () => {
  expect(replayNickname(18234)).toBe(replayNickname(18234));
});

test("small seeds give several different names", () => {
  const names = new Set([1, 2, 3, 4, 5, 6, 7, 8].map(replayNickname));
  expect(names.size).toBeGreaterThan(4);
});

test.each([0, 7, -5, 3.7, 4294967295, -1.5, Number.MAX_SAFE_INTEGER])(
  "seed %s gives two capitalised words",
  (seed) => {
    expect(replayNickname(seed)).toMatch(/^[A-Z][a-z]+ [A-Z][a-z]+$/);
  },
);

test("replayTitle names a fight by its encounter, a run by its playlist, and falls back to the raw id", () => {
  const [encounter] = ENCOUNTER_LIST;
  const [playlist] = PLAYLISTS;
  expect(replayTitle({ encounterId: encounter.id })).toBe(encounter.displayName);
  expect(replayTitle({ encounterId: encounter.id, run: { playlistId: playlist.id, fightsCleared: 1, lastFightSteps: 5 } })).toBe(
    playlist.displayName,
  );
  expect(replayTitle({ encounterId: "gone-boss" })).toBe("gone-boss");
  expect(replayTitle({ encounterId: encounter.id, run: { playlistId: "gone-list", fightsCleared: 0, lastFightSteps: 1 } })).toBe("gone-list");
});
