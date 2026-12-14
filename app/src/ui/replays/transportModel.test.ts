import { describe, expect, test } from "vitest";
import type { PlaybackView, ReplayMark } from "../../game/replay/playback";
import {
  fasterSpeed,
  hitTargets,
  markHeightFraction,
  nextHitTarget,
  positionFraction,
  previousHitTarget,
  skipTarget,
  slowerSpeed,
  stepsOf,
  timeLabel,
} from "./transportModel";

// 10 steps per second keeps the arithmetic readable.
const view = (over: Partial<PlaybackView> = {}): PlaybackView => ({
  step: 0,
  totalSteps: 300,
  scannedSteps: 300,
  fixedStepSeconds: 0.1,
  marks: [],
  speed: 1,
  atEnd: false,
  verified: true,
  ...over,
});
const hit = (step: number, damageHp = 10): ReplayMark => ({ kind: "hit", step, damageHp });

describe("stepsOf and skipTarget", () => {
  test("converts seconds to steps", () => {
    expect(stepsOf(5, view())).toBe(50);
  });
  test("skips forward and back inside the range", () => {
    expect(skipTarget(view({ step: 100 }), 5)).toBe(150);
    expect(skipTarget(view({ step: 100 }), -5)).toBe(50);
  });
  test("clamps at 0, the end and the scanned edge", () => {
    expect(skipTarget(view({ step: 20 }), -5)).toBe(0);
    expect(skipTarget(view({ step: 280 }), 5)).toBe(300);
    expect(skipTarget(view({ step: 100, scannedSteps: 120 }), 5)).toBe(120);
  });
});

describe("hit targets", () => {
  const phase: ReplayMark = { kind: "phase", step: 150, phaseIndex: 1 };
  const sorted = [hit(5), hit(100), phase, hit(200)];
  test("leads each hit by the lead-in and clamps at 0", () => {
    expect(hitTargets(view({ marks: sorted }))).toEqual([0, 85, 185]);
  });
  test("next hit is the first target after the step", () => {
    const v = view({ marks: sorted, step: 85 });
    expect(nextHitTarget(v)).toBe(185);
    expect(nextHitTarget(view({ marks: sorted, step: 0 }))).toBe(85);
    expect(nextHitTarget(view({ marks: sorted, step: 185 }))).toBeNull();
    expect(nextHitTarget(view())).toBeNull();
  });
  test("previous hit steps back past the grace window", () => {
    // grace is 10 steps: 5 steps after the landing point goes to the one before.
    expect(previousHitTarget(view({ marks: sorted, step: 190 }))).toBe(85);
    expect(previousHitTarget(view({ marks: sorted, step: 250 }))).toBe(185);
    expect(previousHitTarget(view({ marks: sorted, step: 95 }))).toBe(0);
    expect(previousHitTarget(view({ marks: sorted, step: 5 }))).toBe(0);
    expect(previousHitTarget(view({ marks: sorted, step: 0 }))).toBeNull();
    expect(previousHitTarget(view())).toBeNull();
  });
  test("seven hits within one second are one target", () => {
    const marks = [100, 102, 104, 106, 108, 109, 110].map((s) => hit(s));
    expect(hitTargets(view({ marks }))).toEqual([85]);
  });
  test("two clusters three seconds apart are two targets", () => {
    const marks = [hit(100), hit(105), hit(130), hit(133)];
    expect(hitTargets(view({ marks }))).toEqual([85, 115]);
  });
  test("previous walks back cluster by cluster from the end", () => {
    const marks = [hit(100), hit(105), hit(130), hit(133)];
    const end = view({ marks, step: 300 });
    expect(previousHitTarget(end)).toBe(115);
    expect(previousHitTarget({ ...end, step: 115 + 3 })).toBe(85);
  });
  test("just after the only target, previous restarts it and next is null", () => {
    const v = view({ marks: [hit(100)], step: 90 });
    expect(previousHitTarget(v)).toBe(85);
    expect(nextHitTarget(v)).toBeNull();
  });
  test("equal steps give equal targets that are skipped together", () => {
    const v = view({ marks: [hit(100), hit(100)], step: 0 });
    expect(nextHitTarget(v)).toBe(85);
  });
});

describe("speeds", () => {
  test("move one notch and clamp at the ends", () => {
    expect(slowerSpeed(1)).toBe(0.5);
    expect(fasterSpeed(1)).toBe(2);
    expect(slowerSpeed(0.25)).toBe(0.25);
    expect(fasterSpeed(4)).toBe(4);
  });
});

describe("positionFraction and timeLabel", () => {
  test("fraction of the track, 0 for an empty timeline", () => {
    expect(positionFraction(75, 300)).toBe(0.25);
    expect(positionFraction(5, 0)).toBe(0);
  });
  test("minutes:seconds.tenths", () => {
    expect(timeLabel(0, view())).toBe("0:00.0");
    expect(timeLabel(123, view())).toBe("0:12.3");
    expect(timeLabel(600, view())).toBe("1:00.0");
    expect(timeLabel(1, view({ fixedStepSeconds: 1 / 60 }))).toBe("0:00.0");
  });
});

describe("markHeightFraction", () => {
  const marks = [hit(1, 100), hit(2, 50), hit(3, 1)];
  test("relative to the largest hit, with a visible minimum", () => {
    expect(markHeightFraction(100, marks)).toBe(1);
    expect(markHeightFraction(50, marks)).toBe(0.5);
    expect(markHeightFraction(1, marks)).toBeGreaterThan(0.2);
  });
  test("no hits or zero damage still draws a mark", () => {
    expect(markHeightFraction(10, [])).toBe(1);
    expect(markHeightFraction(0, [hit(1, 0)])).toBeGreaterThan(0.2);
  });
});
