import { expect, test } from "vitest";
import { SLOW, TIME_SLACK, apart, distance, expectBearings, expectHasBearings, phaseOf, placeAt, polar, record, shotsAt, volleysOf } from "./miko-test-support";

// Vestiges of Bygone Seasons (lantern phase) against docs/exalted-sanctum/sheets/miko.md, section 3. Numbers typed from the sheet.
const rec = record({ phase: "phase-3-vestiges-of-bygone-seasons", seconds: 17 });
const bearingOfBoss = (time: number) => -90 + 31.2 * (time - 1.8);
/** The edge shots wait a step for their walker to be born and take up to nine steps of the sheet's random waits. */
const EDGE_SLACK = 0.1;
const sickAndDry = (list: readonly string[]) => expect(list).toEqual(["sick", "drought"]);

test("the phase asks for Sick and Drought and lasts 60 s of the survive clock", { timeout: SLOW }, () => {
  const phase = phaseOf("phase-3-vestiges-of-bygone-seasons");
  sickAndDry(phase.playerConditions!);
  expect(phase.exitAfterClockSeconds).toBe(60);
});

test("she reaches (0, -5.45) at 1.8 s and then circles at radius 5.45, 31.2 degrees/s clockwise; the lantern, born with the phase, waits at the centre", { timeout: SLOW }, () => {
  expect(distance(placeAt(rec, "miko-dancer", 1.8), { x: 0, y: -5.45 })).toBeLessThan(0.1);
  for (let time = 2; time <= 16.9; time += 0.1) expect(distance(placeAt(rec, "miko-dancer", time), polar(5.45, bearingOfBoss(time)))).toBeLessThan(0.1);
  for (let time = 0.1; time <= 16.9; time += 0.5) expect(distance(placeAt(rec, "miko-lantern", time), { x: 0, y: 0 })).toBeLessThan(0.05);
});

test("V1: two sick mines 20 degrees apart every 0.6 s from 1.8 s to 9.0 s, thirteen volleys", { timeout: SLOW }, () => {
  const volleys = volleysOf(rec, "miko-mine-sick");
  expect(volleys).toHaveLength(13);
  volleys.forEach((volley, index) => {
    const time = 1.8 + 0.6 * index;
    expect(Math.abs(volley[0]!.time - time)).toBeLessThanOrEqual(TIME_SLACK);
    expectBearings(volley, [bearingOfBoss(time) - 10, bearingOfBoss(time) + 10]);
    expect(distance(volley[0]!.position, polar(5.45, bearingOfBoss(time)))).toBeLessThan(0.15);
  });
  expectBearings(volleys[0]!, [260, 280]);
  expectBearings(volleys[1]!, [278.72, 298.72]);
  expectBearings(volleys[2]!, [297.44, 317.44]);
  expect(distance(volleys[1]![0]!.position, { x: 1.749, y: -5.162 })).toBeLessThan(0.15);
});

test("V2, V3: from 9.4 s every 0.4 s a pair of curse mines and a fan of three spikes 25 degrees apart", { timeout: SLOW }, () => {
  const mines = volleysOf(rec, "miko-mine-curse");
  expect(mines).toHaveLength(Math.floor((17 - 9.4) / 0.4 + 1e-6) + 1);
  mines.forEach((volley, index) => {
    const time = 9.4 + 0.4 * index;
    expect(Math.abs(volley[0]!.time - time)).toBeLessThanOrEqual(TIME_SLACK);
    expectBearings(volley, [bearingOfBoss(time) - 10, bearingOfBoss(time) + 10]);
    expectHasBearings(shotsAt(rec, "miko-spike", time), [bearingOfBoss(time) - 25, bearingOfBoss(time), bearingOfBoss(time) + 25]);
  });
  expectBearings(mines[0]!, [137.12, 157.12]);
  expectBearings(mines[1]!, [149.6, 169.6]);
  expectBearings(mines[2]!, [162.08, 182.08]);
  expect(distance(mines[0]![0]!.position, { x: -4.577, y: 2.959 })).toBeLessThan(0.15);
  expectHasBearings(shotsAt(rec, "miko-spike", 9.4), [122.12, 147.12, 172.12]);
  expectHasBearings(shotsAt(rec, "miko-spike", 9.8), [134.6, 159.6, 184.6]);
  expectHasBearings(shotsAt(rec, "miko-spike", 10.2), [147.08, 172.08, 197.08]);
});

test("V4, V5, V6: spikes in fans of 3, 2 and 3 every 2.6 s, opening opposite her, V6 only from 10.4 s", { timeout: SLOW }, () => {
  const against = (time: number, gaps: number[]) => gaps.map((gap) => bearingOfBoss(time) + 180 + gap);
  for (const [time, headings] of [
    [1.8, [55, 90, 125]],
    [4.4, [136.12, 171.12, 206.12]],
    [7.0, [217.24, 252.24, 287.24]],
  ] as const) expectHasBearings(shotsAt(rec, "miko-spike", time), headings);
  for (const [time, headings] of [
    [2.2, [84.98, 119.98]],
    [4.8, [166.1, 201.1]],
    [7.4, [247.22, 282.22]],
  ] as const) expectHasBearings(shotsAt(rec, "miko-spike", time), headings);
  for (const [time, headings] of [
    [10.4, [323.32, 358.32, 33.32]],
    [13.0, [44.44, 79.44, 114.44]],
    [15.6, [125.56, 160.56, 195.56]],
  ] as const) expectHasBearings(shotsAt(rec, "miko-spike", time), headings);
  // The fans of V4 go on at 9.6 and 12.2; the formula holds for all of them.
  for (const time of [9.6, 12.2, 14.8]) expectHasBearings(shotsAt(rec, "miko-spike", time), against(time, [-35, 0, 35]));
  expect(distance(shotsAt(rec, "miko-spike", 4.4)[0]!.position, { x: 5.385, y: -0.841 })).toBeLessThan(0.15);
  expect(shotsAt(rec, "miko-spike", 10.4).filter((shot) => distance(shot.position, { x: -5.448, y: 0.16 }) < 0.15)).toHaveLength(3);
  // V6 does not start before 10.4 s: its fan of V4's kind is absent at 7.8 s and 10.0 s.
  for (const time of [7.8, 10.0]) expect(shotsAt(rec, "miko-spike", time).filter((shot) => apart(shot.bearing, bearingOfBoss(time) + 180) < 0.05)).toHaveLength(0);
});

test("the edge walkers slide along y = -8.9 on a 26-tile loop at 2.5 tiles/s", { timeout: SLOW }, () => {
  for (const [time, x] of [[0.47, 3.175], [0.66, 3.65], [0.87, 4.175], [1.07, 4.675], [1.8, 6.5], [5, -1.5], [7, -6.5]] as const) {
    const at = placeAt(rec, "miko-walker-1", time);
    expect(Math.abs(at.x - x), `walker 1 at ${time}`).toBeLessThan(0.15);
    expect(at.y).toBeCloseTo(-8.9, 1);
  }
  for (const [time, x] of [[8.4, -6.0], [8.6, -6.5], [9.8, -3.5]] as const) expect(Math.abs(placeAt(rec, "miko-walker-2", time).x - x), `walker 2 at ${time}`).toBeLessThan(0.15);
});

test("V7 to V14: eight droppers at the corners of the north wall, each firing one shot every 1 to 3 s at its own fixed angle", { timeout: SLOW }, () => {
  const wave = 17.7; // the leaf's wave is launched this far from its angle (sheet, Waving Shots)
  for (const [projectile, x, first, angle] of [
    ["miko-edge-leaf-10", -6.5, 0.2, 85 + wave],
    ["miko-edge-scythe-30", -6.5, 0.4, 92],
    ["miko-edge-petal-0", -6.5, 0.6, 88],
    ["miko-edge-star-20", -6.5, 0.8, 95],
    ["miko-edge-leaf-10-mirrored", 6.5, 0.2, 95 - wave],
    ["miko-edge-scythe-30", 6.5, 0.4, 88],
    ["miko-edge-petal-0", 6.5, 0.6, 92],
    ["miko-edge-star-20", 6.5, 0.8, 85],
  ] as const) {
    const shots = rec.shots.filter((shot) => shot.projectile === projectile && Math.abs(shot.position.x - x) < 0.6 && shot.position.y < -9.5);
    expect(shots.length, `${projectile} ${x}`).toBeGreaterThanOrEqual(5);
    expect(Math.abs(shots[0]!.time - first)).toBeLessThanOrEqual(EDGE_SLACK);
    for (const shot of shots) expect(Math.min(...[0].map(() => Math.abs(shot.bearing - angle)))).toBeLessThan(0.05);
    shots.slice(1).forEach((shot, index) => {
      const wait = shot.time - shots[index]!.time;
      expect(wait).toBeGreaterThanOrEqual(1 - 0.1);
      expect(wait).toBeLessThanOrEqual(3 + 0.1);
    });
  }
});

test("V15 to V26: walker 1 fires singles and pairs 30 degrees apart from y = -10 under the walker, waiting 1 to 3.2 s; walker 2 starts at 8.5 s", { timeout: SLOW }, () => {
  const wave = 17.7;
  /** Volleys of one projectile in a time window whose shots include the given bearings (a single is one shot, a pair two; another fire of the same step may add shots). */
  const volleysWith = (projectile: string, from: number, until: number, bearings: number[]) =>
    volleysOf(rec, projectile).filter((volley) => volley[0]!.time >= from - 0.1 && volley[0]!.time < until && volley.length >= bearings.length && bearings.every((b) => volley.some((shot) => Math.abs(shot.bearing - b) < 0.05)));
  for (const [window, rows] of [
    [[0, 8], [["miko-edge-scythe", 0.47, 84, false], ["miko-edge-scythe", 1.07, 70, true], ["miko-edge-petal", 0.66, 97, false], ["miko-edge-petal", 0.66, 81, true], ["miko-edge-star", 0.87, 90, false], ["miko-edge-leaf", 0.47, 75 + wave, true]]],
    [[8, 17], [["miko-edge-scythe", 8.6, 94, false], ["miko-edge-scythe", 9.4, 78, true], ["miko-edge-petal", 8.9, 82, false], ["miko-edge-petal", 9.7, 67, true], ["miko-edge-star", 9.1, 99, false], ["miko-edge-leaf", 8.5, 84 + wave, true]]],
  ] as const) {
    for (const [projectile, first, middle, pair] of rows) {
      const found = volleysWith(projectile, window[0], window[1], pair ? [middle - 15, middle + 15] : [middle]);
      expect(found.length, `${projectile} ${first}`).toBeGreaterThanOrEqual(1);
      expect(Math.abs(found[0]![0]!.time - first)).toBeLessThanOrEqual(EDGE_SLACK);
      expect(found[0]![0]!.position.y).toBeLessThan(-9.7);
      if (window[0] === 0) expect(found.length).toBeGreaterThanOrEqual(2);
    }
  }
});
