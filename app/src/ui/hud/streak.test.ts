import { describe, expect, test } from "vitest";
import { EMPTY_STREAK, nextStreak, replayStreak } from "./streak";

describe("replayStreak", () => {
  const at = (step: number, hitSteps: number[]) =>
    replayStreak({
      step,
      fixedStepSeconds: 0.5,
      marks: hitSteps.map((hitStep) => ({ kind: "hit" as const, step: hitStep, damageHp: 1 })),
    });
  test("no hits: the whole time is both values", () => {
    expect(at(10, [])).toEqual({ currentSeconds: 5, bestSeconds: 5 });
  });
  test("a phase mark is not a hit", () => {
    const marks = [{ kind: "phase" as const, step: 4, phaseIndex: 1 }];
    expect(replayStreak({ step: 10, fixedStepSeconds: 0.5, marks })).toEqual({
      currentSeconds: 5,
      bestSeconds: 5,
    });
  });
  test("before the first hit the hit does not count yet", () => {
    expect(at(10, [20])).toEqual({ currentSeconds: 5, bestSeconds: 5 });
  });
  test("at the hit's step it is not yet part of the state; one step later it is", () => {
    expect(at(20, [20])).toEqual({ currentSeconds: 10, bestSeconds: 10 });
    expect(at(21, [20])).toEqual({ currentSeconds: 0, bestSeconds: 10.5 });
  });
  test("an earlier stretch can be the longest", () => {
    expect(at(60, [39, 49])).toEqual({ currentSeconds: 5, bestSeconds: 20 });
  });
  test("several hits in one step count once", () => {
    expect(at(30, [9, 9, 9])).toEqual({ currentSeconds: 10, bestSeconds: 10 });
  });
  test("depends only on the view, not on what was shown between", () => {
    const first = at(60, [39, 49]);
    at(5, [39, 49]);
    at(100, [39, 49]);
    expect(at(60, [39, 49])).toEqual(first);
  });
});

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
