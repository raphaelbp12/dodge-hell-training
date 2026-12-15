import type { DrillSelection } from "../models";
import { DIFFICULTIES, difficultySpecOf, type Difficulty } from "./difficulties";
import { applyDifficulty } from "./difficulty-transform";
import { drillRulesVersion, normalizeDrillSelection } from "./drill";
import { encounterConfigOf, primaryArchetype, type EncounterConfig } from "./encounter";
import type { Playlist, PlaylistEntry } from "./playlists";

/** What a session needs to run one playlist entry. */
export type ChallengeEntryConfig = Readonly<{
  config: EncounterConfig;
  /** A one-shot drill for an entry with `drillPhaseIndices`, otherwise `null`. */
  drill: DrillSelection | null;
}>;

/**
 * Plan V54 DC-V54-23: the baseline version, then `-challenge-<difficulty>-d<difficultiesVersion>`.
 * The drill suffix is added later by `drillRulesVersion`, where the session derives a drilled identity.
 */
export function challengeRulesVersion(
  baselineRulesVersion: string,
  difficulty: Difficulty,
  difficultiesVersion: number,
): string {
  return `${baselineRulesVersion}-challenge-${difficulty}-d${difficultiesVersion}`;
}

/**
 * Plan V54 DC-V54-14, DC-V54-15, DC-V54-23: resolves a playlist entry to its configuration (the
 * difficulty applied, `surviveSeconds` on a survive encounter, a challenge identity) and its drill.
 * Pure: the baseline configuration is never changed.
 */
export function resolveChallengeEntry(entry: PlaylistEntry): ChallengeEntryConfig {
  const baseline = encounterConfigOf(entry.encounterId);
  const scaled = applyDifficulty(baseline, entry.encounterId, entry.difficulty);
  const { surviveSeconds } = difficultySpecOf(entry.encounterId, entry.difficulty);
  const config: EncounterConfig = {
    ...scaled,
    ...(surviveSeconds === undefined ? {} : { surviveSeconds }),
    rulesVersion: challengeRulesVersion(baseline.rulesVersion, entry.difficulty, DIFFICULTIES.difficultiesVersion),
  };
  const drill = entry.drillPhaseIndices
    ? normalizeDrillSelection(
        { phaseIndices: entry.drillPhaseIndices, loop: false },
        primaryArchetype(config).phases.length,
      )
    : null;
  return { config, drill };
}

/**
 * Every entry's encounter and attempt identity, in order. Two runs of a playlist compare as better
 * or worse only on the same value: any change to a fight makes the stored best run unplayable.
 */
export function playlistRulesVersion(playlist: Playlist): string {
  return playlist.entries
    .map((entry) => {
      const { config, drill } = resolveChallengeEntry(entry);
      return `${entry.encounterId}:${drillRulesVersion(config.rulesVersion, drill)}`;
    })
    .join("|");
}
