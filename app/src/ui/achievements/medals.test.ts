import { expect, test } from "vitest";
import { ENCOUNTER_LIST, encounterConfigOf } from "../../game/config/encounter";
import type { AttemptRecord } from "../../storage/attempts";
import { earnedMedals, MEDAL_IDS, MEDALS } from "./medals";

const versions = ENCOUNTER_LIST.map(({ id }) => encounterConfigOf(id).rulesVersion);
const full = versions[0];
let next = 0;
const record = (over: Partial<AttemptRecord> = {}): AttemptRecord => ({
  id: `r${next++}`,
  rulesVersion: full,
  elapsedSeconds: 10,
  hitsTaken: 9,
  outcome: "death",
  ...over,
});

test("medals have unique ids and a name, description and glyph", () => {
  expect(new Set(MEDAL_IDS).size).toBe(MEDALS.length);
  expect(MEDALS.length).toBeGreaterThanOrEqual(12);
  for (const medal of MEDALS) {
    expect(medal.name).not.toBe("");
    expect(medal.description).toMatch(/\.$/);
    expect(medal.glyph).toMatch(/^M/);
  }
});

test("no records earn nothing", () => {
  expect(earnedMedals([])).toEqual([]);
});

test("attempt counters count drills and stale rules", () => {
  const stale = (n: number) =>
    Array.from({ length: n }, () => record({ rulesVersion: `${full}-drill-p0`, elapsedSeconds: 500 }));
  expect(earnedMedals(stale(1))).toEqual(["first-attempt"]);
  expect(earnedMedals(stale(24))).toEqual(["first-attempt"]);
  expect(earnedMedals(stale(25))).toEqual(["first-attempt", "attempts-25"]);
  expect(earnedMedals(stale(100))).toContain("attempts-100");
});

test("survival thresholds are inclusive and need a current-rules fight", () => {
  expect(earnedMedals([record({ elapsedSeconds: 29.9 })])).not.toContain("survive-30");
  expect(earnedMedals([record({ elapsedSeconds: 30 })])).toContain("survive-30");
  expect(earnedMedals([record({ elapsedSeconds: 60 })])).toEqual(
    expect.arrayContaining(["survive-30", "survive-60"]),
  );
  expect(earnedMedals([record({ elapsedSeconds: 120 })])).toContain("survive-120");
  expect(earnedMedals([record({ elapsedSeconds: 999, rulesVersion: "old-1" })])).toEqual([
    "first-attempt",
  ]);
});

test("Unbroken needs 60 s and at most 3 hits in the same attempt", () => {
  expect(
    earnedMedals([record({ elapsedSeconds: 60, hitsTaken: 4 }), record({ elapsedSeconds: 5, hitsTaken: 0 })]),
  ).not.toContain("survive-60-clean");
  expect(earnedMedals([record({ elapsedSeconds: 60, hitsTaken: 3 })])).toContain("survive-60-clean");
});

test("clear medals by hits taken", () => {
  const ids = (hitsTaken: number) =>
    earnedMedals([record({ outcome: "cleared", hitsTaken })]).filter((id) => id.startsWith("clear"));
  expect(ids(6)).toEqual(["clear"]);
  expect(ids(5)).toEqual(["clear", "clear-5-hits"]);
  expect(ids(0)).toEqual(["clear", "clear-5-hits", "clear-no-hit"]);
  expect(earnedMedals([record({ hitsTaken: 0 })])).not.toContain("clear");
});

test("every-boss medals need each encounter at its current rules", () => {
  const tried = versions.map((rulesVersion) => record({ rulesVersion }));
  expect(earnedMedals(tried.slice(1))).not.toContain("try-every-boss");
  expect(earnedMedals(tried)).toContain("try-every-boss");
  expect(earnedMedals(tried)).not.toContain("clear-every-boss");
  const cleared = versions.map((rulesVersion) => record({ rulesVersion, outcome: "cleared" }));
  expect(earnedMedals(cleared)).toContain("clear-every-boss");
  expect(earnedMedals(cleared.slice(1))).not.toContain("clear-every-boss");
});
