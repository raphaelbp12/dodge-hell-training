import { expect, test } from "vitest";
import { challengeRulesVersion } from "../../game/config/challenge-entry";
import { DIFFICULTIES, DIFFICULTY_IDS } from "../../game/config/difficulties";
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

test("the clear-every-boss medal asks for every shipped encounter", () => {
  expect(ENCOUNTER_LIST).toHaveLength(14);
  const medal = MEDALS.find((m) => m.id === "clear-every-boss")!;
  expect(medal.name).toBe("Fourteen Crowns");
});

test("Fourteen Crowns counts a full Challenge clear at any difficulty, but not a drilled or stale one", () => {
  const { difficultiesVersion } = DIFFICULTIES;
  const challenge = (version: string, index: number) =>
    challengeRulesVersion(version, DIFFICULTY_IDS[index % DIFFICULTY_IDS.length]!, difficultiesVersion);
  const [first, ...others] = versions;
  const othersInChallenge = others.map((v, i) => record({ rulesVersion: challenge(v, i), outcome: "cleared" }));
  const crowned = [record({ rulesVersion: first, outcome: "cleared" }), ...othersInChallenge];
  expect(earnedMedals(crowned)).toContain("clear-every-boss");
  expect(earnedMedals(othersInChallenge)).not.toContain("clear-every-boss");
  const drilled = record({ rulesVersion: `${challenge(first!, 0)}-drill-p0`, outcome: "cleared" });
  expect(earnedMedals([drilled, ...othersInChallenge])).not.toContain("clear-every-boss");
  const stale = record({
    rulesVersion: challengeRulesVersion(first!, "easy", difficultiesVersion - 1),
    outcome: "cleared",
  });
  expect(earnedMedals([stale, ...othersInChallenge])).not.toContain("clear-every-boss");
  // Challenge records feed no other medal.
  expect(earnedMedals(othersInChallenge)).toEqual(["first-attempt"]);
});

test("DC-V59-25: a full Orrery clear counts for Fourteen Crowns and a drill of it counts for nothing", () => {
  const orrery = encounterConfigOf("orrery").rulesVersion;
  const others = versions.filter((v) => v !== orrery).map((v) => record({ rulesVersion: v, outcome: "cleared" }));
  expect(others).toHaveLength(13);
  expect(earnedMedals([...others, record({ rulesVersion: orrery, outcome: "cleared" })])).toContain("clear-every-boss");
  expect(earnedMedals([...others, record({ rulesVersion: `${orrery}-drill-p0`, outcome: "cleared" })])).not.toContain("clear-every-boss");
});

test("plan V59 step 164.2: a medal threshold reads the survive clock and falls back to elapsed time", () => {
  expect(earnedMedals([record({ elapsedSeconds: 40, surviveClockSeconds: 60 })])).toContain("survive-60");
  expect(earnedMedals([record({ elapsedSeconds: 60 })])).toContain("survive-60");
  expect(earnedMedals([record({ elapsedSeconds: 70, surviveClockSeconds: 20 })])).not.toContain("survive-30");
});

test("a fight at another speed earns no skill medal, and counts as an attempt like a drill", () => {
  const fast = record({ rulesVersion: `${full}-spd60`, elapsedSeconds: 999, hitsTaken: 0, outcome: "cleared" });
  const drill = record({ rulesVersion: `${full}-drill-p0`, elapsedSeconds: 999, hitsTaken: 0, outcome: "cleared" });
  expect(earnedMedals([fast])).toEqual(earnedMedals([drill]));
});
