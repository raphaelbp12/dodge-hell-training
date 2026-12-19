import { expect, test } from "vitest";
import type { Vector2 } from "../models";
import { apart, atTime, distance, expectBearings, expectTimes, polar, SLOW, volleysOf, watch, wrap, type Run } from "./sage-genji-test-support";

// Phase 3, Torrent of Memories, against sheets/genji.md. The numbers are the sheet's, typed here and not read from our data.
let memo: Run | undefined;
const idleRun = (): Run => (memo ??= watch(2, 60.5));
const every = (first: number, period: number, until = 60) => Array.from({ length: Math.floor((until - first) / period + 1e-9) + 1 }, (_, k) => first + period * k);

test("a lantern phase of 60 s, silenced, with Genji at the centre", { timeout: SLOW }, () => {
  // The idle player stands for a while within 3.5 tiles of the lantern, where the clock runs 10/9 times, so the phase can end a little before 60 s.
  expect(idleRun().seconds).toBeGreaterThan(54);
  expect(idleRun().seconds).toBeLessThanOrEqual(60.05);
  expect(idleRun().silenced).toBe(true);
  for (const t of [1, 20, 59]) expect(distance(atTime(idleRun().boss, t), { x: 0, y: 0 })).toBeLessThan(0.1);
});

test("the lantern is chased from the centre, caught at 4.51 s, and then runs the loop at 2.6 tiles/s", { timeout: SLOW }, () => {
  const at = (t: number, x: number, y: number) => expect(distance(atTime(idleRun().lantern, t), { x, y }), `lantern at ${t}`).toBeLessThan(0.15);
  at(1, 0.976, 2.814);
  at(2, 0.121, 5.591);
  at(3, -2.564, 6.802);
  at(4, -3.999, 4.795);
  at(4.6, -4, 3.04);
  // From there to (-4, -7) is 10.04 tiles, 3.862 s; then (4, -7) after 3.077 s more, and (4, 7) after 5.385 s.
  at(4.6 + 3.862, -4, -7);
  at(4.6 + 3.862 + 3.077, 4, -7);
  at(4.6 + 3.862 + 3.077 + 5.385, 4, 7);
  at(4.6 + 3.862 + 3.077 + 5.385 + 3.077, -4, 7);
});

test("rows 2 and 3: four shots from each of eight places, two warnings and then every 0.8 s", { timeout: SLOW }, () => {
  const warnings = volleysOf(idleRun(), "genji-h4-9");
  expectTimes(warnings, [6.1, 7.3]);
  const walls = volleysOf(idleRun(), "genji-h4-2");
  expectTimes(walls, every(8.1, 0.8));
  for (const volley of [...warnings, ...walls.slice(0, 3)]) {
    expectBearings(volley, Array.from({ length: 8 }, () => [0, 90, 180, 270]).flat(), 0.01);
    for (const sx of [-7, 7]) for (const y of [-9, -7.8, 7.8, 9]) expect(volley.filter((shot) => distance(shot.position, { x: sx, y }) < 0.3)).toHaveLength(4);
  }
});

test("rows 4 to 6: four helpers on radius 12 turn 19.1 deg/s and fire every 3.2 s", { timeout: SLOW }, () => {
  const place = (shot: { position: Vector2 }, t: number, i: number) => distance(shot.position, polar(12, 90 * i + 19.1 * t));
  for (const [projectile, first, offset] of [["genji-h3-6", 8.1, -167], ["genji-h3-7", 9.3, -154], ["genji-h3-8", 9.3, 144]] as const) {
    const volleys = volleysOf(idleRun(), projectile);
    expectTimes(volleys, every(first, 3.2));
    volleys.slice(0, 3).forEach((volley) => {
      const t = volley[0]!.time;
      expect(volley).toHaveLength(4);
      for (let i = 0; i < 4; i++) {
        const shot = volley.reduce((best, s) => (place(s, t, i) < place(best, t, i) ? s : best));
        expect(place(shot, t, i), `${projectile} helper ${i}`).toBeLessThan(0.4);
        expect(apart(shot.bearing, 90 * i + 19.1 * t + offset), `${projectile} bearing`).toBeLessThan(0.7);
      }
    });
  }
  const first = volleysOf(idleRun(), "genji-h3-6")[0]!.reduce((best, s) => (distance(s.position, { x: -10.85, y: 5.126 }) < distance(best.position, { x: -10.85, y: 5.126 }) ? s : best));
  expect(distance(first.position, { x: -10.85, y: 5.126 })).toBeLessThan(0.4);
  expect(apart(first.bearing, 347.71)).toBeLessThan(0.7);
});

test("rows 7 to 9: Genji's three fans turn 45.8 degrees a volley, from 1.2 s every 1.8 s, row 9 in the middle of rows 7 and 8", { timeout: SLOW }, () => {
  const [g3, g5, g4] = ["genji-g-3", "genji-g-5", "genji-g-4"].map((id) => volleysOf(idleRun(), id));
  for (const v of [g3, g5, g4]) expectTimes(v, every(1.2, 1.8));
  g3!.forEach((volley, k) => {
    const a = 45.8 * k;
    const arm = [0, 120, 240];
    expectBearings(volley, arm.flatMap((d) => [wrap(a + d + 0), wrap(a + d + 30)]), 0.01);
    expectBearings(g5![k]!, arm.flatMap((d) => [wrap(a + d + 0), wrap(a + d + 30)]), 0.01);
    expectBearings(g4![k]!, arm.map((d) => wrap(a + d + 15)), 0.01);
    for (const shot of volley) expect(distance(shot.position, atTime(idleRun().boss, shot.time))).toBeLessThan(0.3);
  });
});

test("rows 10 to 12: two opposite shots from the centre at 1.0, 3.6, 6.2 (and 1.4, 1.2 the extra bursts)", { timeout: SLOW }, () => {
  const t19 = every(1.0, 2.6);
  const t20 = every(1.0, 2.6).flatMap((t) => [t, t + 0.4]).filter((t) => t <= 60).sort((a, b) => a - b);
  const t21 = every(1.0, 2.6).flatMap((t) => [t, t + 0.2, t + 0.4]).filter((t) => t <= 60).sort((a, b) => a - b);
  for (const [projectile, times] of [["genji-h1-19", t19], ["genji-h1-20", t20], ["genji-h1-21", t21]] as const) {
    const all = volleysOf(idleRun(), projectile, (shot) => distance(shot.position, { x: 0, y: 0 }) < 0.5);
    expectTimes(all, times);
    for (const volley of all) {
      expect(volley).toHaveLength(2);
      expect(apart(volley[0]!.bearing, volley[1]!.bearing)).toBeCloseTo(180, 1);
    }
  }
});

test("row 14: the stars fire six shots each, from the first three spots at 1.0 s, the others at 2.0 s and set 1 at 9.09 s", { timeout: SLOW }, () => {
  const spots: [number, number, number, string][] = [[0, -6.8, 1.0, "genji-h2-20"], [4.5, 3.2, 1.0, "genji-h1-21"], [-4.5, 3.2, 1.0, "genji-h1-21"], [-4.5, -3.2, 2.0, "genji-h1-21"], [4.5, -3.2, 2.0, "genji-h2-20"], [0, 6.8, 2.0, "genji-h1-21"], [-3.5, 6.2, 9.09, "genji-h1-21"], [4.5, 0, 9.09, "genji-h2-20"]];
  for (const [x, y, t, projectile] of spots) {
    const shots = idleRun().shots.filter((shot) => shot.projectile === projectile && distance(shot.position, { x, y }) < 0.3 && Math.abs(shot.time - t) <= 0.04);
    expect(shots, `${projectile} at ${x},${y}`).toHaveLength(6);
  }
  const north = idleRun().shots.filter((shot) => shot.projectile === "genji-h2-20" && distance(shot.position, { x: 0, y: -6.8 }) < 0.3 && Math.abs(shot.time - 1) <= 0.04);
  expectBearings(north, [55, 90, 125, 235, 270, 305], 0.01);
});
