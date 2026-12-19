import { expect, test } from "vitest";
import { IDLE_INPUT } from "./test-support";
import { bossAt, CONFIG, distance, expectVolley, fight, headings, polar, SLOW, volleyAt, wrap, type Run, type State } from "./kaguya-test-support";

// Lightning Rod, variant "orbit", against its sheet, docs/exalted-sanctum/sheets/kaguya.md. The numbers are the sheet's,
// typed here and not read from our data. Run as a drill of the phase (found by its id), 47 s alone in a far corner.
const PHASE = CONFIG.archetypes["kaguya-drummer"]!.phases.findIndex((phase) => phase.id === "phase-4-lightning-rod");
/** A drill still opens with phase 1's helpers (see phase 2's test); this phase is checked without them. */
const withoutPhaseOne = (state: State) => {
  state.enemies = state.enemies.filter((enemy) => !/^kaguya-(centre-1|wall-.)$/.test(enemy.archetypeId) && !(enemy.archetypeId === "kaguya-lantern" && enemy.phaseIndex < PHASE));
  return IDLE_INPUT;
};
let memo: Run | undefined;
const run = (): Run => (memo ??= fight({ phase: PHASE, seconds: 47, input: withoutPhaseOne }));
/** The sheet's times are the helper's own; ours leave one step (0.017 s) after them at most. */
const EARLY = 0.02;
const volley = (id: string, time: number) => volleyAt(run(), id, time - EARLY);
const pinwheel = (radius: number, back = false) =>
  back
    ? [{ x: 0, y: -radius, bearing: 0 }, { x: radius, y: 0, bearing: 90 }, { x: 0, y: radius, bearing: 180 }, { x: -radius, y: 0, bearing: 270 }]
    : [{ x: 0, y: radius, bearing: 0 }, { x: -radius, y: 0, bearing: 90 }, { x: 0, y: -radius, bearing: 180 }, { x: radius, y: 0, bearing: 270 }];
const check = (id: string, time: number, expected: { x?: number; y?: number; bearing?: number }[], tiles = 0.05) =>
  expectVolley({ ...run(), shots: run().shots.map((shot) => ({ ...shot, time: shot.time + EARLY })) }, id, time, expected, { tiles });

test("the phase is found by its id, clears after 46.4 s, and she walks to the centre", { timeout: SLOW }, () => {
  expect(PHASE).toBeGreaterThanOrEqual(0);
  expect(run().end).toBe("cleared");
  expect(run().seconds).toBeCloseTo(46.4, 1);
  expect(distance(bossAt(run(), 1), { x: 0, y: 0 })).toBeLessThan(0.1);
});

test("4.1 to 4.4: four pinwheels, forward at radius 11 from 0.03, backward at 10 from 1.03, forward at 9 from 2.04, backward at 8 from 3.25, every 0.2 s", { timeout: SLOW }, () => {
  for (const time of [0.03, 0.23, 0.43]) check("kaguya-h4-0", time, pinwheel(11));
  for (const time of [1.03, 1.23, 1.43]) check("kaguya-h3-4", time, pinwheel(10, true));
  for (const time of [2.04, 2.24, 2.44]) check("kaguya-h2-13", time, pinwheel(9));
  for (const time of [3.25, 3.45, 3.65]) check("kaguya-k-8", time, pinwheel(8, true));
  expect(volley("kaguya-h2-13", 1.83)).toHaveLength(0);
});

test("4.5: three bolts from the centre, 270, 30, 150 at 3.25; 330, 90, 210 at 5.06; 300, 60, 180 at 6.47", { timeout: SLOW }, () => {
  for (const [time, first] of [[3.25, 270], [5.06, 330], [6.47, 300]] as const) check("kaguya-k-4", time, headings([first, first + 120, first + 240]), 0.05);
  for (const shot of volley("kaguya-k-4", 3.25)) expect(distance(shot.position, { x: 0, y: 0 })).toBeLessThan(0.05);
});

test("4.6 and 4.7: the three helpers turning in at radius 7.4 and out at radius 7.5, 8.5 and 9.5", { timeout: SLOW }, () => {
  check("kaguya-h1-13", 4.86, [{ x: 6.77, y: -2.98, bearing: 156.3 }, { x: -0.81, y: 7.36, bearing: 276.3 }, { x: -5.97, y: -4.38, bearing: 36.3 }], 0.06);
  check("kaguya-h1-13", 6.67, [{ x: 2.08, y: -7.1, bearing: 106.3 }, { bearing: 226.3 }, { bearing: 346.3 }], 0.06);
  check("kaguya-h1-13", 8.48, [{ x: -4.1, y: -6.16, bearing: 56.3 }, { bearing: 176.3 }, { bearing: 296.3 }], 0.06);
  // 6.67: b = 298.5, 58.5, 178.5; the first at radius 7.5, 8.5 and 9.5 from (3.58, -6.59), (4.05, -7.47), (4.53, -8.35), at 83.5 (145 - 61.5) and 153.5.
  const out = volley("kaguya-h1-6", 6.67);
  expect(out).toHaveLength(18);
  for (const [x, y] of [[3.58, -6.59], [4.05, -7.47], [4.53, -8.35]] as const) {
    // The ring turns 27.6 degrees a second, so a step's lateness is 0.46 degrees.
    const found = out.filter((shot) => distance(shot.position, { x, y }) < 0.1).map((shot) => shot.bearing).sort((a, b) => a - b);
    expect(found, `from (${x}, ${y})`).toHaveLength(2);
    expect(Math.abs(found[0]! - 83.5), "83.5").toBeLessThan(0.6);
    expect(Math.abs(found[1]! - 153.5), "153.5").toBeLessThan(0.6);
  }
  // 10.27 and 13.87: b = 37.9 and 137.2, 120 on.
  for (const [time, b] of [[10.27, 37.9], [13.87, 137.2]] as const) {
    const found = volley("kaguya-h1-6", time).filter((shot) => distance(shot.position, polar(7.5, b)) < 0.1);
    expect(found, `7.5 at ${time}`).toHaveLength(2);
  }
});

test("4.8 to 4.11: three helpers on radius 12 turning 28.65 degrees a second; four standing shots and a warning to each side, from 6.65 s every 2.017 s", { timeout: SLOW }, () => {
  // 6.65: (12, 0) at 155 and 205, (-6, 10.39) at 275 and 325, (-6, -10.39) at 35 and 85, for each of HA-4 to HA-7 (155) and HA-8 to HA-11 (205).
  const places = [{ x: 12, y: 0 }, { x: -6, y: 10.39 }, { x: -6, y: -10.39 }];
  for (const id of ["kaguya-ha-4", "kaguya-ha-5", "kaguya-ha-6", "kaguya-ha-7"]) check(id, 6.65, [{ ...places[0]!, bearing: 155 }, { ...places[1]!, bearing: 275 }, { ...places[2]!, bearing: 35 }]);
  for (const id of ["kaguya-ha-8", "kaguya-ha-9", "kaguya-ha-10", "kaguya-ha-11"]) check(id, 6.65, [{ ...places[0]!, bearing: 205 }, { ...places[1]!, bearing: 325 }, { ...places[2]!, bearing: 85 }]);
  // 8.667: b = 57.8 from (6.40, 10.15); 10.684: b = 115.6 from (-5.18, 10.82). The first helper is the one at 0 degrees at 6.65.
  const later = (time: number, b: number) => volley("kaguya-ha-4", time).filter((shot) => distance(shot.position, polar(12, b)) < 0.15);
  expect(later(8.667, 57.8)).toHaveLength(1);
  expect(later(10.684, 115.6)).toHaveLength(1);
  // The warnings: the first part from (12, 0) at 155 and at 205 (to (6.6, 2.5) and (6.6, -2.5)), and the second 0.35 s later from radius 7.04.
  const left = volley("kaguya-ha-20", 6.65).find((shot) => distance(shot.position, places[0]!) < 0.05);
  const right = volley("kaguya-ha-17", 6.65).find((shot) => distance(shot.position, places[0]!) < 0.05);
  expect(left?.bearing).toBeCloseTo(155, 0);
  expect(right?.bearing).toBeCloseTo(205, 0);
  const afterLeft = volley("kaguya-ha-20", 7.0).filter((shot) => Math.abs(Math.hypot(shot.position.x, shot.position.y) - 7.04) < 0.05);
  expect(afterLeft).toHaveLength(3);
  // The first part ends at (6.6, 2.5) for b = 0 after 6 tiles; the second starts there (radius 7.04), 6.6 / 2.5 being 7.06 from the centre.
  expect(distance(afterLeft.find((shot) => distance(shot.position, { x: 6.6, y: 2.5 }) < 0.3)?.position ?? { x: 99, y: 99 }, { x: 6.6, y: 2.5 })).toBeLessThan(0.3);
  expect(wrap(afterLeft[0]!.bearing)).toBeGreaterThan(0);
});

test("the variants 'own' and 'marks' are not here: no rod ball HB-3 or HB-4 and no mark", { timeout: SLOW }, () => {
  expect(run().shots.filter((shot) => /kaguya-(hb-3|hb-4|mark)$/.test(shot.projectile))).toHaveLength(0);
});
