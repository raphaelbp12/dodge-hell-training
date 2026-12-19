import { expect, test } from "vitest";
import { IDLE_INPUT } from "./test-support";
import { apart, bossAt, CONFIG, distance, fight, polar, SLOW, volleyAt, wrap, type Run, type State } from "./kaguya-test-support";

// Chorus of Thundering Drums against its sheet, docs/exalted-sanctum/sheets/kaguya.md. The numbers are the sheet's,
// typed here and not read from our data. Run as a drill of the phase (found by its id), 61 s alone in a far corner.
const PHASE = CONFIG.archetypes["kaguya-drummer"]!.phases.findIndex((phase) => phase.id === "phase-3-chorus-of-thundering-drums");
/** A drill still opens with phase 1's helpers (see phase 2's test); this phase is checked without them. */
const withoutPhaseOne = (state: State) => {
  state.enemies = state.enemies.filter((enemy) => !/^kaguya-(centre-1|wall-.)$/.test(enemy.archetypeId) && !(enemy.archetypeId === "kaguya-lantern" && enemy.phaseIndex < PHASE));
  return IDLE_INPUT;
};
let memo: Run | undefined;
const run = (): Run => (memo ??= fight({ phase: PHASE, seconds: 61, input: withoutPhaseOne }));
/** Her helpers are born one step before the script's tick, so their rows come up to 0.011 s before the sheet's times. */
const EARLY = 0.02;
const at = (shots: ReturnType<typeof volleyAt>, place: { x: number; y: number }, tiles = 0.1) => shots.filter((shot) => distance(shot.position, place) <= tiles);

test("the phase is found by its id and clears after 60 s; she circles at radius 0.49, 45.9 degrees a second counter-clockwise", { timeout: SLOW }, () => {
  expect(PHASE).toBeGreaterThanOrEqual(0);
  expect(run().end).toBe("cleared");
  expect(run().seconds).toBeCloseTo(60, 1);
  for (const time of [0.5, 5, 30, 55]) expect(distance(bossAt(run(), time), polar(0.49, -45.9 * time)), `boss at ${time}`).toBeLessThan(0.1);
});

test("the lantern goes to (2.79, -2.27) at 3 tiles a second, then circles at radius 3.6, 29.1 degrees a second clockwise, from -74 degrees", { timeout: SLOW }, () => {
  const at1 = (time: number) => run().lantern[Math.round(time / CONFIG.simulation.fixedStepSeconds) - 1]!;
  expect(distance(at1(1.2), { x: 2.79, y: -2.27 })).toBeLessThan(0.1);
  for (const time of [1.54, 5, 20, 40, 58]) expect(distance(at1(time), polar(3.6, -74 + 29.1 * time)), `lantern at ${time}`).toBeLessThan(0.1);
});

test("3.1: eight shots from her place, four arms of a pair 10 degrees apart, every 2 s from 1.6", { timeout: SLOW }, () => {
  for (const time of [1.6, 3.6, 5.6, 21.6]) {
    const volley = volleyAt(run(), "kaguya-k-30", time);
    expect(volley, `at ${time}`).toHaveLength(8);
    expect(distance(volley[0]!.position, bossAt(run(), time)), `from her at ${time}`).toBeLessThan(0.1);
    const sorted = volley.map((shot) => shot.bearing).sort((a, b) => a - b);
    // Four pairs 10 degrees apart, 90 degrees from pair to pair.
    const pairs = volley.filter((shot) => volley.some((other) => apart(other.bearing, shot.bearing - 10) < 0.6));
    expect(pairs, `pairs at ${time}`).toHaveLength(4);
    for (const shot of pairs) expect(volley.some((other) => apart(other.bearing, shot.bearing + 90) < 0.6 || apart(other.bearing, shot.bearing - 90) < 0.6)).toBe(true);
    expect(sorted).toHaveLength(8);
  }
  expect(volleyAt(run(), "kaguya-k-30", 2.6)).toHaveLength(0);
});

/** The set's drum angle b: the warnings at 0.12 s stand on radius 11.5 at b + 120 i and fly at 150 degrees less. */
function drums(setStart: number) {
  const warnings = at(volleyAt(run(), "kaguya-ha-31", setStart + 0.12 - EARLY), { x: 0, y: 0 }, 12);
  expect(warnings.length).toBeGreaterThanOrEqual(3);
  const near = warnings.filter((shot) => Math.abs(Math.hypot(shot.position.x, shot.position.y) - 11.5) < 0.1);
  expect(near).toHaveLength(3);
  const b = wrap((Math.atan2(near[0]!.position.y, near[0]!.position.x) * 180) / Math.PI);
  for (const shot of near) {
    const bearing = (Math.atan2(shot.position.y, shot.position.x) * 180) / Math.PI;
    expect(apart(shot.bearing, bearing - 150)).toBeLessThan(0.6);
  }
  return b;
}

test("3.3 to 3.10: the first set of three drums at radius 10, 120 degrees apart, at a multiple of 20 degrees; its warnings, bolts, rails, singles and pairs", { timeout: SLOW }, () => {
  const b = drums(0);
  expect(Math.min(wrap(b) % 20, 20 - (wrap(b) % 20)), "a multiple of 20").toBeLessThan(0.7);
  const from = (radius: number, i = 0) => polar(radius, b + 120 * i);
  const heading = (i: number, extra = 0) => b + 120 * i - 150 + extra;
  const slot = (id: string, time: number, radius: number) => {
    const volley = volleyAt(run(), id, time - EARLY);
    for (const i of [0, 1, 2]) {
      const found = at(volley, from(radius, i), 0.15);
      expect(found, `${id} at ${time}, ${radius}, drum ${i}`).toHaveLength(1);
      expect(apart(found[0]!.bearing, heading(i)), `${id} heading`).toBeLessThan(0.7);
    }
  };
  // 3.3 and 3.4: warnings at 0.12 and 1.70 from radius 11.5 and 20.5; at 0.89 and 2.50 from 16 and 25.
  for (const [time, radii] of [[0.12, [11.5, 20.5]], [1.7, [11.5, 20.5]], [0.89, [16, 25]], [2.5, [16, 25]]] as const) for (const r of radii) slot("kaguya-ha-31", time, r);
  // 3.5 and 3.6: bolts every 0.6 s from 3.06 and 3.26. 3.7 and 3.8: rails every 0.8 s from 3.06 and 3.46.
  for (const time of [3.06, 3.66, 4.26]) slot("kaguya-ha-28", time, 11.5);
  for (const time of [3.26, 3.86, 4.46]) slot("kaguya-ha-29", time, 13);
  for (const time of [3.06, 3.86, 4.66]) for (const r of [14.5, 17.5, 20.5, 23.5]) slot("kaguya-ha-30", time, r);
  for (const time of [3.46, 4.26, 5.06]) for (const r of [16, 19, 22, 25]) slot("kaguya-ha-30", time, r);
  // 3.9: a single from each drum at 0.26, 4.26, 8.26 from radius 10, away from the centre, 180 degrees plus up to 30 either way.
  for (const time of [0.26, 4.26, 8.26]) {
    const volley = volleyAt(run(), "kaguya-ha-37", time - EARLY);
    expect(volley).toHaveLength(3);
    for (const i of [0, 1, 2]) {
      const found = at(volley, from(10, i), 0.15);
      expect(found).toHaveLength(1);
      expect(apart(found[0]!.bearing, b + 120 * i + 180), "within 30 of away").toBeLessThan(30.7);
    }
  }
  // 3.10: pairs at 2.26, 6.26, 10.26 at b + 165 and b + 195 (the sheet adds a random 8 degrees we drop).
  for (const time of [2.26, 6.26, 10.26]) {
    const volley = volleyAt(run(), "kaguya-ha-37", time - EARLY);
    expect(volley).toHaveLength(6);
    for (const i of [0, 1, 2]) {
      const found = at(volley, from(10, i), 0.15);
      expect(found.map((shot) => Math.round(wrap(shot.bearing - b - 120 * i))).sort((x, y) => x - y)).toEqual([165, 195]);
    }
  }
});

test("3.3: a new set of drums at 15.16, 30.26 and 45.36 s, the old one gone", { timeout: SLOW }, () => {
  for (const time of [15.22, 30.32, 45.42]) expect(volleyAt(run(), "kaguya-ha-31", time - EARLY).length, `set at ${time}`).toBe(6);
  // The old set stops when it is replaced: its bolts (every 0.6 s from 3.0) do not go on past 15.1 s into the new set's first 3 s.
  expect(run().shots.filter((shot) => shot.projectile === "kaguya-ha-28" && shot.time > 15.2 && shot.time < 18.0)).toHaveLength(0);
});

test("3.11: a ring of 18 shots from the helper circle (radius 8, 19.3 degrees a second clockwise from 7.45 s), every 1.6 s from 9.3, 150.88 degrees on", { timeout: SLOW }, () => {
  const ring = (time: number) => run().shots.filter((shot) => shot.projectile === "kaguya-hb-10" && shot.time >= time - 1e-9 && shot.time <= time + 0.06);
  // Beat 0 at 9.3 from (6.5, 4.67): first shot at 41.7 to 46.7 degrees, 20 degrees apart. Beat 1 at 10.9 from (-7.95, -0.92): 192.6 to 197.6. Beat 2 at 12.5 from (7.39, -3.07): 343.5 to 348.5.
  for (const [time, place, low] of [[9.3, { x: 6.5, y: 4.67 }, 41.7], [10.9, { x: -7.95, y: -0.92 }, 192.6], [12.5, { x: 7.39, y: -3.07 }, 343.5]] as const) {
    const first = at(ring(time), place, 0.1);
    expect(first.length, `ring at ${time}`).toBeGreaterThanOrEqual(18);
    const offsets = first.slice(0, 18).map((shot) => wrap(shot.bearing - low) % 20);
    const spread = Math.max(...offsets.map((o) => (o > 19.5 ? o - 20 : o))) - Math.min(...offsets.map((o) => (o > 19.5 ? o - 20 : o)));
    expect(spread, `20 degrees apart at ${time}`).toBeLessThan(0.6);
    expect(wrap(first[0]!.bearing - low) % 20 < 5.3 || wrap(first[0]!.bearing - low) % 20 > 19.7, "the first shot is 6 to 11 degrees past the helper").toBe(true);
  }
  // 32 beats in all, the last at 58.9 s.
  const beats = new Set(run().shots.filter((shot) => shot.projectile === "kaguya-hb-10").map((shot) => shot.time.toFixed(1)));
  expect(beats.has("58.9")).toBe(true);
});

test("3.12: the written second rings come from another helper of the circle, at 11 of the 32 beats", { timeout: SLOW }, () => {
  // Beats 2 and 4 take the next and the one after: beat 2 at 12.5, helper (2 + 1) mod 3 = 0 at 19.3 x 5.05 = 97.47 degrees.
  const extra = (time: number) => run().shots.filter((shot) => shot.projectile === "kaguya-hb-10" && shot.time >= time - 1e-9 && shot.time <= time + 0.06 && distance(shot.position, polar(8, 97.465)) < 0.1);
  expect(extra(12.5).length).toBeGreaterThanOrEqual(18);
  const beats = new Map<string, number>();
  for (const shot of run().shots.filter((s) => s.projectile === "kaguya-hb-10")) beats.set(shot.time.toFixed(2), (beats.get(shot.time.toFixed(2)) ?? 0) + 1);
  expect([...beats.values()].filter((count) => count === 36)).toHaveLength(11);
});
