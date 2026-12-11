import { ENCOUNTER_LIST, encounterConfigOf } from "../../game/config/encounter";
import { retainedBestSeconds, type AttemptRecord } from "../../storage/attempts";
import { ladderPhasesOf } from "../phaseLadderModel";

export type BossCard = Readonly<{
  id: string;
  displayName: string;
  phaseCount: number;
  /** Best full-fight survival under the encounter's current rules, or null. */
  bestSeconds: number | null;
  accent: string;
}>;

/** Each boss card's own accent; Home sets it as `--accent` while selected. */
export const BOSS_ACCENTS: Readonly<Record<string, string>> = {
  "killer-bee-queen": "#F2A91E",
  "crystal-worm": "#69E8EA",
  loom: "#C3A6F0",
  miasma: "#A6D45C",
  patience: "#E3C98F",
  celestial: "#8FB2FF",
};
const FALLBACK_ACCENT = "#F2A91E";

export function bossCardsOf(records: readonly AttemptRecord[]): BossCard[] {
  return ENCOUNTER_LIST.map(({ id, displayName }) => {
    const config = encounterConfigOf(id);
    return {
      id,
      displayName,
      phaseCount: ladderPhasesOf(config).length,
      bestSeconds: retainedBestSeconds(records, config.rulesVersion),
      accent: BOSS_ACCENTS[id] ?? FALLBACK_ACCENT,
    };
  });
}
