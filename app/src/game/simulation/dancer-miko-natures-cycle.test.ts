import { expect, test } from "vitest";
import { SLOW, TIME_SLACK, distance, expectBearings, placeAt, polar, record, volleysOf, wrap } from "./miko-test-support";

// Nature's Cycle (damage phase) against docs/exalted-sanctum/sheets/miko.md, section 2. Numbers typed from the sheet.
const rec = record({ phase: "phase-2-natures-cycle", seconds: 12 });

test("she follows the source's circle of 6.1 tiles at 27.69 degrees/s from 1 s on", { timeout: SLOW }, () => {
  for (let time = 1; time <= 11.9; time += 0.1) expect(distance(placeAt(rec, "miko-dancer", time), polar(6.1, (360 / 13) * time))).toBeLessThan(0.1);
});

test("N1: two mines 20 degrees apart every 0.6 s from her place, the pair turning back 16.7 degrees each time", { timeout: SLOW }, () => {
  const volleys = volleysOf(rec, "miko-mine-sick");
  expect(volleys.length).toBeGreaterThanOrEqual(19);
  volleys.forEach((volley, index) => {
    expect(Math.abs(volley[0]!.time - index * 0.6)).toBeLessThanOrEqual(TIME_SLACK);
    expectBearings(volley, [190 - 16.7 * index, 210 - 16.7 * index]);
  });
  expect(distance(volleys[0]![0]!.position, { x: 0, y: 0 })).toBeLessThan(0.2); // she has walked one step
  // The source's place at 1.2 s is (5.102, 3.343); she is within a tenth of a tile of it by then.
  expect(distance(volleys[2]![0]!.position, { x: 5.102, y: 3.343 })).toBeLessThan(0.3);
});

test("N2, N3: ten stars 36 degrees apart, one volley of each kind every 1.4 s from 1.8 s", { timeout: SLOW }, () => {
  for (const [projectile, places] of [
    ["miko-star-clockwise", [{ x: 3.934, y: 4.662 }, { x: 0.147, y: 6.098 }, { x: -3.704, y: 4.847 }]],
    ["miko-star-counter-clockwise", [{ x: 3.934, y: 4.662 }, { x: 0.147, y: 6.098 }, { x: -3.704, y: 4.847 }]],
  ] as const) {
    const volleys = volleysOf(rec, projectile);
    expect(volleys.length).toBeGreaterThanOrEqual(7);
    volleys.forEach((volley, index) => {
      expect(volley).toHaveLength(10);
      expect(Math.abs(volley[0]!.time - (1.8 + 1.4 * index))).toBeLessThanOrEqual(TIME_SLACK);
      const headings = volley.map((shot) => shot.bearing).sort((a, b) => a - b);
      for (let k = 1; k < 10; k++) expect(headings[k]! - headings[k - 1]!).toBeCloseTo(36, 3);
    });
    places.forEach((place, index) => expect(distance(volleys[index]![0]!.position, place)).toBeLessThan(0.3));
  }
});

test("N4: three short scythes 120 degrees apart from the centre every 0.2 s, turning on 10 degrees each time", { timeout: SLOW }, () => {
  const volleys = volleysOf(rec, "miko-scythe-stop");
  expect(volleys.length).toBeGreaterThanOrEqual(55);
  volleys.forEach((volley, index) => {
    expect(Math.abs(volley[0]!.time - index * 0.2)).toBeLessThanOrEqual(TIME_SLACK);
    expectBearings(volley, [359, 119, 239].map((arm) => arm + 10 * index));
    for (const shot of volley) expect(distance(shot.position, { x: 0, y: 0 })).toBeLessThan(0.5);
  });
});

test("N5: five waiting scythes on a circle of 7 tiles every 0.2 s, flying outward, turning on 5 degrees each time", { timeout: SLOW }, () => {
  const volleys = volleysOf(rec, "miko-scythe-wait");
  expect(volleys.length).toBeGreaterThanOrEqual(55);
  volleys.forEach((volley, index) => {
    expect(Math.abs(volley[0]!.time - index * 0.2)).toBeLessThanOrEqual(TIME_SLACK);
    const angles = [0, 72, 144, 216, 288].map((arm) => arm + 5 + 5 * index);
    expectBearings(volley, angles);
    for (const angle of angles) expect(Math.min(...volley.map((shot) => distance(shot.position, polar(7, angle))))).toBeLessThan(0.5);
  });
  expect(distance(volleys[0]!.find((shot) => Math.abs(shot.bearing - 5) < 0.1)!.position, { x: 6.973, y: 0.61 })).toBeLessThan(0.1);
});

test("N6: four ring stars in from 10 tiles out, a pair of headings each, every 2 s from 7 s, on a wheel turning back 18.7 degrees/s", { timeout: SLOW }, () => {
  const volleys = volleysOf(rec, "miko-ring-star");
  expect(volleys.length).toBeGreaterThanOrEqual(3);
  volleys.forEach((volley, index) => {
    const time = 7 + 2 * index;
    expect(Math.abs(volley[0]!.time - time)).toBeLessThanOrEqual(TIME_SLACK);
    const arms = [0, 90, 180, 270].map((arm) => 45 + arm - 18.7 * time);
    expectBearings(volley, arms.flatMap((arm) => [wrap(arm - 154), wrap(arm - 134)]), 0.5);
    for (const arm of arms) expect(Math.min(...volley.map((shot) => distance(shot.position, polar(10, arm))))).toBeLessThan(0.5);
  });
  // The source's first volley: (0.715, -9.974) -> 120.1 and 140.1.
  expect(volleys[0]!.some((shot) => distance(shot.position, { x: 0.715, y: -9.974 }) < 0.5 && Math.abs(shot.bearing - 120.1) < 0.5)).toBe(true);
});
