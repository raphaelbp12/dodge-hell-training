import { challengeRulesVersion } from "../../game/config/challenge-entry";
import { DIFFICULTIES, DIFFICULTY_IDS } from "../../game/config/difficulties";
import { ENCOUNTER_LIST, encounterConfigOf } from "../../game/config/encounter";
import { surviveSecondsOf, type AttemptRecord } from "../../storage/attempts";

export type MedalTier = "bronze" | "silver" | "gold";

export type Medal = Readonly<{
  id: string;
  name: string;
  description: string;
  tier: MedalTier;
  /** SVG path data in a 24 x 24 box, drawn inside the hexagonal token. */
  glyph: string;
}>;

type Facts = Readonly<{
  /** Every finished attempt, drills and stale rules included. */
  attempts: number;
  /** Full fights under each encounter's current rules only. */
  fights: readonly AttemptRecord[];
  encountersTried: number;
  /** Encounters cleared in a full fight or a full Challenge entry (see CLEAR_ENCOUNTER). */
  encountersCleared: number;
}>;

type MedalRule = Medal & Readonly<{ earned: (facts: Facts) => boolean }>;

const STING = "M12 3 L15 13 L12 21 L9 13 Z";
const HOURGLASS = "M7 4 H17 L12 12 L17 20 H7 L12 12 Z";
const SHIELD = "M12 3 L19 6 V12 C19 16 16 19 12 21 C8 19 5 16 5 12 V6 Z";
const CROWN = "M4 18 L5 8 L9 12 L12 6 L15 12 L19 8 L20 18 Z";
const SKULL = "M12 4 C7 4 5 8 5 11 C5 13 6 14 8 15 V19 H16 V15 C18 14 19 13 19 11 C19 8 17 4 12 4 Z";
const EYE = "M3 12 C6 7 18 7 21 12 C18 17 6 17 3 12 Z";
const STAR = "M12 3 L14.5 9.5 L21 10 L16 14.5 L17.5 21 L12 17.5 L6.5 21 L8 14.5 L3 10 L9.5 9.5 Z";

const survived = (seconds: number) => (facts: Facts) =>
  facts.fights.some((record) => surviveSecondsOf(record) >= seconds);
const clearedWithin = (hits: number) => (facts: Facts) =>
  facts.fights.some(
    (record) => record.outcome === "cleared" && record.hitsTaken <= hits,
  );

const RULES: readonly MedalRule[] = [
  { id: "first-attempt", name: "First Sting", description: "Finish an attempt.", tier: "bronze", glyph: STING, earned: (f) => f.attempts >= 1 },
  { id: "attempts-25", name: "Hive Worn", description: "Finish 25 attempts.", tier: "silver", glyph: STING, earned: (f) => f.attempts >= 25 },
  { id: "attempts-100", name: "Hundredfold", description: "Finish 100 attempts.", tier: "gold", glyph: STING, earned: (f) => f.attempts >= 100 },
  { id: "survive-30", name: "Still Standing", description: "Survive 30 seconds in a full fight.", tier: "bronze", glyph: HOURGLASS, earned: survived(30) },
  { id: "survive-60", name: "Hard to Kill", description: "Survive 60 seconds in a full fight.", tier: "silver", glyph: HOURGLASS, earned: survived(60) },
  { id: "survive-120", name: "Undying", description: "Survive 120 seconds in a full fight.", tier: "gold", glyph: HOURGLASS, earned: survived(120) },
  {
    id: "survive-60-clean", name: "Unbroken", description: "Survive 60 seconds in a full fight taking at most 3 hits.", tier: "silver", glyph: SHIELD,
    earned: (f) => f.fights.some((r) => surviveSecondsOf(r) >= 60 && r.hitsTaken <= 3),
  },
  { id: "clear", name: "Slayer", description: "Clear a full fight.", tier: "bronze", glyph: SKULL, earned: clearedWithin(Infinity) },
  { id: "clear-5-hits", name: "Scarred Victor", description: "Clear a full fight taking at most 5 hits.", tier: "silver", glyph: SKULL, earned: clearedWithin(5) },
  { id: "clear-no-hit", name: "Flawless", description: "Clear a full fight without taking a hit.", tier: "gold", glyph: STAR, earned: clearedWithin(0) },
  { id: "try-every-boss", name: "Pilgrim", description: "Face every boss in a full fight.", tier: "silver", glyph: EYE, earned: (f) => f.encountersTried === ENCOUNTER_LIST.length },
  { id: "clear-every-boss", name: "Fourteen Crowns", description: "Clear every boss, in a full fight or in Challenge.", tier: "gold", glyph: CROWN, earned: (f) => f.encountersCleared === ENCOUNTER_LIST.length },
];

export const MEDALS: readonly Medal[] = RULES.map(
  ({ id, name, description, tier, glyph }) => ({ id, name, description, tier, glyph }),
);

export const MEDAL_IDS: readonly string[] = MEDALS.map((medal) => medal.id);

/**
 * The encounter a clear counts for in Fourteen Crowns (once Nine Crowns, DC-V60-14, then Ten to Thirteen Crowns;
 * the id is unchanged, DC-V61-16): a full fight at its current rules, or a full Challenge entry at any
 * difficulty under the current difficulties. Four encounters have no boss to drain and can be cleared
 * only in Challenge, where they get a survive timer; Orrery, Kitsune Umi, Switchyard, Dancer Miko, Sage Genji and Drummer Kaguya have none
 * either but carry their own survive goals, so a full fight clears them (DC-V59-25). Foundry has a boss to
 * drain, so a full fight clears it.
 */
const CLEAR_ENCOUNTER: ReadonlyMap<string, string> = new Map(
  ENCOUNTER_LIST.flatMap(({ id }) => {
    const { rulesVersion } = encounterConfigOf(id);
    return [
      rulesVersion,
      ...DIFFICULTY_IDS.map((difficulty) =>
        challengeRulesVersion(rulesVersion, difficulty, DIFFICULTIES.difficultiesVersion),
      ),
    ].map((version) => [version, id] as const);
  }),
);

/** Ids of the medals the given records satisfy, in medal order. */
export function earnedMedals(records: readonly AttemptRecord[]): string[] {
  // Like the personal best, only records under an encounter's current rules
  // speak for skill; a stale version may have been easier or harder.
  const current = new Set(
    ENCOUNTER_LIST.map(({ id }) => encounterConfigOf(id).rulesVersion),
  );
  const fights = records.filter((record) => current.has(record.rulesVersion));
  const facts: Facts = {
    attempts: records.length,
    fights,
    encountersTried: new Set(fights.map((r) => r.rulesVersion)).size,
    encountersCleared: new Set(
      records
        .filter((r) => r.outcome === "cleared")
        .map((r) => CLEAR_ENCOUNTER.get(r.rulesVersion))
        .filter((id) => id !== undefined),
    ).size,
  };
  return RULES.filter((rule) => rule.earned(facts)).map((rule) => rule.id);
}
