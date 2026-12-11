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
