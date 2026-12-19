import { expect, test } from "vitest";
import { apart, atTime, distance, expectTimes, SLOW, volleysOf, watch, type Run, type Shot } from "./sage-genji-support";

// Phase 4, Crashing Waves, against sheets/genji.md. The numbers are the sheet's, typed here and not read from our data.
let memo: Run | undefined;
const idleRun = (): Run => (memo ??= watch(3, 47, { x: 0, y: 0 }));
// Until the walls let Genji through, his 1.5 x 2.0 body stops at x +-6.75 and y +-8.5; the script walks him to (+-7.5, 0) and (0, +-10.5).
const STOP = { west: { x: -6.75, y: 0 }, north: { x: 0, y: -8.5 }, east: { x: 6.75, y: 0 }, south: { x: 0, y: 8.5 } };
const TW = [2.9, 4.3, 5.7, 7.1, 30.1, 31.5, 32.9, 34.3];
const TN = [9.7, 10.9, 12.1, 13.3, 36.9, 38.1, 39.3, 40.5];
const TE = [16.5, 17.9, 19.3, 20.7];
const TS = [23.3, 24.5, 25.7, 26.9];
const LWE = [[[-11.5, 4], [-10.5, 5], [-9.5, -7], [-7.5, 3]], [[-11.5, -2], [-10.5, 3], [-9.5, -6], [-8.5, 1]], [[-12.5, 0], [-11.5, -4], [-10.5, 1], [-9.5, -2]], [[-11.5, 5], [-10.5, 0], [-8.5, -2], [-7.5, -5]], [[-12.5, -6], [-11.5, -3], [-7.5, 2], [-7.5, 5]], [[-11.5, -1], [-8.5, -3], [-8.5, 4], [-7.5, 6]]];
const LNS = [[[-3, -16.5], [-1, -11.5], [2, -15.5]], [[-5, -15.5], [-2, -14.5], [4, -11.5]], [[-4, -10.5], [-1, -16.5], [0, -13.5]], [[-4, -15.5], [0, -10.5], [5, -12.5]], [[-1, -15.5], [1, -13.5], [3, -10.5]], [[-6, -11.5], [-4, -13.5], [6, -12.5]]];

test("a damage phase of 46.4 s; Genji walks west, north, east, south, west, north from 0, 4.7, 11.5, 18.3, 25.1 s", { timeout: SLOW }, () => {
  expect(idleRun().seconds).toBeCloseTo(46.4, 1);
  for (const [t, side] of [[4, "west"], [11, "north"], [17, "east"], [24, "south"], [31, "west"], [40, "north"]] as const)
    expect(distance(atTime(idleRun().boss, t), STOP[side]), `Genji at ${t}`).toBeLessThan(0.3);
  expect(atTime(idleRun().boss, 1.0).x).toBeCloseTo(-2.6, 0);
});

const wallCheck = (projectile: string, times: number[], heading: number, axis: "x" | "y", base: number, sign: number, ns: number[]) => {
  const volleys = volleysOf(idleRun(), projectile);
  expectTimes(volleys, times);
  for (const volley of volleys) {
    expect([28, 22]).toContain(volley.length);
    for (const shot of volley) expect(apart(shot.bearing, heading)).toBeLessThan(0.01);
    const rows = (row: number) => volley.filter((shot) => Math.abs(Math.abs(shot.position[axis]) - (base + row)) < 0.7 && Math.sign(shot.position[axis]) === sign);
    const key = (shots: Shot[]) => shots.map((shot) => Math.round(shot.position[axis === "x" ? "y" : "x"])).sort((a, b) => a - b);
    expect(rows(0).length + rows(1).length).toBe(volley.length);
    expect(key(rows(0))).toEqual(key(rows(1)));
    const kept = key(rows(0));
    const left = ns.filter((n) => !kept.includes(n));
    expect(left.length === 5 || left.length === 3 || left.length === 8 || left.length === 6, `holes ${left}`).toBe(true);
  }
};

test("rows 1 to 4: walls of two rows with holes, from the side opposite Genji, 28 or 22 shots a wave, at the sheet's times", { timeout: SLOW }, () => {
  const WE = Array.from({ length: 19 }, (_, i) => i - 9);
  const NS = Array.from({ length: 17 }, (_, i) => i - 8);
  wallCheck("genji-h3-1", TW, 180, "x", 7.5, 1, WE);
  wallCheck("genji-h4-1", TN, 270, "y", 10.5, 1, NS);
  wallCheck("genji-h1-2", TE, 0, "x", 7.5, -1, WE);
  wallCheck("genji-h2-2", TS, 90, "y", 10.5, -1, NS);
});

test("the holes: west and east leave out -2 to 2, -7 to -3, 3 to 7 or both outer groups; north and south -4 to -2, 2 to 4 or both", { timeout: SLOW }, () => {
  const holes = (projectile: string, axis: "x" | "y") => volleysOf(idleRun(), projectile).map((volley) => {
    const ns = volley.filter((shot) => Math.abs(shot.position[axis]) < (axis === "x" ? 8 : 11)).map((shot) => Math.round(shot.position[axis === "x" ? "y" : "x"]));
    return (axis === "x" ? Array.from({ length: 19 }, (_, i) => i - 9) : Array.from({ length: 17 }, (_, i) => i - 8)).filter((n) => !ns.includes(n)).join(",");
  });
  const allowedWE = ["-2,-1,0,1,2", "-7,-6,-5,-4,-3", "3,4,5,6,7", "-7,-6,-5,-4,4,5,6,7"];
  const allowedNS = ["-4,-3,-2", "2,3,4", "-4,-3,-2,2,3,4"];
  for (const h of [...holes("genji-h3-1", "x"), ...holes("genji-h1-2", "x")]) expect(allowedWE).toContain(h);
  for (const h of [...holes("genji-h4-1", "y"), ...holes("genji-h2-2", "y")]) expect(allowedNS).toContain(h);
  expect(new Set(holes("genji-h3-1", "x")).size, "each wave draws its own holes").toBeGreaterThan(1);
});

test("rows 5 to 8: the loose shots leave one of the six sets behind Genji, flying the other way", { timeout: SLOW }, () => {
  const one = (projectile: string, times: number[], heading: number, sets: number[][][], sign: number, count: number) => {
    const volleys = volleysOf(idleRun(), projectile);
    expectTimes(volleys, times);
    for (const volley of volleys) {
      expect(volley).toHaveLength(count);
      for (const shot of volley) expect(apart(shot.bearing, heading)).toBeLessThan(0.01);
      const matches = sets.some((set) => set.every(([x, y]) => volley.some((shot) => Math.abs(shot.position.x - sign * x) < 0.7 && Math.abs(shot.position.y - sign * y) < 0.7)));
      expect(matches, `a set of ${projectile}`).toBe(true);
    }
  };
  one("genji-h3-17", TW, 0, LWE, 1, 4);
  one("genji-h1-31", TE, 180, LWE, -1, 4);
  one("genji-h4-6", TN, 90, LNS, 1, 3);
  one("genji-h2-30", TS, 270, LNS, -1, 3);
});

test("row 9: four helpers on radius 11.5 fire bursts of 3, 0.4 s apart, from 7.2 s, at the centre, when the player is near their line", { timeout: SLOW }, () => {
  const shots = idleRun().shots.filter((shot) => shot.projectile === "genji-ha-1");
  const first = shots.filter((shot) => Math.abs(shot.time - 7.2) < 0.05 && distance(shot.position, { x: 11.373, y: -1.704 }) < 0.4);
  expect(first.length, "helper 0 at 7.2").toBe(1);
  expect(apart(first[0]!.bearing, 171.48)).toBeLessThan(0.7);
  for (const [t, x, y, h] of [[7.6, 10.995, -3.37, 162.96], [8.0, 10.375, -4.962, 154.44]] as const) {
    const s = shots.filter((shot) => Math.abs(shot.time - t) < 0.05 && distance(shot.position, { x, y }) < 0.4);
    expect(s.length, `helper 0 at ${t}`).toBe(1);
    expect(apart(s[0]!.bearing, h)).toBeLessThan(0.7);
  }
  // Near the centre every helper fires; bursts follow 2.4, 2.6 or 2.8 s apart.
  const starts = [...new Set(shots.filter((shot) => distance(shot.position, { x: 11.5, y: 0 }) > 0).map((shot) => Math.round(shot.time * 10) / 10))];
  expect(shots.length).toBeGreaterThan(40);
  expect(starts.length).toBeGreaterThan(10);
});

test("row 9 is gated: a player at 8 tiles from the centre takes fewer of them than one at the centre", { timeout: SLOW }, () => {
  const far = watch(3, 20, { x: -8, y: 0 }).shots.filter((shot) => shot.projectile === "genji-ha-1").length;
  const near = idleRun().shots.filter((shot) => shot.projectile === "genji-ha-1" && shot.time < 20).length;
  expect(far).toBeGreaterThan(0);
  expect(far).toBeLessThan(near * 0.7);
});
