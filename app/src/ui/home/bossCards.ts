import {
  DEFAULT_ENCOUNTER_ID,
  ENCOUNTER_LIST,
  encounterConfigOf,
} from "../../game/config/encounter";
import { retainedBestSeconds, type AttemptRecord } from "../../storage/attempts";
import type { ArtId } from "../art/PixelArt";

export type BossGroup = "RotMG" | "Custom";
export const BOSS_GROUPS: readonly BossGroup[] = ["RotMG", "Custom"];

/** One boss on the Training page. A boss with several encounters offers each as a phase. */
export type BossCard = Readonly<{
  id: string;
  displayName: string;
  group: BossGroup;
  /** Where the boss lives, under its name, and that dungeon's portal; null for a Dodge Hell original. */
  place: string;
  portal: ArtId | null;
  accent: string;
  encounterIds: readonly string[];
  /** The fight works but its tuning is not finished. */
  unpolished?: boolean;
}>;

const ORIGINAL = { group: "Custom", place: "Dodge Hell original", portal: null } as const;

/** Moonlight Village leads; the default encounter's card is first, since it is the one selected on load. */
export const BOSS_CARDS: readonly BossCard[] = [
  {
    id: "kitsune-umi",
    displayName: "Kitsune Umi",
    group: "RotMG",
    place: "Moonlight Village",
    portal: "moonlight-village",
    accent: "#F08A5D",
    encounterIds: ["kitsune-umi"],
  },
  {
    id: "dancer-miko",
    displayName: "Dancer Miko",
    group: "RotMG",
    place: "Moonlight Village",
    portal: "moonlight-village",
    accent: "#F27FBE",
    encounterIds: ["dancer-miko"],
    unpolished: true,
  },
  {
    id: "sage-genji",
    displayName: "Sage Genji",
    group: "RotMG",
    place: "Moonlight Village",
    portal: "moonlight-village",
    accent: "#4FA3D9",
    encounterIds: ["sage-genji"],
    unpolished: true,
  },
  {
    id: "drummer-kaguya",
    displayName: "Drummer Kaguya",
    group: "RotMG",
    place: "Moonlight Village",
    portal: "moonlight-village",
    accent: "#5AA9E6",
    encounterIds: ["drummer-kaguya"],
    unpolished: true,
  },
  {
    id: "killer-bee-queen",
    displayName: "Killer Bee Queen",
    group: "RotMG",
    place: "The Nest",
    portal: "the-nest",
    accent: "#F2A91E",
    encounterIds: ["killer-bee-queen"],
    unpolished: true,
  },
  {
    id: "oryx-3",
    displayName: "Oryx 3",
    group: "RotMG",
    place: "Oryx's Sanctuary",
    portal: "oryxs-sanctuary",
    accent: "#8FB2FF",
    encounterIds: ["miasma", "leucoryx", "celestial"],
  },
  {
    id: "patience",
    displayName: "Shatters: Patience",
    group: "RotMG",
    place: "The Shatters",
    portal: "the-shatters",
    accent: "#E3C98F",
    encounterIds: ["patience"],
  },
  {
    id: "crystal-worm",
    displayName: "Crystal Worm",
    group: "RotMG",
    place: "Crystal Cavern",
    portal: "crystal-cavern",
    accent: "#69E8EA",
    encounterIds: ["crystal-worm"],
  },
  { ...ORIGINAL, id: "loom", displayName: "Loom", accent: "#C3A6F0", encounterIds: ["loom"] },
  { ...ORIGINAL, id: "orrery", displayName: "Orrery", accent: "#E8C97A", encounterIds: ["orrery"] },
  { ...ORIGINAL, id: "foundry", displayName: "Foundry", accent: "#E58B4A", encounterIds: ["foundry"] },
  { ...ORIGINAL, id: "switchyard", displayName: "Switchyard", accent: "#6FE0C0", encounterIds: ["switchyard"] },
];

export function cardOf(encounterId: string): BossCard {
  const card = BOSS_CARDS.find((candidate) => candidate.encounterIds.includes(encounterId));
  if (!card) throw new RangeError(`No boss card for encounter: ${encounterId}`);
  return card;
}

/** Whether the "Custom bosses" feature flag hides this encounter from Training. */
export const isCustomBoss = (encounterId: string): boolean => cardOf(encounterId).group === "Custom";

const SHORT_NAMES:Readonly<Record<string, string>> = {
  "killer-bee-queen": "Queen",
  "kitsune-umi": "Umi",
  miasma: "Miasma",
  leucoryx: "Leucoryx",
  celestial: "Celestial",
  patience: "Patience",
};

/** A fight's short name, for where its boss or dungeon is already shown beside it. */
export const fightName = (encounterId: string): string =>
  SHORT_NAMES[encounterId] ?? cardOf(encounterId).displayName;

/** Best full-fight survival under the current rules; null without one, and for a boss with several encounters. */
export const bestSecondsOf = (card: BossCard, records: readonly AttemptRecord[]): number | null =>
  card.encounterIds.length > 1
    ? null
    : retainedBestSeconds(records, encounterConfigOf(card.encounterIds[0]).rulesVersion);

/** The default encounter leads the list, since it is the one selected on load; the rest keep their order. */
const isDefault = (entry: { id: string }) => Number(entry.id === DEFAULT_ENCOUNTER_ID);

/** The encounters as Replays lists them: the default first. */
export const encountersDefaultFirst = (): typeof ENCOUNTER_LIST =>
  [...ENCOUNTER_LIST].sort((a, b) => isDefault(b) - isDefault(a));
