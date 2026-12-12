import type { Playlist } from "./playlists";

export type ChallengeRunStatus = "playing" | "entry-cleared" | "failed" | "complete";

/**
 * Plan V54 DC-V54-16, DC-V54-18, DC-V54-19: a run in memory only. A death ends it; the only way out of
 * `failed` or `complete` is `startRun`. There is no retry-entry transition and no resume.
 */
export type ChallengeRun = Readonly<{
  playlist: Playlist;
  entryIndex: number;
  status: ChallengeRunStatus;
}>;

const run = (playlist: Playlist, entryIndex: number, status: ChallengeRunStatus): ChallengeRun =>
  Object.freeze({ playlist, entryIndex, status });

export function startRun(playlist: Playlist): ChallengeRun {
  return run(playlist, 0, "playing");
}

/** Only a `playing` run takes a result; any other run is returned unchanged. */
export function applyAttemptResult(current: ChallengeRun, outcome: "cleared" | "death"): ChallengeRun {
  if (current.status !== "playing") return current;
  if (outcome === "death") return run(current.playlist, current.entryIndex, "failed");
  const isLast = current.entryIndex === current.playlist.entries.length - 1;
  return run(current.playlist, current.entryIndex, isLast ? "complete" : "entry-cleared");
}

/** From `entry-cleared` only; any other run is returned unchanged. */
export function nextEntry(current: ChallengeRun): ChallengeRun {
  if (current.status !== "entry-cleared") return current;
  return run(current.playlist, current.entryIndex + 1, "playing");
}

/** How many entries this run has cleared (DC-V54-20). */
export function entriesCleared(current: ChallengeRun): number {
  return current.status === "entry-cleared" || current.status === "complete"
    ? current.entryIndex + 1
    : current.entryIndex;
}
