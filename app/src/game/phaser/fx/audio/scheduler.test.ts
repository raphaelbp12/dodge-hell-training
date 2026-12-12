import { expect, test } from "vitest";
import { RateLimiter } from "./cues";
import { AUDIO_POLICY } from "./policy";
import { StepScheduler } from "./scheduler";

test("the scheduler fills only the lookahead window and never repeats a step", () => {
  const scheduler = new StepScheduler(0.125);
  const seen: number[] = [];
  let lastTime = -1;
  for (let frame = 0; frame < 200; frame++) {
    const now = 5 + frame * 0.016;
    for (const { step, time } of scheduler.due(now)) {
      expect(time).toBeGreaterThanOrEqual(now);
      expect(time).toBeLessThan(now + AUDIO_POLICY.lookaheadSeconds);
      expect(time).toBeGreaterThan(lastTime);
      lastTime = time;
      seen.push(step);
    }
  }
  expect(seen).toEqual(seen.map((_, index) => index));
  expect(seen.length).toBeGreaterThan(20);
});

test("a long gap (pause) does not burst; the step counter carries on", () => {
  const scheduler = new StepScheduler(0.125);
  scheduler.due(0);
  const before = scheduler.due(0.2).at(-1)?.step ?? 0;
  const after = scheduler.due(60);
  expect(after.length).toBeLessThanOrEqual(3);
  expect(after[0]!.step).toBe(before + 1);
  expect(after[0]!.time).toBeCloseTo(60 + AUDIO_POLICY.startDelaySeconds);
});

test("restart begins again at step 0", () => {
  const scheduler = new StepScheduler(0.125);
  scheduler.due(1);
  scheduler.restart();
  expect(scheduler.due(9)[0]!.step).toBe(0);
});

test("the rate limiter drops events inside the gap and recovers after reset", () => {
  const limiter = new RateLimiter(0.25);
  expect([0, 0.1, 0.2, 0.25, 0.3, 0.6].map((time) => limiter.allow(time))).toEqual([true, false, false, true, false, true]);
  limiter.reset();
  expect(limiter.allow(0.61)).toBe(true);
});
