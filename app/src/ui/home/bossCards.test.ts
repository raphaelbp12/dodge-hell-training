import { expect, test } from "vitest";
import {
  DEFAULT_ENCOUNTER_ID,
  ENCOUNTER_LIST,
  encounterConfigOf,
} from "../../game/config/encounter";
import { BOSS_ACCENTS, bossCardsOf } from "./bossCards";

test("one card per encounter, each with its own accent and its phase count", () => {
  const cards = bossCardsOf([]);
  const others = ENCOUNTER_LIST.map((e) => e.id).filter((id) => id !== DEFAULT_ENCOUNTER_ID);
  expect(cards.map((card) => card.id)).toEqual([DEFAULT_ENCOUNTER_ID, ...others]);
  for (const card of cards) {
    expect(card.accent).toBe(BOSS_ACCENTS[card.id]);
    expect(card.phaseCount).toBeGreaterThan(0);
    expect(card.bestSeconds).toBeNull();
  }
});

test("the best is the longest full-fight survival under the current rules only", () => {
  const queen = encounterConfigOf("killer-bee-queen").rulesVersion;
  const record = (rulesVersion: string, elapsedSeconds: number) => ({
    id: String(elapsedSeconds),
    rulesVersion,
    elapsedSeconds,
    hitsTaken: 0,
    outcome: "death" as const,
  });
  const cards = bossCardsOf([
    record(queen, 12),
    record(queen, 31.5),
    record("stale-rules", 99),
  ]);
  expect(cards.find((card) => card.id === "killer-bee-queen")?.bestSeconds).toBe(31.5);
  expect(cards.find((card) => card.id === "crystal-worm")?.bestSeconds).toBeNull();
});
