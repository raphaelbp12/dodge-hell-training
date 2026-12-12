import { expect, test } from "vitest";
import { EMPTY_STREAK, nextStreak } from "./streak";

test("the streak grows with elapsed time while no hit lands", () => {
  const streak = nextStreak(nextStreak(EMPTY_STREAK, 2, 0), 5.5, 0);
  expect(streak.currentSeconds).toBe(5.5);
  expect(streak.bestSeconds).toBe(5.5);
});

test("a hit restarts the streak and keeps the best", () => {
  let streak = nextStreak(EMPTY_STREAK, 8, 0);
  streak = nextStreak(streak, 9, 1);
  expect(streak.currentSeconds).toBe(0);
  streak = nextStreak(streak, 12, 1);
  expect(streak.currentSeconds).toBe(3);
  expect(streak.bestSeconds).toBe(9);
});

test("time going backwards, a retry, starts over", () => {
  let streak = nextStreak(EMPTY_STREAK, 20, 0);
  streak = nextStreak(streak, 21, 2);
  streak = nextStreak(streak, 1, 0);
  expect(streak).toEqual({ startSeconds: 0, hitsTaken: 0, currentSeconds: 1, bestSeconds: 1 });
});

test("a hit and a retry each restart the streak on their own", () => {
  const streak = { startSeconds: 10, hitsTaken: 2, bestSeconds: 4, currentSeconds: 3 };
  // Time moved back with no hits taken: a retry.
  expect(nextStreak({ ...streak, hitsTaken: 0 }, 5, 0)).toEqual({ startSeconds: 0, hitsTaken: 0, currentSeconds: 5, bestSeconds: 5 });
  // Hits fell with time moving on: the counter reset.
  expect(nextStreak(streak, 12, 0)).toEqual({ startSeconds: 0, hitsTaken: 0, currentSeconds: 12, bestSeconds: 12 });
});

test("a sample at the very moment the streak began is not a retry", () => {
  const streak = { startSeconds: 10, hitsTaken: 1, bestSeconds: 7, currentSeconds: 0 };
  expect(nextStreak(streak, 10, 1)).toEqual({ startSeconds: 10, hitsTaken: 1, currentSeconds: 0, bestSeconds: 7 });
});
