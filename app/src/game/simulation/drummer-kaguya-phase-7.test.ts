import { expect, test } from "vitest";
import type { BulletSpec } from "../config/encounter/types";
import { apart, CONFIG, distance, expectVolley, polar, SLOW, volleyAt, wrap } from "./kaguya-test-support";
import { fightIds, type RunB } from "./kaguya-b-test-support";

// Light within the Storm (phase 7, the finale) against its sheet, docs/exalted-sanctum/sheets/kaguya.md. The numbers are
// the sheet's, typed here and not read from our data. Run as a drill of the phase, 60 s alone in a far corner.
const PHASE = "phase-7-light-within-the-storm";
const BEFORE = "phase-6-unfaltering-drums";
let memo: RunB | undefined;
const run = (): RunB => (memo ??= fightIds({ phases: [PHASE], seconds: 61 }));
const at = (list: { x: number; y: number }[], time: number) => list[Math.round(time / CONFIG.simulation.fixedStepSeconds) - 1]!;
const times = (projectile: string) => [...new Set(run().shots.filter((shot) => shot.projectile === projectile).map((shot) => Math.floor(shot.time * 1e4) / 1e4))];
const TILTS = [-20, -10, 0, 10, 20];
const ROUGH = { tiles: 0.15, degrees: 1.2 };

test("the finale clears after 60 s of the survive clock, with the script's four auras (Sick, Drought, Pet Stasis, Silenced)", { timeout: SLOW }, () => {
  const phase = CONFIG.archetypes["kaguya-drummer"]!.phases.find((entry) => entry.id === PHASE)!;
  expect(phase.exitAfterClockSeconds).toBe(60);
  expect([...(phase.playerConditions ?? [])].sort()).toEqual(["drought", "petStasis", "sick", "silenced"]);
  expect(run().end).toBe("cleared");
  expect(run().seconds).toBeCloseTo(60, 1);
});

test("Sick, Drought, Pet Stasis and Silenced hold in the finale and not in the phase before it, nor in the rest between", { timeout: SLOW }, () => {
  const both = fightIds({ phases: [BEFORE, PHASE], seconds: 57, sample: [30, 46, 49, 56] });
  const keys = (time: number) => both.conditions.find((entry) => entry.time === time)!.keys.sort();
  expect(keys(30)).toEqual([]); // Unfaltering Drums
  expect(keys(46)).toEqual([]);
  expect(keys(49)).toEqual([]); // the rest of 5.2 s
  expect(keys(56)).toEqual(["drought", "petStasis", "sick", "silenced"]); // Light within the Storm, started at 51.6 s
});

test("she walks the triangle (2.2, -1.2), (0, 2.5), (-2.2, -1.2) at 2.2 tiles a second, and the lantern circles radius 5.3 counter-clockwise at 5.4 degrees a second from 90", { timeout: SLOW }, () => {
  for (const [time, x, y] of [[1.9, 2.2, -1.2], [3.9, 0, 2.5], [5.8, -2.2, -1.2], [7.9, 2.2, -1.2], [25.7, 2.2, -1.2]] as const) {
    // The sheet's legs are 2.0, 1.957 and 1.957 s; ours 1.995, 1.945 and 1.962 s, from the centre at first.
    expect(distance(at(run().boss, time), { x, y }), `boss at ${time}`).toBeLessThan(0.7);
  }
  for (const time of [3, 10, 30, 55]) expect(distance(at(run().lantern as { x: number; y: number }[], time), polar(5.3, 90 - 5.4 * time)), `lantern at ${time}`).toBeLessThan(0.35);
});

test("7.1 and 7.2: four helpers on radius 12 turning at 28.8 degrees a second fire two shots at 155 and 205 degrees from 0 s every 3.2 s, then three from 12.6 s, each helper tilted by -20 to 20", { timeout: SLOW }, () => {
  const helperVolley = (time: number, count: number, offsets: number[]) => {
    const volley = volleyAt(run(), "kaguya-h4-8", time);
    expect(volley, `at ${time}`).toHaveLength(4 * count);
    for (let i = 0; i < 4; i++) {
      const b = 90 + 90 * i + 28.8 * time;
      const place = polar(12, b);
      const mine = volley.filter((shot) => distance(shot.position, place) < ROUGH.tiles);
      expect(mine, `helper ${i} at ${time}`).toHaveLength(count);
      // One tilt for the helper, one of five: every shot is its offset from b + 180 plus that tilt.
      const tilt = TILTS.find((candidate) => mine.every((shot) => offsets.some((offset) => apart(shot.bearing, b + 180 + offset + candidate) < ROUGH.degrees)));
      expect(tilt, `tilt of helper ${i} at ${time}`).toBeDefined();
      for (const offset of offsets) expect(mine.some((shot) => apart(shot.bearing, b + 180 + offset + tilt!) < ROUGH.degrees)).toBe(true);
    }
  };
  for (const time of [0, 3.2, 6.4, 9.6]) helperVolley(time, 2, [-25, 25]);
  for (const time of [12.6, 15.4, 18.2, 57.6]) helperVolley(time, 3, [-50, 0, 50]);
  // 0: (0, 12) at 245 and 295; 3.2: (-11.99, -0.45) at 337.2 and 27.2 (each plus a tilt).
  expect(volleyAt(run(), "kaguya-h4-8", 3.2).some((shot) => distance(shot.position, { x: -11.99, y: -0.45 }) < 0.15)).toBe(true);
  expect(times("kaguya-h4-8")).toHaveLength(4 + 19);
  expect(volleyAt(run(), "kaguya-h4-8", 11)).toHaveLength(0);
});

test("7.3 to 7.5: pinwheels of radius 9, 10 (backward) and 11, every 0.2 s from the start", { timeout: SLOW }, () => {
  const forward = (r: number) => [{ x: 0, y: r, bearing: 0 }, { x: -r, y: 0, bearing: 90 }, { x: 0, y: -r, bearing: 180 }, { x: r, y: 0, bearing: 270 }];
  const backward = (r: number) => [{ x: 0, y: -r, bearing: 0 }, { x: r, y: 0, bearing: 90 }, { x: 0, y: r, bearing: 180 }, { x: -r, y: 0, bearing: 270 }];
  for (const time of [0.2, 0.4, 0.6]) {
    expectVolley(run(), "kaguya-h2-13", time, forward(9));
    expectVolley(run(), "kaguya-h3-4", time, backward(10));
    expectVolley(run(), "kaguya-h4-0", time, forward(11));
  }
});

test("7.7: her warning stands at her place for 1.2 s, pointing north, at 2.2 s and every 4 s (15 of them)", { timeout: SLOW }, () => {
  for (const [time, x, y] of [[2.2, 1.98, -0.82], [6.2, -1.57, -1.2], [10.2, -0.37, 1.88]] as const) expectVolley(run(), "kaguya-k-29", time, [{ x, y, bearing: 270 }], { tiles: 0.1 });
  expect(times("kaguya-k-29")).toHaveLength(15);
});

test("7.8 to 7.13: circles of 12 shots 30 degrees apart from (-2.2, -1.2), (2.2, -1.2) and (0, 2.5) at the sheet's times", { timeout: SLOW }, () => {
  const rings: [{ x: number; y: number }, number[]][] = [
    [{ x: -2.2, y: -1.2 }, [15.3, 16.1, 27.3, 28.1, 28.9, 39.3, 40.1, 40.9, 51.3, 52.1, 52.9]],
    [{ x: 2.2, y: -1.2 }, [19.3, 20.1, 31.3, 32.1, 32.9, 43.3, 44.1, 44.9, 55.3, 56.1, 56.9]],
    [{ x: 0, y: 2.5 }, [13, 14, 23.3, 24.3, 35.3, 36.1, 36.9]],
  ];
  const all = run().shots.filter((shot) => shot.projectile === "kaguya-ha-39");
  expect(all).toHaveLength(12 * (11 + 11 + 7));
  for (const [from, list] of rings) {
    const mine = all.filter((shot) => distance(shot.position, from) < 0.05);
    expect(mine).toHaveLength(12 * list.length);
    for (const time of list) {
      const volley = mine.filter((shot) => shot.time >= time - 1e-9 && shot.time <= time + 0.06);
      expect(volley, `from ${JSON.stringify(from)} at ${time}`).toHaveLength(12);
      for (const shot of volley) expect(apart(wrap(shot.bearing - volley[0]!.bearing), 30 * Math.round(wrap(shot.bearing - volley[0]!.bearing) / 30)) < 0.6 || apart(shot.bearing, volley[0]!.bearing) < 0.6).toBe(true);
    }
  }
});

test("7.14 and 7.15: bolts every 4 s from 2.2 s, the third a cross: rings of four strikes close in, each strike fires four warnings and four lightning shots 0.6, 0.8, 1.0 and 1.2 s later", { timeout: SLOW }, () => {
  // Bolt 1 is a plus at 2.2 s: warnings 3.0 from radius 12.9, 3.4 from 8.6, 3.8 from 4.3, 4.2 from the centre; lightning 3.6 to 4.2 from 12.9.
  const warnings = (time: number) => volleyAt(run(), "kaguya-h3-20", time);
  const centre = (shots: { position: { x: number; y: number } }[]) => ({ x: shots.reduce((sum, shot) => sum + shot.position.x, 0) / shots.length, y: shots.reduce((sum, shot) => sum + shot.position.y, 0) / shots.length });
  const first = warnings(3.0);
  expect(first).toHaveLength(16);
  const c = centre(first);
  expect(Math.hypot(c.x, c.y)).toBeLessThan(5); // a bolt's centre lies within 0.4 of the fight's or at 4.7 tiles
  for (const shot of first) {
    expect(distance(shot.position, c)).toBeCloseTo(12.9, 1);
    expect([45, 135, 225, 315].some((want) => apart(shot.bearing, want) < 0.6)).toBe(true);
  }
  const arms = first.filter((shot) => apart(shot.bearing, 45) < 0.6);
  expect(arms).toHaveLength(4);
  for (const [time, count] of [[3.4, 16], [3.8, 16], [4.2, 4]] as const) expect(warnings(time), `warnings at ${time}`).toHaveLength(count);
  for (const [time, count] of [[3.6, 16], [3.8, 16], [4.0, 32]] as const) expect(volleyAt(run(), "kaguya-h2-31", time), `lightning at ${time}`).toHaveLength(count);
  // Bolt 3 (a cross) at 10.2 s: warnings 10.6 from (+-12.16, +-12.16) heading 0, 90, 180 and 270.
  const cross = warnings(10.6);
  expect(cross).toHaveLength(16);
  for (const shot of cross) expect([0, 90, 180, 270].some((want) => apart(shot.bearing, want) < 0.6)).toBe(true);
  const cc = centre(cross);
  expect(cross.filter((shot) => distance(shot.position, { x: cc.x + 12.16, y: cc.y + 12.16 }) < 0.1)).toHaveLength(4);
  // Bolt 2 (a plus, 6.2 s) warns first at 7.0 s; bolt 4 (a plus, 14.2 s) at 15.0 s.
  expect(warnings(7.0)).toHaveLength(16);
  expect(warnings(15.0)).toHaveLength(16);
});

test("the hit rule is on every shot of the phase", () => {
  for (const id of ["kaguya-h4-8", "kaguya-h2-13", "kaguya-h3-4", "kaguya-h4-0", "kaguya-ha-39", "kaguya-h2-31"]) expect((CONFIG.projectiles[id] as BulletSpec).hitSquareHalfTiles, id).toBe(0.5);
});
