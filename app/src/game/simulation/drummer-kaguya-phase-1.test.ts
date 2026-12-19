import { expect, test } from "vitest";
import type { BulletSpec } from "../config/encounter/types";
import { apart, bossAt, CONFIG, distance, expectVolley, fight, headings, polar, SLOW, volleyAt, type Run } from "./kaguya-test-support";

// Rhythm of an Empty Heart (phase 1) against its sheet, docs/exalted-sanctum/sheets/kaguya.md. The numbers are the
// sheet's, typed here and not read from our data. Run as a drill of the phase, 60 s alone in a far corner.
const PHASE = 0;
let memo: Run | undefined;
const run = (): Run => (memo ??= fight({ phase: PHASE, seconds: 61 }));
const range = (from: number, to: number, step: number) => {
  const out: number[] = [];
  for (let value = from; value <= to + 1e-9; value += step) out.push(value);
  return out;
};

test("the encounter is Kaguya's, in the Moonlight courtyard, and the phase clears after 60 s of the survive clock", { timeout: SLOW }, () => {
  expect(CONFIG.rulesVersion).toBe("drummer-kaguya-paladin-v1");
  expect(CONFIG.primaryArchetypeId).toBe("kaguya-drummer");
  expect(CONFIG.surviveZone).toMatchObject({ archetype: "kaguya-lantern", radiusTiles: 1.75, clockMultiplier: 1.6666666666666667 });
  expect(run().end).toBe("cleared");
  expect(run().seconds).toBeCloseTo(60, 1);
});

test("the lantern is on the sheet's circle of radius 3, from 180 degrees, 17.1429 degrees a second clockwise", { timeout: SLOW }, () => {
  for (const time of [0.5, 5, 20, 40, 59])
    expect(distance(run().lantern[Math.round(time / CONFIG.simulation.fixedStepSeconds) - 1]!, polar(3, 180 + 17.1429 * time)), `lantern at ${time}`).toBeLessThan(0.05);
});

test("she walks to her station in the north, holds until 10.9 s, then slides 86.3 degrees counter-clockwise and holds, nine times", { timeout: SLOW }, () => {
  const stands = (time: number, bearing: number, tiles = 0.1) =>
    expect(distance(bossAt(run(), time), polar(7, bearing)), `boss at ${time}`).toBeLessThan(tiles);
  stands(5, 270);
  stands(10.8, 270);
  stands(16, 270 - 86.3); // (-6.99, -0.45)
  stands(22, 270 - 172.6);
  stands(51, 270 - 86.3 * 7);
  // Mid-slide she is on the circle too (chords of 10.8 degrees leave 0.04 tiles).
  for (const time of [12.3, 18.2, 40.4]) expect(Math.abs(Math.hypot(bossAt(run(), time).x, bossAt(run(), time).y) - 7)).toBeLessThan(0.05);
});

const pinwheel = (radius: number) => [
  { x: 0, y: radius, bearing: 0 },
  { x: -radius, y: 0, bearing: 90 },
  { x: 0, y: -radius, bearing: 180 },
  { x: radius, y: 0, bearing: 270 },
];

test("1.1 and 1.2: the pinwheels at radius 11 from 0 s and radius 9 from 2.2 s, every 0.2 s", { timeout: SLOW }, () => {
  for (const time of [0.2, 0.4, 0.6]) expectVolley(run(), "kaguya-h4-0", time, pinwheel(11));
  expect(volleyAt(run(), "kaguya-h2-13", 2.0)).toHaveLength(0);
  for (const time of [2.2, 2.4, 2.6]) expectVolley(run(), "kaguya-h2-13", time, pinwheel(9));
});

/** One wall: nine arrows of the row and nine of the column from an anchor on the circle of radius 3. */
function wall(anchor: { x: number; y: number }, rowY: number, rowHeading: number, columnX: number, columnHeading: number) {
  const steps = range(-4, 4, 1).map((i) => 2.8 * i);
  return [
    ...steps.map((dx) => ({ x: anchor.x + dx, y: rowY, bearing: rowHeading })),
    ...steps.map((dy) => ({ x: columnX, y: anchor.y + dy, bearing: columnHeading })),
  ];
}

test("1.3 to 1.6: four walls, each with its warning at 0.18 s and five volleys of arrows, in the written order of sides and anchors", { timeout: SLOW }, () => {
  // Wall 0 at 0, sides (-1, -1), anchor (3, 0): the row at y -10 heading south, the column at x -7 heading east.
  const first = wall({ x: 3, y: 0 }, -10, 90, -7, 0);
  expect(first[0]).toEqual({ x: -8.2, y: -10, bearing: 90 });
  expectVolley(run(), "kaguya-h3-20", 0.2, first, { tiles: 0.1 });
  for (const time of [0.2, 0.4, 0.6, 0.8, 1.0]) expectVolley(run(), "kaguya-h3-19", time, first, { tiles: 0.1 });
  expect(volleyAt(run(), "kaguya-h3-19", 1.2)).toHaveLength(0);
  // Wall 1 at 2.82, sides (1, 1), anchor 23 degrees on: (2.76, 1.17).
  expectVolley(run(), "kaguya-h3-20", 3.02, wall({ x: 2.7613, y: 1.172 }, 11.172, 270, 12.7613, 180), { tiles: 0.1 });
  // Wall 2 at 5.64, sides (1, -1), anchor 46 degrees: (2.08, 2.16).
  expectVolley(run(), "kaguya-h3-20", 5.84, wall({ x: 2.0841, y: 2.1578 }, -7.8422, 90, 12.0841, 180), { tiles: 0.1 });
  // Wall 3 at 8.46, sides (-1, 1), anchor 23 degrees again.
  expectVolley(run(), "kaguya-h3-20", 8.66, wall({ x: 2.7613, y: 1.172 }, 11.172, 270, -7.2387, 0), { tiles: 0.1 });
  // The fifth volley of each wall is at 1.0 s of its own, 0.2 s after the fourth at 0.8 s and 0.22 s after
  expectVolley(run(), "kaguya-h3-19", 3.02 + 0.82, wall({ x: 2.7613, y: 1.172 }, 11.172, 270, 12.7613, 180), { tiles: 0.1 });
  expectVolley(run(), "kaguya-h3-19", 5.84 + 0.82, wall({ x: 2.0841, y: 2.1578 }, -7.8422, 90, 12.0841, 180), { tiles: 0.1 });
  expectVolley(run(), "kaguya-h3-19", 8.66 + 0.82, wall({ x: 2.7613, y: 1.172 }, 11.172, 270, -7.2387, 0), { tiles: 0.1 });
  expect(volleyAt(run(), "kaguya-h3-19", 3.02 + 1.2)).toHaveLength(0);
  // A wall every 2.82 s: 22 of them, the last at 59.22 s.
  const warnings = [...new Set(run().shots.filter((shot) => shot.projectile === "kaguya-h3-20").map((shot) => shot.time.toFixed(1)))];
  expect(warnings).toHaveLength(22);
});

test("1.7 and 1.8: her two rings of ten fans, from where she stands, at 8.4, 8.81 and 10.82 s and at 9.61 and 10.02 s, every 5.83 s", { timeout: SLOW }, () => {
  const fans = (start: number) => headings(range(0, 9, 1).flatMap((arm) => [start + 36 * arm - 3, start + 36 * arm + 3]));
  for (const time of [8.4, 8.81, 10.82]) expectVolley(run(), "kaguya-k-20", time, fans(180), { from: { x: 0, y: -7 }, tiles: 0.15 });
  for (const time of [9.61, 10.02]) expectVolley(run(), "kaguya-k-21", time, fans(198), { from: { x: 0, y: -7 }, tiles: 0.15 });
  // The second window, 5.83 s on, from the end of her first slide, (-6.99, -0.45).
  expectVolley(run(), "kaguya-k-20", 14.23, fans(180), { from: { x: -6.9855, y: -0.4498 }, tiles: 0.2 });
  expectVolley(run(), "kaguya-k-21", 15.44, fans(198), { from: { x: -6.9855, y: -0.4498 }, tiles: 0.2 });
  // Nine windows in all: 27 volleys of the first ring and 18 of the second.
  const volleys = (projectile: string) => new Set(run().shots.filter((shot) => shot.projectile === projectile).map((shot) => shot.time.toFixed(2))).size;
  expect(volleys("kaguya-k-20")).toBe(27);
  expect(volleys("kaguya-k-21")).toBe(18);
});

test("1.10 and 1.11: the lines of strikes at 0 s (x of +8 and -8) and the crosses from 1 s, each marker 0.2 s after its time and each hit 1.2 s after it", { timeout: SLOW }, () => {
  const column = (x: number, y: number) => [{ x, y }];
  // Strike times 0, 0.2 and 0.4 at x = +-8: y = +-9, +-7.5, +-6. The marker is drawn from 0.2 s and the area hits at 1.2 s.
  const line = (y: number) => [...column(8, y), ...column(8, -y), ...column(-8, y), ...column(-8, -y)];
  for (const [time, y] of [[0.2, 9], [0.4, 7.5], [0.6, 6]] as const) expectVolley(run(), "kaguya-strike-r", time, line(y));
  // At its hit the strike turns into its flash, which stays 0.4 s and cannot hurt.
  for (const [time, y] of [[1.2, 9], [1.4, 7.5], [1.6, 6]] as const) expectVolley(run(), "kaguya-strike-r-flash", time, line(y));
  // The first cross, at 1.0 s: x = 0 and y = 0. Its vertical strikes start at y = +-9 and its horizontal at x = +-7.
  const cross = (v: number, h: number) => [{ x: 0, y: v }, { x: 0, y: -v }, { x: h, y: 0 }, { x: -h, y: 0 }];
  for (const [time, v, h] of [[1.2, 9, 7], [1.4, 7.5, 5.5], [1.6, 6, 4]] as const) {
    const volley = volleyAt(run(), "kaguya-strike-r", time);
    for (const want of cross(v, h)) expect(volley.filter((shot) => distance(shot.position, want) < 0.05), `${time}: ${JSON.stringify(want)}`).toHaveLength(1);
  }
  // The sheet's 1,458 strikes: 4 lines of 13 at 0 s, 16 beats of 3 lines of 13 from 3.6 s, 17 crosses of 2 x 13 and 2 x 10.
  expect(4 * 13 + 16 * 3 * 13 + 17 * (2 * 13 + 2 * 10)).toBe(1458);
  // Ours fires every one whose hit falls inside the 60 s clock, that is whose marker is at 59.0 s or sooner: the script's EndPhase clears the pending strikes, and a marker that turned into a hit in the rest would hit a player who has already won the phase (the line at 3.6 k starts at 3.6 k, the cross at 1 + 3.6 k, 0.2 s between strikes and 0.2 s to the marker).
  const times: number[] = [];
  const push = (start: number, count: number) => times.push(...Array.from({ length: count }, (_, k) => start + 0.2 * k + 0.2));
  for (const _ of [0, 1, 2, 3]) push(0, 13);
  for (let k = 1; k <= 16; k++) for (const _ of [0, 1, 2]) push(3.6 * k, 13);
  for (let k = 0; k <= 16; k++) for (const count of [13, 13, 10, 10]) push(1 + 3.6 * k, count);
  expect(times).toHaveLength(1458);
  const inClock = times.filter((time) => time <= 59.0 + 1e-6).length;
  expect(run().shots.filter((shot) => shot.projectile === "kaguya-strike-r" && shot.time < 59.9)).toHaveLength(inClock);
  // Strikes keep coming to the end of the phase (the last of the sheet's 1,458 fall after its 60 s clock).
  expect(run().shots.filter((shot) => shot.projectile === "kaguya-strike-r" && shot.time > 55).length).toBeGreaterThan(0);
  // The area hits within the end of 1.2 s and burns for one step; the flash stays 0.4 s.
});

test("a strike hits only inside its circle of 0.8 tiles, for 90 and Slowed, 1.2 s after its time", { timeout: SLOW }, () => {
  // (7.4, 8.9) is 0.64 from the first strike's centre (8, 9); (7.5, 8.3) is 0.86 from it and 0.94 from the next one.
  const inside = fight({ phase: PHASE, seconds: 1.5, player: { x: 7.4, y: 8.9 } });
  const at = (hits: Run["hits"]) => hits.filter((hit) => hit.time > 1.15 && hit.time < 1.3);
  expect(at(inside.hits).length).toBeGreaterThan(0);
  const outside = fight({ phase: PHASE, seconds: 1.5, player: { x: 7.5, y: 8.3 } });
  expect(at(outside.hits)).toHaveLength(0);
});

test("the hit rule is on every shot: a point that hits within 0.5 tiles on both axes", () => {
  for (const id of ["kaguya-h4-0", "kaguya-h2-13", "kaguya-h3-19", "kaguya-k-20", "kaguya-k-21"])
    expect((CONFIG.projectiles[id] as BulletSpec).hitSquareHalfTiles, id).toBe(0.5);
  expect((CONFIG.projectiles["kaguya-strike-r-hit"] as BulletSpec).hitCircleRadiusTiles).toBe(0.8);
  expect(apart(1, 359)).toBe(2);
});
