import { expect, test } from "vitest";
import type { BulletSpec } from "../config/encounter/types";
import { apart, CONFIG, distance, expectVolley, polar, SLOW, volleyAt } from "./kaguya-test-support";
import { fightIds, type RunB } from "./kaguya-b-test-support";

// Sonic Projection (phase 5, variant "own") against its sheet, docs/exalted-sanctum/sheets/kaguya.md. The numbers are
// the sheet's, typed here and not read from our data. Run as a drill of the phase, 46.4 s alone in a far corner.
const PHASE = "phase-5-sonic-projection";
let memo: RunB | undefined;
const run = (): RunB => (memo ??= fightIds({ phases: [PHASE], seconds: 47 }));
const bossAt = (time: number) => run().boss[Math.round(time / CONFIG.simulation.fixedStepSeconds) - 1]!;
const times = (projectile: string) => [...new Set(run().shots.filter((shot) => shot.projectile === projectile).map((shot) => Math.floor(shot.time * 1e4) / 1e4))];

test("the phase clears after 46.4 s of the survive clock, and a sword on her runs it twice as fast", { timeout: SLOW }, () => {
  const phase = CONFIG.archetypes["kaguya-drummer"]!.phases.find((entry) => entry.id === PHASE)!;
  expect(phase.exitAfterClockSeconds).toBe(46.4);
  expect(phase.strikeClockMultiplier).toBe(2);
  expect(run().end).toBe("cleared");
  expect(run().seconds).toBeCloseTo(46.4, 1);
});

test("she joins her circle at 0.5 s, at (2.31, -0.64), then circles counter-clockwise at 31 degrees a second on radius 2.4", { timeout: SLOW }, () => {
  expect(distance(bossAt(0.5), { x: 2.31, y: -0.64 })).toBeLessThan(0.1);
  for (const time of [1.22, 2.63, 4.04, 10, 30, 45]) expect(distance(bossAt(time), polar(2.4, -31 * time)), `boss at ${time}`).toBeLessThan(0.1);
});

test("5.1 and 5.2: balls from four places at once, east from x -8 and west from x 8, every 0.4 s from 0.4 s", { timeout: SLOW }, () => {
  const east = [-10, -8, 7, 9].map((y) => ({ x: -8, y, bearing: 0 }));
  const west = [-9, -7, 8, 10].map((y) => ({ x: 8, y, bearing: 180 }));
  for (const time of [0.4, 0.8, 1.2]) {
    expectVolley(run(), "kaguya-h2-12", time, east, { tiles: 0.1 });
    expectVolley(run(), "kaguya-h3-3", time, west, { tiles: 0.1 });
  }
  expect(volleyAt(run(), "kaguya-h2-12", 0.2)).toHaveLength(0);
});

test("5.3: 33 volleys of her rings from 1.22 s every 1.41 s, from where she stands, 11 of each of the three kinds, written in an order", { timeout: SLOW }, () => {
  const kinds = [["kaguya-k-6", 10], ["kaguya-k-7", 9], ["kaguya-k-5", 12]] as const;
  const all = kinds.flatMap(([id]) => times(id)).sort((a, b) => a - b);
  expect(all).toHaveLength(33);
  all.forEach((time, v) => expect(time).toBeCloseTo(1.22 + 1.41 * v, 1));
  for (const [id, arms] of kinds) {
    expect(times(id)).toHaveLength(11);
    for (const time of times(id).slice(0, 3)) {
      const volley = volleyAt(run(), id, time);
      expect(volley, `${id} at ${time}`).toHaveLength(arms);
      const first = volley[0]!;
      expect(distance(first.position, bossAt(time)), `${id} at ${time}`).toBeLessThan(0.2);
      for (const shot of volley) expect(apart(shot.bearing - first.bearing, 360 / arms * Math.round((shot.bearing - first.bearing) / (360 / arms)))).toBeLessThan(0.6);
    }
  }
  // The first volley is 1.22 s from (1.90, -1.47); the second 2.63 s from (0.35, -2.37); the third 4.04 s from (-1.38, -1.96).
  for (const [time, x, y] of [[1.22, 1.9, -1.47], [2.63, 0.35, -2.37], [4.04, -1.38, -1.96]] as const)
    expect(distance(bossAt(time), { x, y })).toBeLessThan(0.1);
});

test("5.4 to 5.6: a hex every 3.42 s from 2.37 s, six shots in from radius 12 with a pair 0.6 and a pair 1.2 tiles to each side", { timeout: SLOW }, () => {
  expect(times("kaguya-h1-10")).toHaveLength(13);
  for (const [n, time] of [2.37, 5.79, 9.21].entries()) {
    const six = volleyAt(run(), "kaguya-h1-10", time);
    expect(six, `hex ${n}`).toHaveLength(6);
    // Every shot is at radius 12 on bearing b and flies at b + 180; the six share one `turn` of 0, 20 or 40 degrees.
    const turn = ((Math.atan2(six[0]!.position.y, six[0]!.position.x) * 180) / Math.PI + 360) % 60;
    expect([0, 20, 40].some((want) => apart(turn, want) < 0.5), `turn ${turn}`).toBe(true);
    for (const shot of six) {
      expect(Math.hypot(shot.position.x, shot.position.y)).toBeCloseTo(12, 1);
      const bearing = (Math.atan2(shot.position.y, shot.position.x) * 180) / Math.PI;
      expect(apart(shot.bearing, bearing + 180)).toBeLessThan(0.6);
    }
    for (const [id, radius, side] of [["kaguya-h1-11", 12.015, 0.6], ["kaguya-h1-12", 12.06, 1.2]] as const) {
      const pairs = volleyAt(run(), id, time);
      expect(pairs, id).toHaveLength(12);
      for (const shot of pairs) {
        expect(Math.hypot(shot.position.x, shot.position.y)).toBeCloseTo(radius, 1);
        const mate = six.find((one) => apart(one.bearing, shot.bearing) < 0.6)!;
        expect(mate, id).toBeDefined();
        // The pair is the middle shot moved 0.6 or 1.2 tiles sideways, flying in the same direction.
        const along = (shot.position.x - mate.position.x) * Math.cos((mate.bearing * Math.PI) / 180) + (shot.position.y - mate.position.y) * Math.sin((mate.bearing * Math.PI) / 180);
        expect(Math.abs(along)).toBeLessThan(0.1);
        expect(distance(shot.position, mate.position)).toBeCloseTo(side, 1);
      }
    }
  }
});

test("5.7 and 5.8: lightning lines, each marker 0.2 s after its time and its hit 0.8 s later, 10 and 8 strikes 2 tiles and 0.2 s apart", { timeout: SLOW }, () => {
  // 8.0: x = 0 -> (0, +-9) and y = 0 -> (+-7, 0), drawn from 8.2; 8.2: (0, +-7), (+-5, 0); 8.4: (0, +-5), (+-3, 0).
  const wave = (v: number, h: number) => [{ x: 0, y: v }, { x: 0, y: -v }, { x: h, y: 0 }, { x: -h, y: 0 }];
  for (const [time, v, h] of [[8.2, 9, 7], [8.4, 7, 5], [8.6, 5, 3]] as const) expectVolley(run(), "kaguya-strike-s", time, wave(v, h), { tiles: 0.05 });
  for (const [time, v, h] of [[9.0, 9, 7], [9.2, 7, 5], [9.4, 5, 3]] as const) expectVolley(run(), "kaguya-strike-s-flash", time, wave(v, h), { tiles: 0.05 });
  // The second line of 5.7 starts at 9.8 on x = -5.4 (drawn at 10.0); the second line of 5.8 at 10.0 on y = -1.4 (drawn at 10.2).
  const second = volleyAt(run(), "kaguya-strike-s", 10.0);
  for (const place of [{ x: -5.4, y: 9 }, { x: -5.4, y: -9 }]) expect(second.filter((shot) => distance(shot.position, place) < 0.05)).toHaveLength(1);
  const secondRow = volleyAt(run(), "kaguya-strike-s", 10.2);
  for (const place of [{ x: 7, y: -1.4 }, { x: -7, y: -1.4 }]) expect(secondRow.filter((shot) => distance(shot.position, place) < 0.05)).toHaveLength(1);
  // 22 lines of x and 20 of y, the last drawn at 46.2 s: the script marks the strikes whose hit would come after 46.4 s too, and the rest clears them (`moonlight-pending-border.test.ts`).
  expect(Math.max(...times("kaguya-strike-s"))).toBeCloseTo(46.2, 1);
  expect(times("kaguya-strike-s").length).toBeGreaterThan(100);
});

test("a strike hits only inside its circle of 0.9 tiles, for 80, 0.8 s after its marker", { timeout: SLOW }, () => {
  // Strike (7, 0) is drawn at 8.2 and hits at 9.0; no ball or hex passes there. (6.6, 0.3) is 0.5 from it, (6.1, 0.7) is 1.0.
  const near = (hits: RunB, place: { x: number; y: number }) => hits.hits.filter((hit, i) => hit.damage === 80 && hit.time > 8.95 && hit.time < 9.1 && distance(hits.hitPlaces[i]!, place) < 0.5);
  const inside = fightIds({ phases: [PHASE], seconds: 9.2, player: { x: 6.6, y: 0.3 } });
  expect(near(inside, { x: 6.6, y: 0.3 }).length).toBeGreaterThan(0);
  const outside = fightIds({ phases: [PHASE], seconds: 9.2, player: { x: 6.1, y: 0.7 } });
  expect(near(outside, { x: 6.1, y: 0.7 })).toHaveLength(0);
});

test("the hit rule is on every shot, and the strike's hit is a circle of 0.9 tiles", () => {
  for (const id of ["kaguya-h2-12", "kaguya-h3-3", "kaguya-k-5", "kaguya-k-6", "kaguya-k-7", "kaguya-h1-10", "kaguya-h1-11", "kaguya-h1-12"])
    expect((CONFIG.projectiles[id] as BulletSpec).hitSquareHalfTiles, id).toBe(0.5);
  expect((CONFIG.projectiles["kaguya-strike-s-hit"] as BulletSpec).hitCircleRadiusTiles).toBe(0.9);
});
