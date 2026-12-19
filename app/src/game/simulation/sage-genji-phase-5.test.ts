import { expect, test } from "vitest";
import { apart, atTime, distance, expectTimes, SLOW, volleysOf, watch, type Run, type Shot } from "./sage-genji-support";

// Phase 5, Downpour on the Barren Fields, against sheets/genji.md. The numbers are the sheet's, typed here and not read from our data.
let memo: Run | undefined;
const idleRun = (): Run => (memo ??= watch(4, 61, { x: -6.5, y: 8 }));
// Until the walls let Genji through, his 1.5-wide body stops at x +-6.75; the script walks him to (+-7, 0).
const EAST_STOP = 6.75;
const every = (first: number, period: number, until = 60) => Array.from({ length: Math.floor((until - first) / period + 1e-9) + 1 }, (_, k) => first + period * k);
const MASKS = ["#######.#.#.#.#.#.#######.", ".######..###...###..######", "#########..###..#########."];
const EVENTS: [number, number, number, number][] = [[16.6, 2.928, -4.072, 130], [20.6, 4.086, 2.914, 40], [24.6, -2.9, 4.1, 130], [28.6, -4.114, -2.886, 40], [32.6, 2.873, -4.127, 130], [36.6, 4.141, 2.859, 40], [40.6, -2.845, 4.155, 130], [44.6, -4.169, -2.831, 40], [48.6, 2.818, -4.182, 130], [52.6, 4.196, 2.804, 40], [56.6, -2.79, 4.21, 130]];

test("a lantern phase of 60 s, silenced; Genji reaches (7, 0) at 2.9 s and walks the diamond at 2.47 tiles/s", { timeout: SLOW }, () => {
  expect(idleRun().seconds).toBeGreaterThanOrEqual(60);
  expect(idleRun().silenced).toBe(true);
  const at = (t: number, x: number, y: number) => expect(distance(atTime(idleRun().boss, t), { x: Math.sign(x) * Math.min(Math.abs(x), EAST_STOP), y }), `Genji at ${t}`).toBeLessThan(0.35);
  at(2.9, 7, 0);
  at(2.9 + 4.0079, 0, 7);
  at(2.9 + 2 * 4.0079, -7, 0);
  at(2.9 + 3 * 4.0079, 0, -7);
  at(2.9 + 4 * 4.0079, 7, 0);
  at(2.9 + 8 * 4.0079, 7, 0);
  expect(distance(atTime(idleRun().lantern, 30), { x: 0, y: 0 })).toBeLessThan(0.1);
});

test("rows 1 to 8: warnings at 2, 8, 14 and 5, 11, 17; circles of 16 shots at 3, 9, 15 and 6, 12, 18", { timeout: SLOW }, () => {
  for (const [projectile, first] of [["genji-hb-13", 2], ["genji-hd-3", 2], ["genji-ha-40", 5], ["genji-hc-3", 5]] as const) expectTimes(volleysOf(idleRun(), projectile), every(first, 6));
  for (const [projectile, first] of [["genji-hb-1", 3], ["genji-hd-0", 3], ["genji-ha-3", 6], ["genji-hc-0", 6]] as const) {
    const volleys = volleysOf(idleRun(), projectile);
    expectTimes(volleys, every(first, 6));
    for (const volley of volleys) {
      expect(volley).toHaveLength(16);
      const sorted = volley.map((s) => s.bearing).sort((a, b) => a - b);
      for (let i = 1; i < 16; i++) expect(sorted[i]! - sorted[i - 1]!).toBeCloseTo(22.5, 1);
    }
  }
  const south = volleysOf(idleRun(), "genji-hb-1")[0]!;
  for (const shot of south) expect(distance(shot.position, { x: 0, y: 7 })).toBeLessThan(0.5);
});

test("row 9: Genji's standing shot flies east every 0.4 s from 3.0 s, from where he walks", { timeout: SLOW }, () => {
  const volleys = volleysOf(idleRun(), "genji-g-8");
  expectTimes(volleys, every(3.0, 0.4));
  for (const volley of volleys) {
    expect(volley).toHaveLength(1);
    expect(apart(volley[0]!.bearing, 0)).toBeLessThan(0.01);
    expect(distance(volley[0]!.position, atTime(idleRun().boss, volley[0]!.time))).toBeLessThan(0.3);
  }
  expect(volleys[0]![0]!.position.x).toBeCloseTo(6.75, 0);
  expect(volleys[1]![0]!.position.y).toBeGreaterThan(volleys[0]![0]!.position.y);
});

test("row 10: eleven pairs of walls, masks 0, 1, 2 in turn, 76, 72 and 84 shots, in opposite directions through the boss's place", { timeout: SLOW }, () => {
  const walls = volleysOf(idleRun(), "genji-g-7").length === 0 ? [] : [...new Set(idleRun().shots.filter((s) => s.projectile === "genji-g-7").map((s) => s.time))].sort((a, b) => a - b);
  expect(walls).toHaveLength(11);
  EVENTS.forEach(([t, gx, gy, a], e) => {
    const shots: Shot[] = idleRun().shots.filter((s) => s.projectile === "genji-g-7" && Math.abs(s.time - walls[e]!) < 1e-9);
    expect(Math.abs(walls[e]! - t)).toBeLessThanOrEqual(0.04);
    const mask = MASKS[e % 3]!;
    expect(shots, `wall ${e}`).toHaveLength([...mask].filter((c) => c === "#").length * 4);
    const forward = shots.filter((s) => apart(s.bearing, a) < 0.01);
    const back = shots.filter((s) => apart(s.bearing, a + 180) < 0.01);
    expect(forward.length).toBe(back.length);
    const rad = (a * Math.PI) / 180;
    const u = { x: -Math.sin(rad), y: Math.cos(rad) };
    // Every place of a `#` has a shot in both directions.
    [...mask].forEach((c, i) => {
      if (c !== "#") return;
      const place = { x: gx + (i - 12.5) * u.x, y: gy + (i - 12.5) * u.y };
      expect(forward.some((s) => distance(s.position, place) < 0.6), `wall ${e} place ${i}`).toBe(true);
      expect(back.some((s) => distance(s.position, place) < 0.6), `wall ${e} place ${i} back`).toBe(true);
    });
  });
  const first = idleRun().shots.filter((s) => s.projectile === "genji-g-7" && s.time < 17 && distance(s.position, { x: 12.504, y: 3.963 }) < 0.6);
  expect(first.length).toBeGreaterThan(1);
});
