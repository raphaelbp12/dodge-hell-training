import { expect, test } from "vitest";
import type { Vector2 } from "../models";
import { hasCondition } from "./conditions";
import { phaseIndexOf, repeated, watchById } from "./sage-genji-b-test-support";
import { apart, atTime, CONFIG, distance, expectBearings, expectRandomCircle, expectTimes, SLOW, STEP, volleysOf, type Run } from "./sage-genji-test-support";
import { IDLE_INPUT } from "./test-support";
import { advanceSimulation, createSimulation } from "./simulation";

// Phase 8, Tears In The Rain (finale), against sheets/genji.md. The numbers are the sheet's, typed here and not read from our data.
const ID = "phase-8-tears-in-the-rain";
const BEFORE = "phase-7-surging-rapids";
const END = 60;
const LAST = END + 0.01; // a volley at exactly 60.0 s still leaves (sheet, remaining differences)
let memo: Run | undefined;
const idleRun = (): Run => (memo ??= watchById(ID, 61));

/** Genji's lap: (0, -3.5), (1.6, -3.5), (-1.6, -3.5) and back at 1 tile/s, 6.4 s, from 1.6 s. */
const boss = (t: number): Vector2 => {
  const c = (((t - 1.6) % 6.4) + 6.4) % 6.4;
  return { x: c < 3.2 ? 1.6 - c : c < 4.8 ? -1.6 + (c - 3.2) : c - 4.8, y: -3.5 };
};

test("a lantern phase of 60 s, the finale: Sick, Drought, Pet Stasis and Silenced hold in it and none of them in the phase before", { timeout: SLOW }, () => {
  const state = createSimulation(CONFIG, 20261219, { drill: { phaseIndices: [phaseIndexOf(BEFORE), phaseIndexOf(ID)], loop: false } });
  state.player.positionTiles = { x: -6.5, y: 8 }; // outside the zone, which would run the clock twice as fast
  const keys = ["sick", "drought", "petStasis", "silenced"] as const;
  const before: string[] = [];
  const within: string[] = [];
  let entered = -1;
  let last = 0;
  while (state.phase === "playing" && state.elapsedSeconds < 200) {
    state.player.healthHp = 1e9;
    advanceSimulation(state, STEP, IDLE_INPUT);
    const index = state.enemies.find((enemy) => enemy.archetypeId === "genji-sage")?.phaseIndex;
    const held = keys.filter((key) => hasCondition(state.player, key));
    // A hit can also inflict Silenced (the phase before is hit by shots that do), so the phase before is judged by the conditions its phase sets.
    if (index === phaseIndexOf(BEFORE)) before.push(...state.player.phaseConditions);
    if (index === phaseIndexOf(ID)) {
      if (entered < 0) entered = state.elapsedSeconds;
      if (state.elapsedSeconds - entered > 0.5) within.push(held.join(","));
      last = state.elapsedSeconds - entered;
    }
  }
  expect(before).toEqual([]);
  expect(last).toBeGreaterThan(59);
  expect(within.length).toBeGreaterThan(3000);
  expect(new Set(within)).toEqual(new Set(["sick,drought,petStasis,silenced"]));
});

test("Genji walks (0, -3.5), (1.6, -3.5), (-1.6, -3.5) and back at 1 tile/s, within 0.3 tiles from 3 s on", { timeout: SLOW }, () => {
  expect(idleRun().seconds).toBeGreaterThanOrEqual(60);
  for (const t of [3, 5, 8, 12, 17, 24.3, 27.1, 29.9, 35.7, 37.1, 38.5, 45, 55]) expect(distance(atTime(idleRun().boss, t), boss(t)), `boss at ${t}`).toBeLessThan(0.3);
});

test("the lantern is chased at 3 tiles/s and caught at 1.8 s at (-3.6, 3), then runs (3.6, 3), (0, 3), (-3.6, 3) at 2 tiles/s", { timeout: SLOW }, () => {
  const at = (t: number, x: number, y: number, slack: number) => expect(distance(atTime(idleRun().lantern, t), { x, y }), `lantern at ${t}`).toBeLessThan(slack);
  at(0.6, -0.441, 1.723, 0.25);
  at(1.2, -1.828, 2.808, 0.2);
  at(1.8, -3.6, 3, 0.2);
  at(1.8 + 3.6, 3.6, 3, 0.2);
  at(1.8 + 3.6 + 1.8, 0, 3, 0.2);
  at(1.8 + 3.6 + 3.6, -3.6, 3, 0.2);
  at(1.8 + 7.2 * 7 + 3.6, 3.6, 3, 0.2);
});

test("rows 1 and 2: single drops leave x = -8.5 at y 0 to 6, heading 0; the second stream bends one way twice and then the other way twice", { timeout: SLOW }, () => {
  const west = (volley: { position: Vector2 }[]) => volley.forEach((shot) => expect(Math.abs(shot.position.x + 8.5)).toBeLessThan(0.6));
  const stream1 = volleysOf(idleRun(), "genji-h3-14");
  expectTimes(stream1, [...repeated([0.6], 1.4, LAST), ...repeated([1.4], 1.4, LAST)].sort((a, b) => a - b));
  for (const volley of stream1) {
    expectBearings(volley, [0], 0.01);
    west(volley);
    expect(volley[0]!.position.y).toBeGreaterThan(-0.4);
    expect(volley[0]!.position.y).toBeLessThan(6.4);
  }
  expect(new Set(stream1.map((volley) => Math.round(volley[0]!.position.y))).size).toBeGreaterThanOrEqual(5);
  const straight = volleysOf(idleRun(), "genji-h4-5");
  const mirrored = volleysOf(idleRun(), "genji-h4-5-mirror");
  expectTimes(straight, repeated([0.6, 1.4], 3.6, LAST));
  expectTimes(mirrored, repeated([2.4, 3.2], 3.6, LAST));
  for (const volley of straight) expectBearings(volley, [0], 0.01);
  for (const volley of mirrored) expectBearings(volley, [-39.9802], 0.01);
  for (const volley of [...straight, ...mirrored]) west(volley);
});

test("row 3: 18 shots leave x = -8.5 every 0.4 s, 12 from y -12.5 + b and 6 from 7.5 + b, the open band rising and falling by 1.76; mirrored on every other beat", { timeout: SLOW }, () => {
  const b = [0.375, 0.875, 1.375, 1.76, 1.375, 0.875, 0.375, -0.125, -0.625, -1.125, -1.625, -1.625, -1.125, -0.625, -0.125];
  const volleys = [...volleysOf(idleRun(), "genji-h1-28"), ...volleysOf(idleRun(), "genji-h1-28-mirror")].sort((x, y) => x[0]!.time - y[0]!.time);
  expectTimes(volleys, Array.from({ length: 150 }, (_, k) => 0.4 + 0.4 * k).filter((t) => t < LAST));
  volleys.forEach((volley, k) => {
    expect(volley, `beat ${k}`).toHaveLength(18);
    expectBearings(volley, Array(18).fill(k % 2 === 0 ? 0 : -51.3167), 0.01);
    expect(volley.every((shot) => shot.projectile === (k % 2 === 0 ? "genji-h1-28" : "genji-h1-28-mirror"))).toBe(true);
    if (k >= 30) return;
    const ys = volley.map((shot) => shot.position.y).sort((p, q) => p - q);
    const expected = [...Array.from({ length: 12 }, (_, i) => -12.5 + i), ...Array.from({ length: 6 }, (_, i) => 7.5 + i)].map((v) => v + b[k % 15]!);
    // A mirrored shot has flown up to two steps along a heading 51 degrees north of east.
    ys.forEach((y, i) => expect(Math.abs(y - expected[i]!), `beat ${k} shot ${i}`).toBeLessThan(0.5));
  });
});

test("row 4: four drops fall from the north wall at x of the five sets in turn, 1.41 s apart until 22.5 s, then 1.2 s until 35.6 s, then 1.0 s: 52 drops", { timeout: SLOW }, () => {
  // [x, shot] for each set, as in the sheet.
  const sets: [number, number][][] = [
    [[-6, 29], [0, 28], [1, 27], [4, 28]],
    [[-4, 27], [-3, 28], [1, 27], [6, 28]],
    [[-7, 27], [-5, 28], [3, 29], [5, 28]],
    [[-2, 27], [-1, 28], [3, 29], [6, 27]],
    [[-5, 27], [-2, 28], [2, 29], [7, 29]],
  ];
  const times: number[] = [];
  for (let t = 0; times.length < 52; t += t < 22.5 ? 1.41 : t < 35.6 ? 1.2 : 1.0) times.push(Math.round(t * 100) / 100);
  expect(times.slice(15, 19)).toEqual([21.15, 22.56, 23.76, 24.96]);
  expect(times[51]).toBe(59.76);
  const shots = idleRun().shots.filter((shot) => /^genji-h2-(27|28|29)$/.test(shot.projectile));
  const byTime = new Map<number, typeof shots>();
  for (const shot of shots) byTime.set(shot.time, [...(byTime.get(shot.time) ?? []), shot]);
  const volleys = [...byTime.values()].sort((a, b) => a[0]!.time - b[0]!.time);
  expectTimes(volleys, times);
  volleys.forEach((volley, k) => {
    const expected = sets[k % 5]!;
    expect(volley, `drop ${k}`).toHaveLength(4);
    for (const [x, shot] of expected) {
      const hit = volley.find((s) => s.projectile === `genji-h2-${shot}` && Math.abs(s.position.x - x) < 0.3 && Math.abs(s.position.y + 10) < 0.5 && apart(s.bearing, 90) < 0.01);
      expect(hit, `drop ${k} x ${x} shot ${shot}`).toBeDefined();
    }
  });
});

test("rows 5 and 6: Genji's own circles of 8 (five, from 24.3 s every 2.8 s) and of 9 (from 35.7 s every 1.4 s) leave him on his lap", { timeout: SLOW }, () => {
  const volleys = volleysOf(idleRun(), "genji-g-10");
  const eights = volleys.filter((volley) => volley.length === 8);
  const nines = volleys.filter((volley) => volley.length === 9);
  expect(eights.length + nines.length).toBe(volleys.length);
  expectTimes(eights, [24.3, 27.1, 29.9, 32.7, 35.5]);
  expectTimes(nines, Array.from({ length: 18 }, (_, k) => 35.7 + 1.4 * k).filter((t) => t < LAST));
  for (const volley of eights) expectRandomCircle(volley, 8, 0, 45, 12);
  for (const volley of nines) expectRandomCircle(volley, 9, 0, 40, 12);
  // Check values: 24.3 (-1.3, -3.5), 27.1 (1.5, -3.5), 29.9 (-1.1, -3.5); 35.7 (-0.5, -3.5), 37.1 (-1.3, -3.5), 38.5 (0.1, -3.5).
  [[eights[0]!, -1.3], [eights[1]!, 1.5], [eights[2]!, -1.1], [nines[0]!, -0.5], [nines[1]!, -1.3], [nines[2]!, 0.1]].forEach(([volley, x]) => {
    for (const shot of volley as (typeof eights)[number]) expect(distance(shot.position, { x: x as number, y: -3.5 }), `at ${shot.time}`).toBeLessThan(0.6);
  });
});

test("row 7: four-shot fans from five arms 72 apart leave Genji at nine times with gaps of 17, 16 and 15 degrees", { timeout: SLOW }, () => {
  const volleys = volleysOf(idleRun(), "genji-g-9");
  expectTimes(volleys, [14.3, 17.3, 20.3, 25.7, 28.5, 31.4, 34.1, 37.0, 39.8]);
  volleys.forEach((volley, k) => {
    const gap = k < 3 ? 17 : k < 7 ? 16 : 15;
    expectBearings(volley, [0, 1, 2, 3, 4].flatMap((arm) => [0, 1, 2, 3].map((i) => 12 + gap * i + 72 * arm)), 0.01);
    const where = boss(volley[0]!.time);
    for (const shot of volley) expect(distance(shot.position, where), `at ${shot.time}`).toBeLessThan(0.6);
  });
  // Check values: 14.3 (1.5, -3.5): 12, 29, 46, 63; 17.3 (-1.3, -3.5); 20.3 (1.1, -3.5).
  expect(distance(volleys[0]![0]!.position, { x: 1.5, y: -3.5 })).toBeLessThan(0.5);
  expect(distance(volleys[1]![0]!.position, { x: -1.3, y: -3.5 })).toBeLessThan(0.5);
  expect(distance(volleys[2]![0]!.position, { x: 1.1, y: -3.5 })).toBeLessThan(0.5);
});

test("row 8 is left out: nothing of the pet-stasis helper is fired", { timeout: SLOW }, () => {
  expect(idleRun().shots.filter((shot) => shot.projectile.startsWith("genji-hd-"))).toEqual([]);
});
