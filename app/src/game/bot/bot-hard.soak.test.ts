import { expect, test } from "vitest";
import { playlistOf } from "../config/playlists";
import { playPlaylist } from "./play";

/** The hard half of `bot.soak.test.ts`, in its own file so the two run in parallel. */

const FIRST_SEED = 1;
/** About five minutes on a desktop; a shared CI runner can be several times slower. */
const TIMEOUT_MS = 1_200_000;

test("the bot clears every entry of the hard playlist in one run", { timeout: TIMEOUT_MS }, () => {
  const playlist = playlistOf("hard");
  const { run, attempts } = playPlaylist(playlist, FIRST_SEED);
  const report = attempts.map(
    (attempt, index) =>
      `${playlist.entries[index].encounterId} ${attempt.outcome} t=${attempt.elapsedSeconds.toFixed(1)}s hits=${attempt.hitsTaken} hp=${attempt.healthHp.toFixed(0)}`,
  );
  console.log(`bot hard: ${report.join(", ")}`);
  expect(attempts.map((attempt) => attempt.outcome)).toEqual(playlist.entries.map(() => "cleared"));
  expect(run.status).toBe("complete");
  // The glaive circle, whose slow glaives box the bot in when its search is too short.
  expect(attempts[1].hitsTaken).toBe(0);
});
