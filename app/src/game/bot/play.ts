import { resolveChallengeEntry } from "../config/challenge-entry";
import { applyAttemptResult, nextEntry, startRun, type ChallengeRun } from "../config/challenge-run";
import { encounterConfigOf } from "../config/encounter";
import type { Playlist, PlaylistEntry } from "../config/playlists";
import { ReplayRecorder, type ReplayFile } from "../replay/replay";
import { createSimulation } from "../simulation/simulation";
import { runBot, type BotRun } from "./bot";
import { botOptionsFor } from "./profiles";

/**
 * A level the bot has not finished by then counts as not beaten. The slowest
 * level, the hard Queen drill, needs about 60 s of sword contact.
 */
export const ENTRY_LIMIT_SECONDS = 400;

/** The bot plays one Challenge entry (an encounter at a difficulty) from `seed`. */
export function playEntry(
  entry: PlaylistEntry,
  seed: number,
  limitSeconds: number = ENTRY_LIMIT_SECONDS,
): BotRun {
  const { config, drill } = resolveChallengeEntry(entry);
  return runBot(
    createSimulation(config, seed, { drill }),
    limitSeconds,
    botOptionsFor(entry.encounterId, drill?.phaseIndices[0]),
  );
}

/**
 * The bot plays a whole Challenge playlist under the game's own run rules: a
 * death (or an entry it cannot finish) ends the run. Entry `n` uses seed
 * `firstSeed + n`.
 */
export function playPlaylist(
  playlist: Playlist,
  firstSeed: number,
  limitSeconds: number = ENTRY_LIMIT_SECONDS,
): Readonly<{ run: ChallengeRun; attempts: readonly BotRun[] }> {
  let run = startRun(playlist);
  const attempts: BotRun[] = [];
  while (run.status === "playing") {
    const attempt = playEntry(playlist.entries[run.entryIndex], firstSeed + run.entryIndex, limitSeconds);
    attempts.push(attempt);
    run = applyAttemptResult(run, attempt.outcome === "cleared" ? "cleared" : "death");
    run = nextEntry(run);
  }
  return { run, attempts };
}

/**
 * The bot plays a shipped encounter as the Home screen starts it (no
 * difficulty, no drill) for at most `seconds`, and returns a replay file the
 * app's "Load replay" accepts. Only this form can be watched: the app replays
 * a file from the shipped encounter and its seed alone. With
 * `stopAtPhaseIndex` the recording also ends when the primary enemy enters
 * that phase. The app keeps playing past a file's last input, so the file
 * ends with an idle input: after the recording the player stands still.
 */
export function recordReplay(
  encounterId: string,
  seed: number,
  seconds: number,
  stopAtPhaseIndex = Infinity,
): ReplayFile {
  const state = createSimulation(encounterConfigOf(encounterId), seed);
  const run = runBot(state, seconds, botOptionsFor(encounterId), (now) =>
    now.enemies.some(
      (enemy) => enemy.archetypeId === now.config.primaryArchetypeId && enemy.phaseIndex >= stopAtPhaseIndex,
    ),
  );
  const recorder = new ReplayRecorder();
  run.inputs.forEach((input, step) => recorder.observe(step, input));
  recorder.observe(run.inputs.length, { north: false, south: false, east: false, west: false });
  return {
    formatVersion: 1,
    rulesVersion: state.rulesVersion,
    encounterId,
    seed,
    fixedStepSeconds: state.config.simulation.fixedStepSeconds,
    durationSteps: state.ticksElapsed,
    hitsTaken: state.hitsTaken,
    inputs: recorder.inputs.slice(),
  };
}
