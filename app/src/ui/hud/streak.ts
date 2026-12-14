import type { PlaybackView } from "../../game/replay/playback";

/** The no-hit streak of one attempt, derived only from the HUD view. */
export type Streak = {
  startSeconds: number;
  hitsTaken: number;
  bestSeconds: number;
  currentSeconds: number;
};

export const EMPTY_STREAK: Streak = {
  startSeconds: 0,
  hitsTaken: 0,
  bestSeconds: 0,
  currentSeconds: 0,
};

/**
 * The streak shown at a replay's step, a pure function of the view: a hit at
 * `step` is part of the state from `step + 1`, and the best includes the current stretch.
 */
export function replayStreak(
  playback: Pick<PlaybackView, "step" | "marks" | "fixedStepSeconds">,
): Pick<Streak, "bestSeconds" | "currentSeconds"> {
  let start = 0;
  let longest = 0;
  for (const mark of playback.marks) {
    if (mark.kind !== "hit" || mark.step + 1 > playback.step) continue;
    longest = Math.max(longest, mark.step + 1 - start);
    start = mark.step + 1;
  }
  const current = playback.step - start;
  return {
    currentSeconds: current * playback.fixedStepSeconds,
    bestSeconds: Math.max(longest, current) * playback.fixedStepSeconds,
  };
}

/**
 * Advances the streak to a new view sample. A rise in hits restarts it at
 * that moment; elapsed time going backwards means a retry, so it starts over.
 */
export function nextStreak(
  previous: Streak,
  elapsedSeconds: number,
  hitsTaken: number,
): Streak {
  const base =
    elapsedSeconds < previous.startSeconds || hitsTaken < previous.hitsTaken
      ? EMPTY_STREAK
      : previous;
  const startSeconds = hitsTaken > base.hitsTaken ? elapsedSeconds : base.startSeconds;
  const currentSeconds = elapsedSeconds - startSeconds;
  return {
    startSeconds,
    hitsTaken,
    currentSeconds,
    // The hit landed at most at this sample, so the broken streak counts up to it.
    bestSeconds: Math.max(base.bestSeconds, elapsedSeconds - base.startSeconds),
  };
}
