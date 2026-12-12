import { describe, expect, test } from "vitest";
import { applyAttemptResult, entriesCleared, nextEntry, startRun, type ChallengeRun } from "./challenge-run";
import type { Playlist } from "./playlists";

const playlist: Playlist = {
  id: "three",
  displayName: "Three",
  entries: [
    { encounterId: "loom", difficulty: "easy" },
    { encounterId: "miasma", difficulty: "easy" },
    { encounterId: "patience", difficulty: "easy" },
  ],
};

const atEntry = (index: number): ChallengeRun => {
  let run = startRun(playlist);
  for (let i = 0; i < index; i++) run = nextEntry(applyAttemptResult(run, "cleared"));
  return run;
};

describe("challenge run", () => {
  test("startRun begins at entry 0, playing, with zero cleared", () => {
    const run = startRun(playlist);
    expect(run).toMatchObject({ playlist, entryIndex: 0, status: "playing" });
    expect(entriesCleared(run)).toBe(0);
  });

  test("clearing a middle entry sets entry-cleared", () => {
    const run = applyAttemptResult(startRun(playlist), "cleared");
    expect(run).toMatchObject({ entryIndex: 0, status: "entry-cleared" });
    expect(entriesCleared(run)).toBe(1);
  });

  test("clearing the last entry completes the run", () => {
    const run = applyAttemptResult(atEntry(2), "cleared");
    expect(run).toMatchObject({ entryIndex: 2, status: "complete" });
    expect(entriesCleared(run)).toBe(3);
  });

  test("a death fails the run, also on the last entry, and is never complete", () => {
    expect(applyAttemptResult(startRun(playlist), "death").status).toBe("failed");
    const last = applyAttemptResult(atEntry(2), "death");
    expect(last.status).toBe("failed");
    expect(entriesCleared(last)).toBe(2);
  });

  test("nextEntry moves on from entry-cleared only", () => {
    const next = nextEntry(applyAttemptResult(startRun(playlist), "cleared"));
    expect(next).toMatchObject({ entryIndex: 1, status: "playing" });
    expect(entriesCleared(next)).toBe(1);
  });

  test.each([
    ["playing", startRun(playlist)],
    ["failed", applyAttemptResult(atEntry(1), "death")],
    ["complete", applyAttemptResult(atEntry(2), "cleared")],
  ])("nextEntry returns a %s run unchanged", (_status, run) => {
    expect(nextEntry(run)).toBe(run);
  });

  test("a result outside the playing status changes nothing: no retry, no resume", () => {
    for (const run of [
      applyAttemptResult(startRun(playlist), "cleared"),
      applyAttemptResult(startRun(playlist), "death"),
      applyAttemptResult(atEntry(2), "cleared"),
    ])
      for (const outcome of ["cleared", "death"] as const) expect(applyAttemptResult(run, outcome)).toBe(run);
  });

  test("entriesCleared at each status of a three-entry playlist", () => {
    expect(entriesCleared(atEntry(1))).toBe(1);
    expect(entriesCleared(applyAttemptResult(atEntry(1), "cleared"))).toBe(2);
    expect(entriesCleared(applyAttemptResult(atEntry(1), "death"))).toBe(1);
    expect(entriesCleared(applyAttemptResult(atEntry(0), "death"))).toBe(0);
  });

  test("values are immutable: each call returns a new run", () => {
    const run = startRun(playlist);
    const cleared = applyAttemptResult(run, "cleared");
    expect(cleared).not.toBe(run);
    expect(run.status).toBe("playing");
    expect(Object.isFrozen(run)).toBe(true);
    expect(startRun(playlist)).not.toBe(run);
  });
});
