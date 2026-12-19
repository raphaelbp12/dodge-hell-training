import { expect, test } from "vitest";
import { byTime, expectLeafFires, recordPhase } from "./miko-b-test-support";
import { SLOW, TIME_SLACK, apart, distance, expectBearings, placeAt, polar, wrap } from "./miko-test-support";

// Youthful Spring (damage phase) against docs/exalted-sanctum/sheets/miko.md, section 7. Numbers typed from the sheet.
const rec = recordPhase("phase-7-youthful-spring", 47);
const volleys = (projectile: string) => byTime(rec.shots.filter((shot) => shot.projectile === projectile));
const boss = (time: number) => polar(4.9, -83 + 31.6 * time);

test("she follows the source's circle of 4.9 tiles at b = -83 + 31.6 t from 1 s on; the phase lasts 46.4 s on the clock", { timeout: SLOW }, () => {
  for (let time = 1; time <= 46; time += 0.1) expect(distance(placeAt(rec, "miko-dancer", time), boss(time))).toBeLessThan(0.1);
  expect(rec.seconds).toBeGreaterThan(46.3);
  expect(rec.seconds).toBeLessThan(46.6);
});

test("Y1: six spikes 18 degrees apart from her place every 0.8 s from 3.0, the fan turning with her", { timeout: SLOW }, () => {
  const spikes = volleys("miko-spike");
  expect(spikes.length).toBeGreaterThanOrEqual(53);
  spikes.forEach((volley, k) => {
    expect(Math.abs(volley[0]!.time - (3 + 0.8 * k))).toBeLessThanOrEqual(TIME_SLACK);
    expectBearings(volley, [0, 1, 2, 3, 4, 5].map((j) => 171.8 + 31.6 * 0.8 * k + 18 * j), 0.6);
    expect(distance(volley[0]!.position, boss(volley[0]!.time))).toBeLessThan(0.3);
  });
  expect(distance(spikes[0]![0]!.position, { x: 4.796, y: 1.002 })).toBeLessThan(0.3);
  expectBearings(spikes[0]!, [171.8, 189.8, 207.8, 225.8, 243.8, 261.8], 0.6);
  expectBearings(spikes[1]!, [197.08, 215.08, 233.08, 251.08, 269.08, 287.08], 0.6);
  expectBearings(spikes[2]!, [222.36, 240.36, 258.36, 276.36, 294.36, 312.36], 0.6);
});

test("Y2: a mine outward every 0.6 s from 3.6, the last at 22.2, 32 in all", { timeout: SLOW }, () => {
  const mines = volleys("miko-mine-sick");
  expect(mines).toHaveLength(32);
  mines.forEach((volley, k) => {
    expect(volley).toHaveLength(1);
    expect(Math.abs(volley[0]!.time - (3.6 + 0.6 * k))).toBeLessThanOrEqual(TIME_SLACK);
    expect(apart(volley[0]!.bearing, -83 + 31.6 * (3.6 + 0.6 * k))).toBeLessThan(0.6);
  });
  [[30.76, { x: 4.211, y: 2.506 }], [49.72, { x: 3.168, y: 3.738 }], [68.68, { x: 1.782, y: 4.565 }]].forEach(([bearing, place], k) => {
    expect(apart(mines[k]![0]!.bearing, bearing as number)).toBeLessThan(0.1);
    expect(distance(mines[k]![0]!.position, place as { x: number; y: number })).toBeLessThan(0.3);
  });
});

test("Y3, Y4: a full circle of 4, 5, 6, 7, 8, 7, 6, 5 blossoms every 0.6 s from the centre, on a wheel turning back 8.6 degrees/s", { timeout: SLOW }, () => {
  const rings = byTime([...volleys("miko-blossom-counter-clockwise"), ...volleys("miko-blossom-clockwise")].flat());
  expect(rings.length).toBeGreaterThanOrEqual(76);
  const sizes = [4, 5, 6, 7, 8, 7, 6, 5];
  rings.forEach((ring, k) => {
    expect(Math.abs(ring[0]!.time - 0.6 * k)).toBeLessThanOrEqual(TIME_SLACK);
    const n = sizes[k % 8]!;
    expect(ring[0]!.projectile).toBe(k % 2 === 0 ? "miko-blossom-counter-clockwise" : "miko-blossom-clockwise");
    // The first heading of the sheet: m - 180 (n - 1) / n, with m = 135.6 - 8.6 t.
    const first = 135.6 - 8.6 * ring[0]!.time - (180 * (n - 1)) / n; // the wheel turns on until the step in which the volley is seen
    expectBearings(ring, Array.from({ length: n }, (_, j) => first + (360 / n) * j), 0.05);
    for (const shot of ring) expect(distance(shot.position, { x: 0, y: 0 })).toBeLessThan(0.3);
  });
  // The sheet's own values.
  [[0, 4, 0.6, 90], [0.6, 5, 346.44, 72], [1.2, 6, 335.28, 60], [1.8, 7, 325.83, 51.43], [2.4, 8, 317.46, 45], [3.0, 7, 315.51, 51.43], [3.6, 6, 314.64, 60], [4.2, 5, 315.48, 72]].forEach(([, n, first, gap], k) =>
    expectBearings(rings[k]!, Array.from({ length: n as number }, (_, j) => (first as number) + (gap as number) * j), 0.3), // the sheet's times are exact, a volley is seen up to two steps later (8.6 degrees/s)
  );
  // 4.8: four blossoms, 41.28 degrees before those of 0.
  expectBearings(rings[8]!, rings[0]!.map((shot) => shot.bearing - 41.28), 0.3);
});

const CORNERS = [
  { place: { x: -8, y: 10 }, toward: 308.66, triple: "miko-corner-leaf-3" },
  { place: { x: 8, y: 10 }, toward: 231.34, triple: "miko-corner-leaf-1" },
  { place: { x: -8, y: -10 }, toward: 51.34, triple: "miko-corner-leaf-1" },
  { place: { x: 8, y: -10 }, toward: 128.66, triple: "miko-corner-leaf-1" },
];
const cornerOf = (place: { x: number; y: number }) => CORNERS.findIndex((corner) => distance(corner.place, place) < 0.5);

test("Y5, Y6: every 2.4 s from 6.8 one corner's warning flies toward the centre, and from 1.2 s later four triples 0.2 s apart leave the same corner", { timeout: SLOW }, () => {
  const warnings = volleys("miko-corner-warning");
  expect(warnings.length).toBeGreaterThanOrEqual(16);
  const triples = byTime(rec.shots.filter((shot) => shot.projectile.startsWith("miko-corner-leaf")));
  const seen = new Set<number>();
  warnings.forEach((warning, beat) => {
    expect(warning).toHaveLength(1);
    expect(Math.abs(warning[0]!.time - (6.8 + 2.4 * beat))).toBeLessThanOrEqual(TIME_SLACK);
    const corner = cornerOf(warning[0]!.position);
    expect(corner).toBeGreaterThanOrEqual(0);
    seen.add(corner);
    expect(apart(warning[0]!.bearing, CORNERS[corner]!.toward)).toBeLessThan(0.05);
    [8, 8.2, 8.4, 8.6].forEach((at, k) => {
      const time = at + 2.4 * beat;
      if (time > 46.3) return;
      const fan = triples.find((group) => Math.abs(group[0]!.time - time) <= TIME_SLACK);
      expect(fan, `beat ${beat} triple ${k}`).toBeDefined();
      expect(fan).toHaveLength(3);
      expect(fan!.every((shot) => shot.projectile === CORNERS[corner]!.triple && cornerOf(shot.position) === corner)).toBe(true);
      const [low, middle, high] = fan!.map((shot) => wrap(shot.bearing - CORNERS[corner]!.toward + 180) - 180).sort((a, b) => a - b);
      expect(high! - middle!).toBeCloseTo(30, 3);
      expect(middle! - low!).toBeCloseTo(30, 3);
      expect(Math.abs(middle!)).toBeLessThanOrEqual(45 + 1e-6);
      expect(Math.abs(middle! / 5 - Math.round(middle! / 5))).toBeLessThan(1e-4); // one of 19 angles 5 degrees apart
    });
  });
  expect(seen.size).toBe(4);
  expect(warnings.length).toBe(17);
});

test("Y7 to Y14: the eight leaf fires", { timeout: SLOW }, () => expectLeafFires(rec, 46));
