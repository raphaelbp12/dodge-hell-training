import { expect, test } from "vitest";
import { apart, atTime, distance, expectBearings, expectTimes, polar, SLOW, volleysOf, watch, wrap, type Run, type Shot } from "./sage-genji-test-support";

// Phase 6, Converging Tides, against sheets/genji.md. The numbers are the sheet's, typed here and not read from our data.
let memo: Run | undefined;
const idleRun = (): Run => (memo ??= watch(5, 47, { x: -6.5, y: 8 }));
const every = (first: number, period: number, until = 46.4) => Array.from({ length: Math.floor((until - first) / period + 1e-9) + 1 }, (_, k) => first + period * k);
const near = (shots: Shot[], place: { x: number; y: number }, t: number) => shots.filter((s) => Math.abs(s.time - t) < 0.04 && distance(s.position, place) < 0.5);

test("a damage phase of 46.4 s; Genji runs to (3.459, 2.009) in 1.5 s and then orbits radius 4 at 20.1 deg/s", { timeout: SLOW }, () => {
  expect(idleRun().seconds).toBeCloseTo(46.4, 1);
  for (const t of [1.6, 10, 25, 40]) expect(distance(atTime(idleRun().boss, t), polar(4, 20.1 * t)), `Genji at ${t}`).toBeLessThan(0.3);
});

test("row 1: four helpers on radius 12 turn 57.1 deg/s; the waves alternate between the shot and its mirror every 0.2 s", { timeout: SLOW }, () => {
  const plain = volleysOf(idleRun(), "genji-h1-0");
  const mirrored = volleysOf(idleRun(), "genji-h1-0-mirror");
  expectTimes(plain, every(0, 0.4));
  expectTimes(mirrored, every(0.2, 0.4));
  for (const [volleys, launch] of [[plain, 180], [mirrored, 136.7812]] as const)
    for (const volley of volleys.slice(0, 12)) {
      const t = volley[0]!.time;
      expect(volley).toHaveLength(4);
      for (let i = 0; i < 4; i++) {
        const angle = 90 * i + 57.1 * t;
        const shot = volley.find((s) => distance(s.position, polar(12, angle)) < 0.5);
        expect(shot, `helper ${i} at ${t}`).toBeDefined();
        // The mirrored launch heading is 43.2188 below 180 on the sheet; the shot's own note says 42.5, so allow the difference.
        expect(apart(shot!.bearing, angle + launch)).toBeLessThan(1.0);
      }
    }
  expect(near(plain[0]!, { x: 12, y: 0 }, 0)).toHaveLength(1);
});

test("rows 2 to 4: one helper on radius 6 turns 20 deg/s and fires every 1.2 s", { timeout: SLOW }, () => {
  for (const [projectile, first, offset] of [["genji-h2-0", 0, 149], ["genji-h2-15", 0, 174], ["genji-h2-14", 3.6, 163]] as const) {
    const volleys = volleysOf(idleRun(), projectile);
    expectTimes(volleys, every(first, 1.2));
    volleys.slice(0, 5).forEach((volley) => {
      const t = volley[0]!.time;
      expect(volley).toHaveLength(1);
      expect(distance(volley[0]!.position, polar(6, 20 * t))).toBeLessThan(0.3);
      expect(apart(volley[0]!.bearing, 20 * t + offset)).toBeLessThan(0.7);
    });
  }
  const third = volleysOf(idleRun(), "genji-h2-14")[0]![0]!;
  expect(distance(third.position, { x: 1.854, y: 5.706 })).toBeLessThan(0.3);
  expect(apart(third.bearing, 235)).toBeLessThan(0.7);
});

test("row 5: ten shots, 36 degrees apart from 18, leave six places in turn at 4.2, 12.3, 20.4 ...", { timeout: SLOW }, () => {
  const volleys = volleysOf(idleRun(), "genji-h3-33");
  expectTimes(volleys, every(4.2, 8.1));
  const places = [[0.841, 3.603], [-2.612, -2.62], [3.6, 0.852], [-3.51, 1.171], [2.367, -2.843], [-0.516, 3.664]];
  volleys.forEach((volley, k) => {
    expectBearings(volley, Array.from({ length: 10 }, (_, i) => wrap(18 + 36 * i)), 0.01);
    for (const shot of volley) expect(distance(shot.position, { x: places[k]![0]!, y: places[k]![1]! })).toBeLessThan(0.3);
  });
});

test("rows 6 and 7: eight helpers of one shot on radius 9.8, from 6.6 s every 0.4 s", { timeout: SLOW }, () => {
  const ha = volleysOf(idleRun(), "genji-ha-2");
  const hb = volleysOf(idleRun(), "genji-hb-0");
  expectTimes(ha, every(6.6, 0.4));
  expectTimes(hb, every(6.6, 0.4));
  for (const [volleys, start, spins, offsets] of [[ha, 0, [11.4, -11.4], [151, 313]], [hb, 180, [11.7, -11.7], [-176, -1]]] as const)
    volleys.slice(0, 6).forEach((volley) => {
      const t = volley[0]!.time;
      expect(volley).toHaveLength(4);
      for (const spin of spins) for (const offset of offsets) {
        const angle = start + spin * t;
        const shot = volley.find((s) => distance(s.position, polar(9.8, angle)) < 0.4 && apart(s.bearing, angle + offset) < 0.7);
        expect(shot, `spin ${spin} offset ${offset} at ${t}`).toBeDefined();
      }
    });
  const first = ha[0]!.find((s) => distance(s.position, { x: 2.497, y: 9.477 }) < 0.4)!;
  expect(apart(first.bearing, 226.24)).toBeLessThan(0.7);
});
