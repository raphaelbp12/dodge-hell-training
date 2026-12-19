import { expect, test } from "vitest";
import type { BulletSpec } from "../config/encounter/types";
import { apart, CONFIG, distance, expectVolley, polar, SLOW, volleyAt, wrap, type Expected } from "./kaguya-test-support";
import { fightIds, type RunB } from "./kaguya-b-test-support";

// Unfaltering Drums (phase 6) against its sheet, docs/exalted-sanctum/sheets/kaguya.md. The numbers are the sheet's, typed
// here and not read from our data. Run as a drill of the phase, 46.4 s alone in a far corner.
const PHASE = "phase-6-unfaltering-drums";
let memo: RunB | undefined;
const run = (): RunB => (memo ??= fightIds({ phases: [PHASE], seconds: 47 }));
const bossAt = (time: number) => run().boss[Math.round(time / CONFIG.simulation.fixedStepSeconds) - 1]!;
const times = (projectile: string) => [...new Set(run().shots.filter((shot) => shot.projectile === projectile).map((shot) => Math.floor(shot.time * 1e4) / 1e4))];

/** The three drum helpers: radius 7.5 at b = 30 + 120 i + 45.8 t (clockwise). Their shots leave from there at b + a heading. */
const bearing = (i: number, t: number) => 30 + 120 * i + 45.8 * t;
const helper = (i: number, t: number) => polar(7.5, bearing(i, t));
/** One volley of all three helpers: each shot at the helper's place, heading `bearing + each offset`. */
const fromHelpers = (t: number, offsets: number[]): Expected[] =>
  [0, 1, 2].flatMap((i) => offsets.map((offset) => ({ ...helper(i, t), bearing: wrap(bearing(i, t) + offset) })));
/** Like `expectVolley`, but a heading may be wanted twice (the shot at -3 is fired twice by the script): the counts must agree. */
function expectCounted(time: number, wanted: Expected[]) {
  const volley = volleyAt(run(), "kaguya-h1-6", time);
  expect(volley, `h1-6 at ${time}`).toHaveLength(wanted.length);
  const left = [...volley];
  for (const want of wanted) {
    const index = left.findIndex((shot) => distance(shot.position, { x: want.x!, y: want.y! }) <= ROUGH.tiles && apart(shot.bearing, want.bearing!) <= ROUGH.degrees);
    expect(index, `h1-6 at ${time}: ${JSON.stringify(want)}`).toBeGreaterThanOrEqual(0);
    left.splice(index, 1);
  }
}
const ROUGH = { tiles: 0.15, degrees: 1.2 }; // a volley leaves on the step after its time: 0.8 degrees of the helpers' turn

test("the phase clears after 46.4 s of the survive clock, with a sword on her twice as fast", { timeout: SLOW }, () => {
  const phase = CONFIG.archetypes["kaguya-drummer"]!.phases.find((entry) => entry.id === PHASE)!;
  expect(phase.exitAfterClockSeconds).toBe(46.4);
  expect(phase.strikeClockMultiplier).toBe(2);
  expect(run().end).toBe("cleared");
  expect(run().seconds).toBeCloseTo(46.4, 1);
});

test("she joins her circle at 0.5 s, at (0.63, -0.46), then circles counter-clockwise at 71.5 degrees a second on radius 0.78", { timeout: SLOW }, () => {
  expect(distance(bossAt(0.5), { x: 0.63, y: -0.46 })).toBeLessThan(0.05);
  for (const time of [1.99, 3.61, 10, 30, 45]) expect(distance(bossAt(time), polar(0.78, -71.5 * time)), `boss at ${time}`).toBeLessThan(0.1);
});

test("6.1: the warnings of both sides, at 0, 1.0, 1.6 and 2.0 s, and then no more", { timeout: SLOW }, () => {
  // 0: (6.5, 3.75) 15 and 45, (-6.5, 3.75) 135 and 165, (0, -7.5) 255 and 285. 1.0: (1.84, 7.27) 60.8 and 90.8.
  expectVolley(run(), "kaguya-h1-38", 0, [{ x: 6.5, y: 3.75, bearing: 15 }, { x: 6.5, y: 3.75, bearing: 45 }, { x: -6.5, y: 3.75, bearing: 135 }, { x: -6.5, y: 3.75, bearing: 165 }, { x: 0, y: -7.5, bearing: 255 }, { x: 0, y: -7.5, bearing: 285 }], { tiles: 0.15, degrees: 1.2 });
  for (const time of [1.0, 1.6, 2.0]) expectVolley(run(), "kaguya-h1-38", time, fromHelpers(time, [-15, 15]), ROUGH);
  const one = volleyAt(run(), "kaguya-h1-38", 1.0).filter((shot) => distance(shot.position, { x: 1.84, y: 7.27 }) < 0.15);
  expect(one.map((shot) => Math.round(shot.bearing)).sort((a, b) => a - b)).toEqual([61, 91]);
  expect(times("kaguya-h1-38")).toHaveLength(4);
});

test("6.2 to 6.5: a fan of 16 that widens from +-8 at 1.0 s by two shots a side every 0.6 s up to +-56 from 2.8 s, which then goes on", { timeout: SLOW }, () => {
  const fan = (limit: number) => [8, 24, 40, 56].filter((half) => half <= limit).flatMap((half) => [-half, half]);
  for (const [time, limit] of [[1.0, 8], [1.6, 24], [2.2, 40], [2.8, 56], [3.4, 56], [10, 56]] as const) {
    const t = Math.round((time - 1) / 0.6) * 0.6 + 1;
    expectVolley(run(), "kaguya-h1-7", t, fromHelpers(t, fan(limit)), ROUGH);
  }
  // 1.0: (1.84, 7.27) 67.8 and 83.8; 2.2: (-4.90, 5.68) from 90.8 to 170.8.
  const near = volleyAt(run(), "kaguya-h1-7", 1.0).filter((shot) => distance(shot.position, { x: 1.84, y: 7.27 }) < 0.15);
  expect(near.map((shot) => Math.round(shot.bearing)).sort((a, b) => a - b)).toEqual([68, 84]);
});

test("6.6 and 6.7: one shot straight in at 1.6 s and two at 170 and 190 degrees at 3.2 s, once", { timeout: SLOW }, () => {
  expectVolley(run(), "kaguya-h1-6", 1.6, fromHelpers(1.6, [180]), ROUGH);
  expectVolley(run(), "kaguya-h1-6", 3.2, fromHelpers(3.2, [170, 190]), ROUGH);
  // (-1.72, 7.30) 283.3 at 1.6 s and (-7.49, 0.45) 346.6 and 6.6 at 3.2 s.
  expect(volleyAt(run(), "kaguya-h1-6", 1.6).filter((shot) => distance(shot.position, { x: -1.72, y: 7.3 }) < 0.1 && apart(shot.bearing, 283.3) < 1.2)).toHaveLength(1);
  expect(volleyAt(run(), "kaguya-h1-6", 3.2).filter((shot) => distance(shot.position, { x: -7.49, y: 0.45 }) < 0.1 && (apart(shot.bearing, 346.6) < 1.2 || apart(shot.bearing, 6.6) < 1.2))).toHaveLength(2);
});

/** The fan of 17 shots 15 degrees apart from -123 to 117, the shot at -3 a second time, and the pair at 167 and 187. */
const fan = (offsets: number[]) => offsets;
const FIRST = [...Array.from({ length: 17 }, (_, k) => -123 + 15 * k), -3, 167, 187];
const SECOND = [...Array.from({ length: 17 }, (_, k) => -116 + 15 * k), 4, 174, 194];

test("6.8 to 6.10: from 3.8 s every 3.2 s each helper fires a fan of 17 (the shot at -3 twice) and a pair at 167 and 187 degrees", { timeout: SLOW }, () => {
  for (const time of [3.8, 7.0, 10.2]) expectCounted(time, fromHelpers(time, fan(FIRST)));
  // 3.8: (-6.85, -3.06) from 81.0 to 321.0, and 11.0 and 31.0. 7.0: (7.40, -1.22) from 227.6.
  const first = volleyAt(run(), "kaguya-h1-6", 3.8).filter((shot) => distance(shot.position, { x: -6.85, y: -3.06 }) < 0.15);
  expect(first).toHaveLength(20);
  expect(first.some((shot) => apart(shot.bearing, 81) < 1.2) && first.some((shot) => apart(shot.bearing, 321) < 1.2)).toBe(true);
  expect(volleyAt(run(), "kaguya-h1-6", 7.0).some((shot) => distance(shot.position, { x: 7.4, y: -1.22 }) < 0.15 && apart(shot.bearing, 227.6) < 1.2)).toBe(true);
});

test("6.11 to 6.13: from 5.4 s every 3.2 s the same from -116 to 124 degrees (4 twice), and a pair at 174 and 194", { timeout: SLOW }, () => {
  for (const time of [5.4, 8.6]) expectCounted(time, fromHelpers(time, fan(SECOND)));
  // 5.4: (0.96, -7.44) from 161.3 to 41.3 and 91.3 ... 8.6: (3.30, 6.73) from 307.9.
  const first = volleyAt(run(), "kaguya-h1-6", 5.4).filter((shot) => distance(shot.position, { x: 0.96, y: -7.44 }) < 0.15);
  expect(first.some((shot) => apart(shot.bearing, 161.3) < 1.2) && first.some((shot) => apart(shot.bearing, 41.3) < 1.2)).toBe(true);
  expect(volleyAt(run(), "kaguya-h1-6", 8.6).some((shot) => distance(shot.position, { x: 3.3, y: 6.73 }) < 0.15 && apart(shot.bearing, 307.9) < 1.2)).toBe(true);
  // 14 volleys of the first set (3.8 to 45.4) and 13 of the second (5.4 to 43.8) together: 27 times of fans, 8 shots less than 20 each.
  expect(times("kaguya-h1-6").filter((time) => time > 3.7)).toHaveLength(27);
});

test("6.14: four shots twice, 20 degrees apart, from where she stands at 0.37, 1.99 and 3.61 s and every 1.62 s", { timeout: SLOW }, () => {
  // At 0.37 s she is still joining her circle (a recorded difference, under 1.5 tiles).
  expect(distance(volleyAt(run(), "kaguya-k-0", 0.37)[0]!.position, { x: 0.7, y: -0.35 })).toBeLessThan(1.5);
  for (const [time, x, y] of [[1.99, -0.62, -0.48], [3.61, -0.16, 0.76]] as const) {
    const volley = volleyAt(run(), "kaguya-k-0", time);
    expect(volley, `at ${time}`).toHaveLength(8);
    for (const shot of volley) expect(distance(shot.position, { x, y }), `at ${time}`).toBeLessThan(0.2);
    // Eight bearings: four a quarter turn apart and four the same 20 degrees on.
    const first = volley[0]!.bearing;
    const offsets = volley.map((shot) => wrap(shot.bearing - first)).map((value) => Math.round((((value % 90) + 90) % 90) * 10) / 10);
    expect(new Set(offsets.map((value) => (value > 85 ? 0 : value))).size).toBeLessThanOrEqual(2);
  }
  expect(times("kaguya-k-0")).toHaveLength(29); // 0.37 + 1.62 n up to 46.4
});

test("6.15 and 6.16: two drums on radius 6.5, 180 degrees apart, from 8.2 s every 2.65 s: a warning at each corner 1.72 s, then four shots from each", { timeout: SLOW }, () => {
  const volley = volleyAt(run(), "kaguya-drum-shot", 8.2);
  expect(volley).toHaveLength(32);
  // Drums at b and b + 180 with b = 15 + 30 n; the corners are 0.3 tiles from a drum's centre on each axis.
  const centres = [0, 1, 2, 3, 4, 5].map((n) => polar(6.5, 15 + 30 * n));
  const drum = centres.findIndex((c) => volley.every((shot) => [c, { x: -c.x, y: -c.y }].some((d) => Math.abs(Math.abs(shot.position.x - d.x) - 0.3) < 0.02 && Math.abs(Math.abs(shot.position.y - d.y) - 0.3) < 0.02)));
  expect(drum).toBeGreaterThanOrEqual(0);
  expect(distance(centres[0]!, { x: 6.28, y: 1.68 })).toBeLessThan(0.01);
  // Each of the eight corners has four shots, 90 degrees apart from 0 (the warning's own heading).
  for (const shot of volley) expect([0, 90, 180, 270].some((want) => apart(shot.bearing, want) < 0.6)).toBe(true);
  // The second volley of the burst, 0.2 s later, uses the same drums; each volley turns into hb-2 1.72 s after it.
  const second = volleyAt(run(), "kaguya-drum-shot", 8.4);
  expect(second).toHaveLength(32);
  for (const shot of second) expect(volley.some((one) => distance(one.position, shot.position) < 0.01)).toBe(true);
  for (const [time, from] of [[9.92, volley], [10.12, second]] as const) {
    const shots = volleyAt(run(), "kaguya-hb-2", time);
    expect(shots, `hb-2 at ${time}`).toHaveLength(32);
    for (const shot of shots) expect(from.some((one) => distance(one.position, shot.position) < 0.01 && apart(one.bearing, shot.bearing) < 0.6)).toBe(true);
  }
  // 14 bursts: 8.2 + 2.65 n up to 42.65 s. The script's 15th, at 45.3 s, would turn into shots at 47.0 s, after the phase's 46.4 s: EndPhase clears it, so it is left out.
  expect(times("kaguya-drum-shot")).toHaveLength(28);
});

test("the hit rule is on every shot of the phase", () => {
  for (const id of ["kaguya-h1-6", "kaguya-h1-7", "kaguya-k-0", "kaguya-hb-2"]) expect((CONFIG.projectiles[id] as BulletSpec).hitSquareHalfTiles, id).toBe(0.5);
});
