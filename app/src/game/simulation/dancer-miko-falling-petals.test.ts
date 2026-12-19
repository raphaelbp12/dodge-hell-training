import { expect, test } from "vitest";
import { SLOW, TIME_SLACK, apart, distance, expectBearings, expectHasBearings, phaseOf, placeAt, polar, record, shotsAt, volleysOf, wrap } from "./miko-test-support";

// Falling Petals (damage phase) against docs/exalted-sanctum/sheets/miko.md, section 4. Numbers typed from the sheet.
const ID = "phase-4-falling-petals";
const rec = record({ phase: ID, seconds: 16 });
/** Her walking direction at `time`, from her position a tenth of a second before and after. */
const walking = (time: number) => {
  const a = placeAt(rec, "miko-dancer", time - 0.1);
  const b = placeAt(rec, "miko-dancer", time + 0.1);
  return wrap((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI);
};

test("it is a damage phase of 46.4 s on the clock with the clock twice as fast while she is struck, and she wanders at 2.5 tiles/s", { timeout: SLOW }, () => {
  const phase = phaseOf(ID);
  expect(phase.exitAfterClockSeconds).toBe(46.4);
  expect(phase.strikeClockMultiplier).toBe(2);
  expect(phase.movement).toMatchObject({ kind: "wander", speedTilesPerSecond: 2.5, radiusTiles: 3.6 });
  for (let time = 1; time < 15.9; time += 0.2) expect(distance(placeAt(rec, "miko-dancer", time), { x: 0, y: 0 })).toBeLessThanOrEqual(3.6 + 0.05);
});

test("F1: five slow scythes 72 degrees apart in front of her, turned by 18, 36, 54, 72 and 18 degrees at 2.2, 3.0, 3.8, 4.6 and 6.0 s", { timeout: SLOW }, () => {
  const volleys = volleysOf(rec, "miko-scythe-slow");
  expect(volleys.length).toBeGreaterThanOrEqual(8);
  [2.2, 3.0, 3.8, 4.6, 6.0, 6.8].forEach((time, index) => {
    const volley = volleys[index]!;
    expect(Math.abs(volley[0]!.time - time)).toBeLessThanOrEqual(TIME_SLACK);
    const turn = [18, 36, 54, 72, 18, 36][index]!;
    expectBearings(volley, [0, 72, 144, 216, 288].map((arm) => walking(time) + turn + arm), 1.5);
  });
});

test("F2, F3: eight warnings 2 tiles around her every 3.8 s from 5.0 s, each turning into a star after 0.6 s that flies inward", { timeout: SLOW }, () => {
  for (const time of [5.0, 8.8, 12.6]) {
    const warnings = shotsAt(rec, "miko-star-warning", time);
    expect(warnings).toHaveLength(8);
    const her = placeAt(rec, "miko-dancer", time);
    for (let k = 0; k < 8; k++) {
      const point = { x: her.x + 2 * Math.cos((k * Math.PI) / 4), y: her.y + 2 * Math.sin((k * Math.PI) / 4) };
      expect(warnings.filter((shot) => distance(shot.position, point) < 0.3)).toHaveLength(1);
    }
    expectBearings(warnings, [0, 45, 90, 135, 180, 225, 270, 315].map((angle) => angle + 180), 0.05);
    // 0.6 s later the same eight places and headings are stars (heading 180, 225, ... 135 from the point at 0, 45, ... 315).
    const stars = rec.changes.filter((shot) => shot.projectile === "miko-star" && Math.abs(shot.time - (time + 0.6)) <= 2 * TIME_SLACK);
    expect(stars).toHaveLength(8);
    expectBearings(stars, [180, 225, 270, 315, 0, 45, 90, 135], 0.05);
  }
});

test("F4: still petals fall in four columns at x = -6.6, -2.2, 2.2 and 6.6, a row every 0.4 s from y = -10 and a new row of columns every 2.4 s", { timeout: SLOW }, () => {
  const petals = volleysOf(rec, "miko-still-petal");
  const columnsAt = (time: number, xs: number[], y: number) => {
    const shots = rec.shots.filter((shot) => shot.projectile === "miko-still-petal" && Math.abs(shot.time - time) <= 0.1);
    for (const x of xs) expect(shots.some((shot) => Math.abs(shot.position.x - x) < 0.1 && Math.abs(shot.position.y - y) < 0.2), `x ${x} y ${y} at ${time}`).toBe(true);
  };
  expect(petals.length).toBeGreaterThan(10);
  columnsAt(0, [-6.6, -2.2, 2.2, 6.6], -10);
  columnsAt(0.4, [-6.6, -2.2, 2.2, 6.6], -9.2);
  columnsAt(0.8, [-6.6, -2.2, 2.2, 6.6], -8.4);
  columnsAt(2.4, [-6.6, -2.2, 2.2, 6.6], -10);
  columnsAt(2.4, [-6.6, -2.2, 2.2, 6.6], -5.2);
});

test("F5: a second set of three columns at x = -4.4, 0 and 4.4 starts at 1.2 s", { timeout: SLOW }, () => {
  const columnsAt = (time: number, xs: number[], y: number) => {
    const shots = rec.shots.filter((shot) => shot.projectile === "miko-still-petal" && Math.abs(shot.time - time) <= 0.1);
    for (const x of xs) expect(shots.some((shot) => Math.abs(shot.position.x - x) < 0.1 && Math.abs(shot.position.y - y) < 0.2), `x ${x} y ${y} at ${time}`).toBe(true);
  };
  columnsAt(1.2, [-4.4, 0, 4.4], -10);
  columnsAt(1.6, [-4.4, 0, 4.4], -9.2);
  columnsAt(2.0, [-4.4, 0, 4.4], -8.4);
  // The last petal of a column is at y = 9.2.
  columnsAt(9.6, [-6.6, -2.2, 2.2, 6.6], 9.2);
});

test("F6 to F13: the eight leaf emitters seal the corners as in Beauty is Solitary", { timeout: SLOW }, () => {
  for (const [x, y, middle, first, every] of [
    [4.8, -10, 45, 0, 0.8],
    [-4.8, -10, 135, 0, 0.8],
    [-4.8, 10, 225, 0, 0.8],
    [4.8, 10, 315, 0, 0.8],
    [8, -6.8, 225, 1, 1],
    [-8, -6.8, 315, 1, 1],
    [-8, 6.8, 45, 1, 1],
    [8, 6.8, 135, 1, 1],
  ] as const) {
    const own = rec.shots.filter((shot) => shot.projectile === "miko-leaf" && distance(shot.position, { x, y }) < 1);
    expect(own.length).toBeGreaterThanOrEqual(3 * Math.floor((16 - first) / every) - 3);
    for (let index = 0; index < 5; index++) {
      const fan = own.slice(index * 3, index * 3 + 3);
      expect(Math.abs(fan[0]!.time - (first + index * every))).toBeLessThanOrEqual(TIME_SLACK);
      const turns = fan.map((shot) => wrap(shot.bearing - middle + 180) - 180).sort((a, b) => a - b);
      expect(turns[1]! - turns[0]!).toBeCloseTo(15, 5);
      expect(Math.abs(turns[1]!)).toBeLessThanOrEqual(17.5 + 1e-9);
    }
  }
});

test("F14: two ring petals on a circle of 12 tiles turning at 38.2 degrees/s, every 0.6 s from 7.0 s, flying inward", { timeout: SLOW }, () => {
  const volleys = volleysOf(rec, "miko-ring-petal");
  expect(volleys.length).toBeGreaterThanOrEqual(14);
  volleys.forEach((volley, index) => {
    const time = 7 + 0.6 * index;
    expect(Math.abs(volley[0]!.time - time)).toBeLessThanOrEqual(TIME_SLACK);
    const angle = 180 + 38.2 * time;
    expectBearings(volley, [angle + 180, angle], 0.5);
    for (const arm of [angle, angle + 180]) expect(Math.min(...volley.map((shot) => distance(shot.position, polar(12, arm))))).toBeLessThan(0.5);
  });
  expect(distance(volleys[0]!.find((shot) => apart(shot.bearing, 267.4) < 0.5)!.position, { x: 0.544, y: 11.988 })).toBeLessThan(0.5);
  expectHasBearings(volleys[1]!, [290.32], 0.5);
  expectHasBearings(volleys[2]!, [313.24], 0.5);
});
