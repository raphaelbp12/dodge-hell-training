import { describe, expect, test } from "vitest";
import type { AttackMarks } from "../config/encounter";
import {
  derivedMarkPeriod,
  effectiveMarkPeriods,
  markedVolleysBetween,
} from "./marks";

const offsets = (volleys: ReturnType<typeof markedVolleysBetween>) =>
  volleys.map((volley) => volley.offsetSeconds);

describe("markedVolleysBetween (plan V23 Q05-Q09)", () => {
  test("once-only marks fire each volley once and nothing after the last", () => {
    const marks = { bursts: [[1, 1.2], [3]] };
    expect(markedVolleysBetween(marks, -1, 100)).toEqual([
      { offsetSeconds: 1, burstIndex: 0, shotIndex: 0 },
      { offsetSeconds: 1.2, burstIndex: 0, shotIndex: 1 },
      { offsetSeconds: 3, burstIndex: 1, shotIndex: 0 },
    ]);
    expect(markedVolleysBetween(marks, 3, 1000)).toEqual([]);
  });

  test("the span is half-open: a volley at from is excluded, at to included", () => {
    const marks = { bursts: [[0], [1]] };
    expect(offsets(markedVolleysBetween(marks, 0, 1))).toEqual([1]);
    expect(offsets(markedVolleysBetween(marks, -1, 0))).toEqual([0]);
  });

  test("the phase 6 escalation repeats every period until the stop", () => {
    const marks = {
      bursts: [[4.867], [5.067]],
      periodSeconds: 4,
      stopAfterSeconds: 20,
    };
    const volleys = markedVolleysBetween(marks, -1, 60);
    // Cycles start at 4.867 + 4k for k = 0..3; 20.867 is after the stop.
    expect(volleys).toHaveLength(8);
    expect(volleys.map((volley) => volley.burstIndex)).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7,
    ]);
    expect(volleys[6].offsetSeconds).toBeCloseTo(16.867, 9);
    expect(volleys[7].offsetSeconds).toBeCloseTo(17.067, 9);
  });

  test("a periodic cycle without a stop repeats forever", () => {
    const marks = { bursts: [[0, 0.5]], periodSeconds: 2 };
    const volleys = markedVolleysBetween(marks, 99, 101);
    expect(volleys).toEqual([
      { offsetSeconds: 100, burstIndex: 50, shotIndex: 0 },
      { offsetSeconds: 100.5, burstIndex: 50, shotIndex: 1 },
    ]);
  });

  test("a stop between two cycles stops the next; a stop inside a cycle lets it finish", () => {
    const between = {
      bursts: [[0], [1]],
      periodSeconds: 3,
      stopAfterSeconds: 2,
    };
    expect(offsets(markedVolleysBetween(between, -1, 10))).toEqual([0, 1]);
    const inside = {
      bursts: [[0], [1]],
      periodSeconds: 3,
      stopAfterSeconds: 3.5,
    };
    expect(offsets(markedVolleysBetween(inside, -1, 10))).toEqual([0, 1, 3, 4]);
  });

  test("overlapping cycles interleave in time order", () => {
    const marks = { bursts: [[0], [2]], periodSeconds: 1, stopAfterSeconds: 1 };
    expect(markedVolleysBetween(marks, -1, 10)).toEqual([
      { offsetSeconds: 0, burstIndex: 0, shotIndex: 0 },
      { offsetSeconds: 1, burstIndex: 2, shotIndex: 0 },
      { offsetSeconds: 2, burstIndex: 1, shotIndex: 0 },
      { offsetSeconds: 3, burstIndex: 3, shotIndex: 0 },
    ]);
  });

  test("duplicate offsets are both returned", () => {
    expect(markedVolleysBetween({ bursts: [[1, 1]] }, 0, 2)).toEqual([
      { offsetSeconds: 1, burstIndex: 0, shotIndex: 0 },
      { offsetSeconds: 1, burstIndex: 0, shotIndex: 1 },
    ]);
  });

  test("a span crossing a cycle boundary returns both sides", () => {
    const marks = { bursts: [[0, 0.9]], periodSeconds: 1 };
    expect(markedVolleysBetween(marks, 0.85, 1.05)).toEqual([
      { offsetSeconds: 0.9, burstIndex: 0, shotIndex: 1 },
      { offsetSeconds: 1, burstIndex: 1, shotIndex: 0 },
    ]);
  });
});

describe("effectiveMarkPeriods (plan V30 D-30-4 to D-30-9)", () => {
  const ring = Array.from(
    { length: 17 },
    (_, index) => 0.067 + (index * 13) / 16,
  );
  const periodsOf = (...marks: (AttackMarks | undefined)[]) =>
    effectiveMarkPeriods(marks.map((m) => ({ marks: m })));

  test("a multi-mark attack's cycle is its last mark plus the average spacing", () => {
    const periods = periodsOf({ bursts: ring.map((mark) => [mark]) });
    expect(periods?.[0]).toBeCloseTo(13.067 + 13 / 16, 9);
  });

  test("the largest cycle wins across attacks", () => {
    expect(periodsOf({ bursts: [[0], [2]] }, { bursts: [[0], [5]] })).toEqual([
      10, 10,
    ]);
  });

  test("a single-mark attack follows the period and adds none", () => {
    expect(periodsOf({ bursts: [[1]] }, { bursts: [[0], [2]] })).toEqual([
      4, 4,
    ]);
  });

  test("an authored period is kept and left out of the maximum", () => {
    expect(
      periodsOf(
        { bursts: [[0], [50]], periodSeconds: 7 },
        { bursts: [[0], [2]] },
      ),
    ).toEqual([7, 4]);
  });

  test("an all-single-mark segment has no derived period", () => {
    expect(periodsOf({ bursts: [[1]] }, { bursts: [[2]] })).toBeUndefined();
  });

  test("duplicate marks count in the flattened list", () => {
    // flattened 0.033, 0.033, 1.033: 1.033 + (1.033 - 0.033) / 2
    expect(periodsOf({ bursts: [[0.033, 0.033], [1.033]] })?.[0]).toBeCloseTo(
      1.533,
      3,
    );
  });

  test("an attack without marks has no period", () => {
    expect(periodsOf(undefined, { bursts: [[0], [2]] })).toEqual([
      undefined,
      4,
    ]);
  });
});

describe("marks edge cases (phase 108 mutants)", () => {
  test("once-only marks keep the authored burst order without sorting", () => {
    expect(
      offsets(markedVolleysBetween({ bursts: [[2], [1]] }, -1, 10)),
    ).toEqual([2, 1]);
  });

  test("a single-mark attack derives no period of its own", () => {
    expect(derivedMarkPeriod([{ marks: { bursts: [[1]] } }])).toBeUndefined();
    expect(
      derivedMarkPeriod([
        { marks: { bursts: [[1]] } },
        { marks: { bursts: [[0], [2]] } },
      ]),
    ).toBe(4);
  });
});

describe("non-positive periods never loop (phase 108)", () => {
  test("marks all at 0 s derive no period", () => {
    expect(
      derivedMarkPeriod([{ marks: { bursts: [[0, 0]] } }]),
    ).toBeUndefined();
  });

  test("a zero period fires the marks once and terminates", () => {
    const marks: AttackMarks = { bursts: [[0, 0]], periodSeconds: 0 };
    expect(markedVolleysBetween(marks, -1, 1)).toHaveLength(2);
  });
});

describe("once-only marks never take the repeat path (phase 108 mutant)", () => {
  const marks: AttackMarks = { bursts: [[1, 2], [4]] };
  const list = (from: number, to: number) =>
    markedVolleysBetween(marks, from, to).map((v) => [
      v.offsetSeconds,
      v.burstIndex,
      v.shotIndex,
    ]);

  test("exact volleys for windows before, across, and after the marks", () => {
    expect(list(-5, 0.5)).toEqual([]);
    expect(list(-5, 10)).toEqual([
      [1, 0, 0],
      [2, 0, 1],
      [4, 1, 0],
    ]);
    expect(list(1, 4)).toEqual([
      [2, 0, 1],
      [4, 1, 0],
    ]);
    expect(list(4, 100)).toEqual([]);
    expect(list(50, 100)).toEqual([]);
  });

  test("no NaN offsets appear without a period", () => {
    for (const v of markedVolleysBetween(marks, -5, 10)) {
      expect(Number.isNaN(v.offsetSeconds)).toBe(false);
    }
  });
});
