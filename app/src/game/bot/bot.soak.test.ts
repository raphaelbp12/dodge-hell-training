import { describe, expect, test } from "vitest";
import { PLAYLISTS } from "../config/playlists";
import { playPlaylist } from "./play";

/**
 * The bot plays each Challenge playlist under the game's own run rules, where
 * one death ends the run. It is the slow acceptance of the bot (minutes of
 * wall time), and it doubles as an end-to-end check that every shipped level
 * can be finished: a data change that makes a level impossible fails here.
 * The hard playlist is in `bot-hard.soak.test.ts`: it takes as long as the
 * others together, and Vitest runs files, not tests, in parallel.
 */

const FIRST_SEED = 1;
/** The normal playlist takes about two minutes on a desktop; a shared CI runner can be several times slower. */
const TIMEOUT_MS = 1_200_000;

describe.each(PLAYLISTS.filter(({ id }) => id !== "hard"))("the bot on the $id playlist", (playlist) => {
  test("clears every entry in one run, the glaive circle without a hit", { timeout: TIMEOUT_MS }, () => {
    const { run, attempts } = playPlaylist(playlist, FIRST_SEED);
    const report = attempts.map(
      (attempt, index) =>
        `${playlist.entries[index].encounterId} ${attempt.outcome} t=${attempt.elapsedSeconds.toFixed(1)}s hits=${attempt.hitsTaken} hp=${attempt.healthHp.toFixed(0)}`,
    );
    console.log(`bot ${playlist.id}: ${report.join(", ")}`);
    expect(attempts.map((attempt) => attempt.outcome)).toEqual(playlist.entries.map(() => "cleared"));
    expect(run.status).toBe("complete");
    // Her second fight is the glaive circle, whose slow glaives box the bot in when its search is too short.
    expect(attempts[1].hitsTaken).toBe(0);
  });
});
