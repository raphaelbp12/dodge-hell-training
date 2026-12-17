import { describe, expect, test } from "vitest";
import { DIFFICULTY_IDS } from "./difficulties";
import { ENCOUNTER_CONFIGS, encounterConfigOf } from "./encounter/authored";
import { PLAYLISTS, loadPlaylists, orderPlaylists, playlistOf, validatePlaylist } from "./playlists";

/** The owner's list of 2026-12-16: each encounter with the phases it drills. */
const ENTRY_ORDER = [
  ["killer-bee-queen", [2]],
  ["killer-bee-queen", [3]],
  ["leucoryx", undefined],
  ["miasma", undefined],
  ["patience", undefined],
  ["celestial", undefined],
  ["kitsune-umi", [1]],
];

const valid = (overrides: Record<string, unknown> = {}): Record<string, unknown> => ({
  id: "easy",
  displayName: "Easy",
  entries: [{ encounterId: "loom", difficulty: "easy" }],
  ...overrides,
});
const check = (value: unknown, file = "easy"): unknown => validatePlaylist(value, file, ENCOUNTER_CONFIGS);

describe("shipped playlists", () => {
  test("are easy, normal and hard in that order", () => {
    expect(PLAYLISTS.map((playlist) => playlist.id)).toEqual(["easy", "normal", "hard"]);
    expect(PLAYLISTS.map((playlist) => playlist.displayName)).toEqual(["Easy", "Normal", "Hard"]);
  });

  test.each(DIFFICULTY_IDS)("%s lists the seven fights in order at its own difficulty", (id) => {
    const playlist = playlistOf(id);
    expect(playlist.entries.map((entry) => [entry.encounterId, entry.drillPhaseIndices])).toEqual(ENTRY_ORDER);
    expect(playlist.entries.every((entry) => entry.difficulty === id)).toBe(true);
  });

  test.each([
    ["killer-bee-queen", 2, "phase-3-pond-barrage"],
    ["killer-bee-queen", 3, "phase-4-glaive-circle"],
    ["kitsune-umi", 1, "phase-2-rage"],
  ])("the drilled phase of %s at index %i is %s", (encounterId, index, phaseId) => {
    const config = encounterConfigOf(encounterId);
    expect(config.archetypes[config.primaryArchetypeId].phases[index].id).toBe(phaseId);
  });

  test("an unknown playlist id is rejected", () => {
    expect(() => playlistOf("nope")).toThrow(/nope/);
  });
});

describe("validatePlaylist", () => {
  test("accepts a minimal playlist", () => {
    expect(check(valid())).toEqual(valid());
  });

  test.each([
    ["a non-object", "x", /easy/],
    ["an empty id", valid({ id: "" }), /easy\.id/],
    ["a non-string id", valid({ id: 3 }), /easy\.id/],
    ["an id that differs from the file name", valid({ id: "normal" }), /easy\.id/],
    ["an empty display name", valid({ displayName: " " }), /easy\.displayName/],
    ["a missing display name", valid({ displayName: undefined }), /easy\.displayName/],
    ["no entries", valid({ entries: [] }), /easy\.entries/],
    ["non-list entries", valid({ entries: {} }), /easy\.entries/],
    ["an unknown playlist key", valid({ extra: 1 }), /easy\.extra/],
    ["a non-object entry", valid({ entries: [4] }), /easy\.entries\[0\]/],
    [
      "an unknown encounter",
      valid({ entries: [{ encounterId: "nope", difficulty: "easy" }] }),
      /easy\.entries\[0\]\.encounterId/,
    ],
    [
      "an unknown difficulty",
      valid({ entries: [{ encounterId: "loom", difficulty: "extreme" }] }),
      /easy\.entries\[0\]\.difficulty/,
    ],
    [
      "an unknown entry key",
      valid({ entries: [{ encounterId: "loom", difficulty: "easy", extra: 1 }] }),
      /easy\.entries\[0\]\.extra/,
    ],
  ])("rejects %s", (_name, value, pattern) => {
    expect(() => check(value)).toThrow(pattern);
  });

  const queen = (drillPhaseIndices: unknown): Record<string, unknown> =>
    valid({ entries: [{ encounterId: "killer-bee-queen", difficulty: "easy", drillPhaseIndices }] });

  test.each([
    ["an empty list", []],
    ["a non-list", 2],
    ["a repeated index", [2, 2]],
    ["a decreasing list", [3, 2]],
    ["a fraction", [1.5]],
    ["a negative index", [-1]],
    ["an index past the last phase", [99]],
  ])("rejects a drill with %s", (_name, indices) => {
    expect(() => check(queen(indices))).toThrow(/easy\.entries\[0\]\.drillPhaseIndices/);
  });

  test("accepts an increasing drill on a defeat and on a survive encounter", () => {
    expect(() => check(queen([1, 2]))).not.toThrow();
    const entries = [{ encounterId: "kitsune-umi", difficulty: "easy", drillPhaseIndices: [1] }];
    expect(check(valid({ entries }))).toEqual(valid({ entries }));
  });

  test("names the offending index of a list", () => {
    expect(() => check(queen([2, 99]))).toThrow(/drillPhaseIndices\[1\]/);
  });
});

describe("orderPlaylists and loadPlaylists", () => {
  const playlist = (id: string) => ({ id, displayName: id, entries: [] });

  test("puts easy, normal, hard first, then the others by id", () => {
    const ordered = orderPlaylists([playlist("zed"), playlist("hard"), playlist("alpha"), playlist("easy"), playlist("normal")]);
    expect(ordered.map((item) => item.id)).toEqual(["easy", "normal", "hard", "alpha", "zed"]);
  });

  test("keeps the fixed order when some are absent", () => {
    expect(orderPlaylists([playlist("hard"), playlist("easy")]).map((item) => item.id)).toEqual(["easy", "hard"]);
  });

  test("rejects an id used by two files", () => {
    expect(() => orderPlaylists([playlist("easy"), playlist("easy")])).toThrow(/easy/);
  });

  test("adding a fourth playlist needs only a new file", () => {
    const files = { "../data/playlists/extra.json": valid({ id: "extra" }), "../data/playlists/easy.json": valid() };
    expect(loadPlaylists(files, ENCOUNTER_CONFIGS).map((item) => item.id)).toEqual(["easy", "extra"]);
  });

  test("reports the file of a bad playlist", () => {
    expect(() => loadPlaylists({ "../data/playlists/bad.json": valid() }, ENCOUNTER_CONFIGS)).toThrow(/bad\.id/);
  });
});
