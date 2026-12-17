import { difficultySpecOf, type DifficultySpec } from "../../game/config/difficulties";
import { ENCOUNTER_LIST, encounterConfigOf, primaryArchetype } from "../../game/config/encounter";
import type { Playlist, PlaylistEntry } from "../../game/config/playlists";
import { bossHealthPercent } from "../format";
import { ladderPhasesOf } from "../phaseLadderModel";

/** What the player must do to clear one challenge entry, in words the screens share. */
export type ChallengeGoal = Readonly<{
  /** "Survive 30 s", "Cut the boss to 60% health" or "Defeat the boss". */
  title: string;
  /** How the goal is met, in one short line. */
  hint: string;
  /** The phases a fight that starts mid-boss runs through, by name; null otherwise. */
  detail: string | null;
  /** The survive time; null when the entry ends on the boss's health. */
  surviveSeconds: number | null;
  /** The boss's health at the start and at the goal, as fractions; null on a survive entry. */
  health: Readonly<{ from: number; to: number }> | null;
}>;

export const encounterName = (encounterId: string) =>
  ENCOUNTER_LIST.find((entry) => entry.id === encounterId)?.displayName ?? encounterId;

const SWORD_HINT = "Aim the sword with the mouse. Stay in reach.";

/** A survive encounter is cleared by the clock; any other by cutting the boss's health to where its last drilled phase ends. */
export function challengeGoalOf(entry: PlaylistEntry): ChallengeGoal {
  const { surviveSeconds } = difficultySpecOf(entry.encounterId, entry.difficulty);
  const config = encounterConfigOf(entry.encounterId);
  const drilled = entry.drillPhaseIndices;
  const labels = ladderPhasesOf(config);
  const detail = drilled?.map((index) => labels[index].label).join(", ") ?? null;
  if (surviveSeconds !== undefined)
    return {
      title: `Survive ${surviveSeconds} s`,
      hint: "Stay alive until the timer reaches zero.",
      detail,
      surviveSeconds,
      health: null,
    };
  if (!drilled)
    return { title: "Defeat the boss", hint: SWORD_HINT, detail, surviveSeconds: null, health: { from: 1, to: 0 } };
  const { phases } = primaryArchetype(config);
  const to = phases[drilled[drilled.length - 1] + 1]?.enterAtHpFraction ?? 0;
  return {
    title: to === 0 ? "Defeat the boss" : `Cut the boss to ${bossHealthPercent(to)}% health`,
    hint: SWORD_HINT,
    detail,
    surviveSeconds: null,
    health: { from: phases[drilled[0]].enterAtHpFraction, to },
  };
}

/** How far a defeat goal is met, from 0 at the fight's starting health to 1 at the goal. */
export function healthGoalProgress(health: NonNullable<ChallengeGoal["health"]>, bossHealthFraction: number): number {
  return Math.max(0, Math.min(1, (health.from - bossHealthFraction) / (health.from - health.to)));
}

/** A defeat goal against the boss's health right now, as a label and a live value; null without both. */
export type GoalCaption = Readonly<{ label: string; value: string }>;

export function healthGoalCaption(goal: ChallengeGoal, bossHealthFraction: number | null): GoalCaption | null {
  if (!goal.health || bossHealthFraction === null) return null;
  return {
    label: goal.health.to === 0 ? "Defeat the boss" : `Cut to ${bossHealthPercent(goal.health.to)}%`,
    value: `${bossHealthPercent(bossHealthFraction)}%`,
  };
}

const change = (multiplier: number, subject: string, standard: string, more: string, less: string) =>
  multiplier === 1
    ? standard
    : `${subject} ${Math.round(Math.abs(multiplier - 1) * 100)}% ${multiplier > 1 ? more : less}`;

/** One difficulty's three multipliers as player-facing lines, always three so the levels compare row by row. */
export function difficultyLines(spec: DifficultySpec): string[] {
  return [
    change(spec.fireRateMultiplier, "Enemies fire", "Standard fire rate", "more often", "less often"),
    change(spec.damageMultiplier, "Hits deal", "Standard hit damage", "more damage", "less damage"),
    change(spec.healthMultiplier, "Enemies have", "Standard enemy health", "more health", "less health"),
  ];
}

const allEqual = <T,>(values: readonly T[]) => values.every((value) => value === values[0]);

/**
 * What a playlist's difficulty changes, when every entry changes the fight the same way; otherwise
 * null. The survive time joins the list only when every survive fight shares it.
 */
export function playlistDifficultyLines(playlist: Playlist): string[] | null {
  const specs = playlist.entries.map((entry) => difficultySpecOf(entry.encounterId, entry.difficulty));
  const lines = specs.map((spec) => difficultyLines(spec).join("|"));
  if (!allEqual(lines)) return null;
  const times = specs.flatMap((spec) => (spec.surviveSeconds === undefined ? [] : [spec.surviveSeconds]));
  return [
    ...lines[0].split("|"),
    ...(times.length && allEqual(times) ? [`Survive fights last ${times[0]} s`] : []),
  ];
}
