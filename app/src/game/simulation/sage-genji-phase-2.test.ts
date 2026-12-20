import { expect, test } from "vitest";
import type { Vector2 } from "../models";
import { CONFIG, distance, expectBearings, expectRandomCircle, expectTimes, polar, SLOW, volleysOf, watch, atTime, type Run } from "./sage-genji-test-support";

// Phase 2, Bursting Fountain, against sheets/genji.md. The numbers are the sheet's, typed here and not read from our data.
let memo: Run | undefined;
const idleRun = (): Run => (memo ??= watch(1, 47.5));
const END = 46.4;

/** Genji's path: x = 2.8 sin(0.83 T), y = 2.8 sin(1.21 T + 1), in radians. */
const W = (t: number): Vector2 => ({ x: 2.8 * Math.sin(0.83 * t), y: 2.8 * Math.sin(1.21 * t + 1) });
const CORNERS: [number, number][] = [[-8, -10], [-8, 10], [8, -10], [8, 10]];
const every = (first: number, period: number, until = END) => Array.from({ length: Math.floor((until - first) / period + 1e-9) + 1 }, (_, k) => first + period * k);

test("a damage phase lasts 46.4 s alone, and the strike doubles the clock", { timeout: SLOW }, () => {
  expect(idleRun().seconds).toBeCloseTo(END, 1);
  expect(idleRun().end).toBe("cleared");
  expect(CONFIG.archetypes["genji-sage"]!.phases[1]!.strikeClockMultiplier).toBe(2);
});

test("Genji wanders along x = 2.8 sin(0.83 T), y = 2.8 sin(1.21 T + 1), within 0.4 tiles from 3 s on", { timeout: SLOW }, () => {
  for (const t of [3, 5.5, 10, 17, 25, 33, 40, 46]) expect(distance(atTime(idleRun().boss, t), W(t))).toBeLessThan(0.4);
});

test("rows 1 to 4: circles of 6, 5, 3 and 4 shots leave the centre every 4, 3.4, 2.2 and 2.8 s, each from a random start angle in -165 to -105", { timeout: SLOW }, () => {
  for (const [projectile, n, first, period] of [["genji-h2-6", 6, 0, 4], ["genji-h2-7", 5, 0.8, 3.4], ["genji-h2-9", 3, 1.6, 2.2], ["genji-h2-8", 4, 2.4, 2.8]] as const) {
    const volleys = volleysOf(idleRun(), projectile);
    expectTimes(volleys, every(first, period));
    const starts = volleys.map((volley) => expectRandomCircle(volley, n, -165, 60, 13));
    for (const volley of volleys) for (const shot of volley) expect(distance(shot.position, { x: 0, y: 0 })).toBeLessThan(0.3);
    expect(new Set(starts.map((start) => Math.round(start))).size).toBeGreaterThanOrEqual(4);
  }
});

test("row 5: four twirls leave each corner every 1.81 s, in two interleaved series from 0.6 and 2.0 s, heading 0, 90, 180 and 270", { timeout: SLOW }, () => {
  const corner = (shot: { position: Vector2 }) => CORNERS.some(([x, y]) => distance(shot.position, { x, y }) < 0.3);
  const volleys = volleysOf(idleRun(), "genji-h1-37", corner);
  expectTimes(volleys, [...every(0.6, 1.81), ...every(2.0, 1.81)].sort((a, b) => a - b));
  for (const volley of volleys) {
    expectBearings(volley, CORNERS.flatMap(() => [0, 90, 180, 270]), 0.01);
    for (const [x, y] of CORNERS) expect(volley.filter((shot) => distance(shot.position, { x, y }) < 0.3)).toHaveLength(4);
  }
});

test("row 6: three twirl crosses leave points along the paths of the boss's chase, 2.1 tiles out at 0.6 s and 7.0 out at 2.0 s, every 3.02 s", { timeout: SLOW }, () => {
  const moving = (shot: { position: Vector2 }) => !CORNERS.some(([x, y]) => distance(shot.position, { x, y }) < 0.3);
  const volleys = volleysOf(idleRun(), "genji-h1-37", moving);
  const times = [...every(0.6, 3.02), ...every(2.0, 3.02)].sort((a, b) => a - b);
  expectTimes(volleys, times);
  volleys.forEach((volley, index) => {
    const time = times[index]!;
    const first = Math.abs(((time - 0.6) / 3.02) % 1) < 0.01 || Math.abs(((time - 0.6) / 3.02) % 1) > 0.99;
    const k = Math.round((time - (first ? 0.6 : 2.0)) / 3.02);
    const radius = first ? 2.1 : 7.0;
    expectBearings(volley, [0, 1, 2].flatMap(() => [0, 90, 180, 270]), 0.01);
    for (const arm of [0, 1, 2]) {
      const centre = polar(radius, 60 * (k % 2) + 120 * arm);
      const place = { x: W(3.02 * k).x + centre.x, y: W(3.02 * k).y + centre.y };
      expect(volley.filter((shot) => distance(shot.position, place) < 0.3), `time ${time} arm ${arm}`).toHaveLength(4);
    }
  });
});

test("row 7: two columns of bolts 7 tiles apart leave the north wall every 0.6 s in pairs 0.2 s apart, from 6.86 s, one x for both of a pair", { timeout: SLOW }, () => {
  const volleys = volleysOf(idleRun(), "genji-ha-0");
  const times = [...every(6.86, 0.6), ...every(7.06, 0.6)].sort((a, b) => a - b);
  expectTimes(volleys, times);
  for (let burst = 0; burst * 2 < volleys.length; burst++) {
    const pair = volleys.slice(burst * 2, burst * 2 + 2);
    const xs = pair.map((volley) => volley.map((shot) => shot.position.x).sort((a, b) => a - b));
    for (const volley of pair) {
      expectBearings(volley, [90, 90], 0.01);
      for (const shot of volley) expect(Math.abs(shot.position.y + 10)).toBeLessThan(0.4);
    }
    // The pair of x values is (x - 7, x) for x = 0 to 7, the same for both volleys.
    expect(Math.abs(xs[0]![1]! - xs[0]![0]! - 7)).toBeLessThan(0.01);
    expect(Math.round(xs[0]![1]!)).toBeGreaterThanOrEqual(0);
    expect(Math.round(xs[0]![1]!)).toBeLessThanOrEqual(7);
    expect(xs[1]).toEqual(xs[0]);
  }
});

test("the twirls are shown: a harmless bubble at each corner every 1.81 s and one along each of the three crosses", { timeout: SLOW }, () => {
  const corners = volleysOf(idleRun(), "genji-twirl");
  expectTimes(corners, every(0, 1.81));
  for (const volley of corners) expect(volley).toHaveLength(4);
  const crosses = volleysOf(idleRun(), "genji-twirl-moving");
  expectTimes(crosses, every(0, 3.02));
  crosses.forEach((volley, k) => {
    expect(volley).toHaveLength(3);
    expectBearings(volley, [0, 1, 2].map((arm) => 60 * (k % 2) + 120 * arm), 0.01);
    for (const shot of volley) expect(distance(shot.position, W(3.02 * k))).toBeLessThan(0.3);
  });
});
