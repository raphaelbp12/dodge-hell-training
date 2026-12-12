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

test("the first step starts one start delay after now, even at time zero", () => {
  expect(new StepScheduler(0.125).due(0)[0]!.time).toBe(AUDIO_POLICY.startDelaySeconds);
});

test("restart re-anchors the next step just after now", () => {
  const scheduler = new StepScheduler(0.125);
  scheduler.due(1);
  scheduler.restart();
  expect(scheduler.due(1)[0]!.time).toBe(1 + AUDIO_POLICY.startDelaySeconds);
});

test("a step due exactly now is kept, not pushed back", () => {
  const scheduler = new StepScheduler(0.125);
  const last = scheduler.due(0).at(-1)!;
  const now = last.time + 0.125;
  expect(scheduler.due(now)[0]!.time).toBe(now);
});

test("a new step length spaces the following steps", () => {
  const scheduler = new StepScheduler(0.125);
  scheduler.due(0);
  scheduler.setStepSeconds(0.05);
  const steps = scheduler.due(0.3);
  expect(steps.length).toBeGreaterThan(2);
  expect(steps[1]!.time - steps[0]!.time).toBeCloseTo(0.05);
});
