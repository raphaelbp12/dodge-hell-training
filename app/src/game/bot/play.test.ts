import { describe, expect, test } from "vitest";
import type { Playlist } from "../config/playlists";
import { ReplayPlayer, validateReplayFile } from "../replay/replay";
import { encounterConfigOf } from "../config/encounter";
import { advanceSimulation, createSimulation } from "../simulation/simulation";
import { playEntry, playPlaylist, recordReplay } from "./play";

const playlist: Playlist = {
  id: "one",
  displayName: "One",
  entries: [{ encounterId: "crystal-worm", difficulty: "easy" }],
};

describe("playing Challenge entries", () => {
  test("playEntry clears an easy level", () => {
    expect(playEntry(playlist.entries[0], 1).outcome).toBe("cleared");
  });

  test("playPlaylist completes a playlist whose every entry the bot clears", () => {
    const { run, attempts } = playPlaylist(playlist, 1);
    expect(run.status).toBe("complete");
    expect(attempts).toHaveLength(1);
  });

  test("an entry the bot does not finish in time fails the run", () => {
    const { run, attempts } = playPlaylist(playlist, 1, 1);
    expect(run.status).toBe("failed");
    expect(attempts[0].outcome).toBe("timeout");
  });
});

describe("recordReplay", () => {
  test("ends the recording when the primary enemy enters the given phase", () => {
    const whole = recordReplay("killer-bee-queen", 1, 3);
    const none = recordReplay("killer-bee-queen", 1, 3, 0);
    expect(whole.durationSteps).toBe(3 * 60);
    expect(none.durationSteps).toBe(0);
    expect(none.inputs).toEqual([{ step: 0, input: { north: false, south: false, east: false, west: false } }]);
  });

  test("writes a file the app accepts and that replays to the same hits", () => {
    const file = recordReplay("crystal-worm", 3, 8);
    expect(validateReplayFile(JSON.parse(JSON.stringify(file)))).toEqual(file);
    expect(file.durationSteps).toBe(8 * 60);

    const state = createSimulation(encounterConfigOf("crystal-worm"), 3);
    const player = new ReplayPlayer(file);
    for (let step = 0; step < file.durationSteps; step++) {
      state.accumulatorSeconds = 0;
      advanceSimulation(state, file.fixedStepSeconds, player.inputAt(step));
    }
    expect(state.hitsTaken).toBe(file.hitsTaken);
  });
});
