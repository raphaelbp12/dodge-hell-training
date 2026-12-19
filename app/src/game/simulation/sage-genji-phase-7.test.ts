import { expect, test } from "vitest";
import type { Vector2 } from "../models";
import { phaseIndexOf, repeated, watchById } from "./sage-genji-b-support";
import { apart, atTime, CONFIG, distance, expectBearings, expectRandomCircle, expectTimes, polar, SLOW, volleysOf, wrap, type Run } from "./sage-genji-support";

// Phase 7, Surging Rapids, against sheets/genji.md. The numbers are the sheet's, typed here and not read from our data.
const ID = "phase-7-surging-rapids";
const END = 46.4;
let memo: Run | undefined;
const idleRun = (): Run => (memo ??= watchById(ID, 47.5));

const P2 = [0, 1.2, 2.2, 3.4, 4.2, 5.6, 6.4, 7.6, 8.8, 10.4, 11.4, 12.4, 13.8, 15.0, 16.2, 17.2, 18.6, 20.4, 21.6, 23.4, 24.8, 26.0, 27.0, 28.6, 29.6, 30.8, 31.6];
const P15 = [0.4, 2.0, 3.4, 5.0, 5.8, 7.2, 8.8, 10.2, 11.2, 12.0, 13.6, 15.2, 16.4, 17.6, 19.0, 20.0, 21.8, 22.4, 24.0, 24.6, 25.4, 26.8, 28.2, 29.2, 30.8];
const P16 = [0.8, 2.4, 4.0, 4.8, 5.8, 6.4, 7.8, 9.2, 10.2, 11.6, 12.4, 13.4, 15.0, 16.0, 17.6, 18.4, 19.8, 21.4, 23.0, 24.8, 26.0, 27.2, 28.8, 30.4, 31.2];
const LAST = END + 0.01; // a volley at exactly 46.4 s still leaves (a rain volley of phase 8 does too)

/** Where the script puts him: a circle of radius 9 at -73 - 16.25 T degrees, outside the arena. */
const circle = (t: number): Vector2 => polar(9, -73 - 16.25 * t);
/**
 * Our walls hold him inside x ±6.75 and y ±8.5 (sheet G7) and he slides along them, so he is up to 2.9 tiles from the script's circle.
 * When `ignoresWalls` is added to every phase after the merge: set WALLS to false (he is then within 0.3 tiles of the circle).
 */
const WALLS = true;
const REACH = WALLS ? 3.0 : 0.3;

test("a damage phase of 46.4 s with no conditions, and the strike doubles the clock", { timeout: SLOW }, () => {
  const phase = CONFIG.archetypes["genji-sage"]!.phases[phaseIndexOf(ID)]!;
  expect(idleRun().seconds).toBeCloseTo(END, 1);
  expect(idleRun().end).toBe("cleared");
  expect(phase.strikeClockMultiplier).toBe(2);
  expect(phase.playerConditions ?? []).toEqual([]);
});

test("Genji circles at radius 9 at -73 - 16.25 T degrees: on it until the walls hold him, and held inside them", { timeout: SLOW }, () => {
  for (const t of [3, 4]) expect(distance(atTime(idleRun().boss, t), circle(t)), `boss at ${t}`).toBeLessThan(0.3);
  for (const t of [6, 10, 15, 20, 25, 30, 35, 40, 45]) expect(distance(atTime(idleRun().boss, t), circle(t)), `boss at ${t}`).toBeLessThan(REACH);
  if (WALLS) for (const row of idleRun().boss) expect(Math.abs(row.position.x) <= 6.8 && Math.abs(row.position.y) <= 8.6, `boss inside at ${row.time}`).toBe(true);
});

test("rows 1 to 3: circles of 3, 4 and 3 shots leave the centre at the times of three lists, each from a random start angle in 0 to 120 or 90", { timeout: SLOW }, () => {
  for (const [projectile, n, list, period, span] of [["genji-h3-2", 3, P2, 32.4, 120], ["genji-h3-15", 4, P15, 32, 90], ["genji-h3-16", 3, P16, 31.4, 120]] as const) {
    const volleys = volleysOf(idleRun(), projectile);
    expectTimes(volleys, repeated(list, period, LAST));
    const starts = volleys.map((volley) => expectRandomCircle(volley, n, 0, span, 12));
    for (const volley of volleys) for (const shot of volley) expect(distance(shot.position, { x: 0, y: 0 })).toBeLessThan(0.3);
    expect(new Set(starts.map((start) => Math.round(start))).size).toBeGreaterThanOrEqual(3);
  }
});

test("rows 4 and 5: three arms turn 5 degrees a volley, never reset, nine volleys 0.2 s apart and then 1.4 s", { timeout: SLOW }, () => {
  for (const [projectile, first] of [["genji-h1-5", 287], ["genji-h1-30", 289]] as const) {
    const volleys = volleysOf(idleRun(), projectile);
    const times = repeated([0.2, 0.4, 0.6, 0.8, 1.0, 1.2, 1.4, 1.6, 1.8], 3, LAST);
    expectTimes(volleys, times);
    expect(times.slice(9, 11)).toEqual([3.2, 3.4]);
    volleys.forEach((volley, v) => {
      expectBearings(volley, [0, 120, 240].map((arm) => first + 5 * v + arm), 0.01);
      for (const shot of volley) expect(distance(shot.position, { x: 0, y: 0 })).toBeLessThan(0.3);
    });
  }
});

test("row 6: 9 shots at 3.85, 5.85, 7.85 ... leave three arms 120 apart on the circle, each arm with three shots 20 apart", { timeout: SLOW }, () => {
  const volleys = volleysOf(idleRun(), "genji-g-2");
  const times = Array.from({ length: 22 }, (_, k) => 3.85 + 2 * k);
  expectTimes(volleys, times);
  // The sheet's check values: 3.85 (-6.426, -6.301) 3.44; 5.85 (-8.805, -1.862) 330.94; 7.85 (-8.427, 3.161) 298.44.
  const check = (volley: (typeof volleys)[number], x: number, y: number, heading: number) => {
    const shot = volley.find((s) => distance(s.position, { x, y }) < 0.45 && apart(s.bearing, heading) < 1.5);
    expect(shot, `a shot near (${x}, ${y}) heading ${heading}`).toBeDefined();
  };
  check(volleys[0]!, -6.426, -6.301, 3.44);
  check(volleys[1]!, -8.805, -1.862, 330.94);
  check(volleys[2]!, -8.427, 3.161, 298.44);
  volleys.slice(0, 6).forEach((volley, k) => {
    expect(volley).toHaveLength(9);
    const t = 3.85 + 2 * k;
    for (const arm of [0, 120, 240]) {
      const angle = -73 - 16.25 * t + arm;
      for (const extra of [139, 159, 179]) check(volley, polar(9, angle).x, polar(9, angle).y, wrap(angle + extra));
    }
  });
});

test("row 7: two columns of bolts 7 tiles apart leave the north wall every 0.6 s in pairs 0.2 s apart, from 8.08 s, one x for both of a pair", { timeout: SLOW }, () => {
  const volleys = volleysOf(idleRun(), "genji-ha-0");
  const times = repeated([8.08, 8.28], 0.6, LAST);
  expectTimes(volleys, times);
  for (let burst = 0; burst * 2 < volleys.length; burst++) {
    const pair = volleys.slice(burst * 2, burst * 2 + 2);
    const xs = pair.map((volley) => volley.map((shot) => shot.position.x).sort((a, b) => a - b));
    for (const volley of pair) {
      expectBearings(volley, [90, 90], 0.01);
      for (const shot of volley) expect(Math.abs(shot.position.y + 10)).toBeLessThan(0.4);
    }
    expect(Math.abs(xs[0]![1]! - xs[0]![0]! - 7)).toBeLessThan(0.01);
    expect(Math.round(xs[0]![1]!)).toBeGreaterThanOrEqual(0);
    expect(Math.round(xs[0]![1]!)).toBeLessThanOrEqual(7);
    expect(xs[1]).toEqual(xs[0]);
  }
});
