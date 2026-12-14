import { describe, expect, test } from "vitest";
import { DIFFICULTY_IDS } from "../config/difficulties";
import { PLAYLISTS } from "../config/playlists";
import { playEntry, playPlaylist } from "./play";

/**
 * The bot plays each Challenge playlist under the game's own run rules, where
 * one death ends the run. It is the slow acceptance of the bot (minutes of
 * wall time), and it doubles as an end-to-end check that every shipped level
 * can be finished: a data change that makes a level impossible fails here.
 */

const FIRST_SEED = 1;
/** The hard playlist takes about one minute on a desktop; a shared CI runner is several times slower. */
const TIMEOUT_MS = 1_200_000;

describe.each(PLAYLISTS)("the bot on the $id playlist", (playlist) => {
  test("clears every entry in one run", { timeout: TIMEOUT_MS }, () => {
    const { run, attempts } = playPlaylist(playlist, FIRST_SEED);
    const report = attempts.map(
      (attempt, index) =>
        `${playlist.entries[index].encounterId} ${attempt.outcome} t=${attempt.elapsedSeconds.toFixed(1)}s hp=${attempt.healthHp.toFixed(0)}`,
    );
    console.log(`bot ${playlist.id}: ${report.join(", ")}`);
    expect(attempts.map((attempt) => attempt.outcome)).toEqual(playlist.entries.map(() => "cleared"));
    expect(run.status).toBe("complete");
  });
});

/** The Queen's fourth phase (the glaive circle), which no playlist drills. */
const GLAIVE_CIRCLE_PHASE_INDEX = 3;

describe.each(DIFFICULTY_IDS)("the bot on the Queen's glaive circle drill, %s", (difficulty) => {
  test("clears it without a hit", { timeout: TIMEOUT_MS }, () => {
    const run = playEntry(
      { encounterId: "killer-bee-queen", difficulty, drillPhaseIndices: [GLAIVE_CIRCLE_PHASE_INDEX] },
      FIRST_SEED,
    );
    expect(run).toMatchObject({ outcome: "cleared", hitsTaken: 0 });
  });
});
