import { expect, test } from "vitest";
import {
  DEFAULT_ENCOUNTER_ID,
  ENCOUNTER_LIST,
  encounterConfigOf,
} from "../../game/config/encounter";
import { BOSS_CARDS, bestSecondsOf, cardOf, isCustomBoss } from "./bossCards";

test("every encounter is on exactly one card, and the default encounter's card leads", () => {
  expect(BOSS_CARDS.flatMap((card) => card.encounterIds).sort()).toEqual(
    ENCOUNTER_LIST.map((entry) => entry.id).sort(),
  );
  expect(BOSS_CARDS[0].encounterIds).toEqual([DEFAULT_ENCOUNTER_ID]);
});

test("Kitsune Umi is the default, and the Moonlight Village cards lead the RotMG row", () => {
  expect(DEFAULT_ENCOUNTER_ID).toBe("kitsune-umi");
  expect(BOSS_CARDS.filter((card) => card.group === "RotMG").map((card) => card.id)).toEqual([
    "kitsune-umi",
    "dancer-miko",
    "sage-genji",
    "drummer-kaguya",
    "killer-bee-queen",
    "oryx-3",
    "patience",
    "crystal-worm",
  ]);
});

test("Loom, Orrery, Foundry and Switchyard are Custom, Oryx 3 holds its three fights, and only the Queen, Dancer Miko, Sage Genji and Drummer Kaguya are unpolished", () => {
  const ids = (cards: typeof BOSS_CARDS) => cards.map((card) => card.id);
  expect(ids(BOSS_CARDS.filter((card) => card.group === "Custom"))).toEqual(["loom", "orrery", "foundry", "switchyard"]);
  expect(cardOf("foundry")).toMatchObject({ displayName: "Foundry", accent: "#E58B4A", encounterIds: ["foundry"] });
  expect(cardOf("switchyard")).toMatchObject({ displayName: "Switchyard", accent: "#6FE0C0", encounterIds: ["switchyard"] });
  expect(ids(BOSS_CARDS.filter((card) => card.unpolished))).toEqual(["dancer-miko", "sage-genji", "drummer-kaguya", "killer-bee-queen"]);
  for (const id of ["miasma", "leucoryx", "celestial"]) expect(cardOf(id).displayName).toBe("Oryx 3");
  expect(() => cardOf("nope")).toThrow(/nope/);
});

test("the feature flag covers exactly the encounters on Custom cards", () => {
  expect(ENCOUNTER_LIST.map((entry) => entry.id).filter(isCustomBoss).sort()).toEqual([
    "foundry",
    "loom",
    "orrery",
    "switchyard",
  ]);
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
  const records = [
    record(queen, 12),
    record(queen, 31.5),
    record("stale-rules", 99),
    record(encounterConfigOf("miasma").rulesVersion, 50),
  ];
  expect(bestSecondsOf(cardOf("killer-bee-queen"), records)).toBe(31.5);
  expect(bestSecondsOf(cardOf("crystal-worm"), records)).toBeNull();
  // Three fights have three bests, so their shared card names none.
  expect(bestSecondsOf(cardOf("miasma"), records)).toBeNull();
});

test("a fight at another speed is not the card's best time", () => {
  const queen = encounterConfigOf("killer-bee-queen").rulesVersion;
  const records = [
    { id: "a", rulesVersion: `${queen}-spd60`, elapsedSeconds: 99, hitsTaken: 0, outcome: "death" as const },
  ];
  expect(bestSecondsOf(cardOf("killer-bee-queen"), records)).toBeNull();
});
