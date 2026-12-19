import { expect, test } from "vitest";
import { byTime, expectLeafFires, recordPhase } from "./miko-b-test-support";
import { SLOW, TIME_SLACK, apart, distance, expectBearings, polar, wrap, type Shot } from "./miko-test-support";

// Floral Burst (damage phase) against docs/exalted-sanctum/sheets/miko.md, section 6. Numbers typed from the sheet.
const rec = recordPhase("phase-6-floral-burst", 47);
const ORIGIN = { x: 0, y: 0 };
const volleys = (projectile: string) => byTime(rec.shots.filter((shot) => shot.projectile === projectile));
/** The angle of a four-arm volley, 0 to 90 (arms are 90 apart). */
const angleOf = (volley: Shot[]) => wrap(volley[0]!.bearing) % 90;
const sameAngle = (a: number, b: number) => expect(Math.min(apart(a, b), apart(a + 90, b), apart(a, b + 90))).toBeLessThan(0.05);
const arms = (angle: number, ...turns: number[]) => [0, 90, 180, 270].flatMap((arm) => turns.map((turn) => angle + arm + turn));

test("she walks to the centre and stays; the phase lasts 46.4 s on the clock", { timeout: SLOW }, () => {
  expect(distance(rec.tracks.get("miko-dancer")!.at(-1)!.position, ORIGIN)).toBeLessThan(0.01);
  expect(rec.seconds).toBeGreaterThan(46.3);
  expect(rec.seconds).toBeLessThan(46.6);
});

test("P1, P6: warnings at +0 and +0.8 before each fan, and at +3.6 before each wall, the last one at 22.8 with no wall after it", { timeout: SLOW }, () => {
  const warnings = volleys("miko-warning");
  const times = [0, 0.8, 3.6, 6.4, 7.2, 10, 12.8, 13.6, 16.4, 19.2, 20, 22.8];
  expect(warnings).toHaveLength(times.length);
  warnings.forEach((volley, index) => {
    expect(Math.abs(volley[0]!.time - times[index]!)).toBeLessThanOrEqual(TIME_SLACK + 0.034); // the first one leaves two steps late (sheet, "Still different")
    expect(volley).toHaveLength(4);
    expect([0, 30, 60].some((angle) => apart(angleOf(volley), angle) < 0.05)).toBe(true);
    for (const shot of volley) expect(distance(shot.position, ORIGIN)).toBeLessThan(0.5);
  });
});

test("P2 to P5: 28 fan petals from the centre at 2.0, 8.4, 14.8 and 21.2, at the angle of the cycle's warnings", { timeout: SLOW }, () => {
  const warnings = volleys("miko-warning");
  [2, 8.4, 14.8, 21.2].forEach((time, cycle) => {
    const angle = angleOf(warnings[[0, 3, 6, 9][cycle]!]!);
    sameAngle(angleOf(warnings[[1, 4, 7, 10][cycle]!]!), angle);
    for (const [projectile, turns] of [["miko-fan-10", [0]], ["miko-fan-9", [-3, 3]], ["miko-fan-8", [-6, 6]], ["miko-fan-6-5", [-9, 9]]] as const) {
      const volley = volleys(projectile)[cycle]!;
      expect(Math.abs(volley[0]!.time - time)).toBeLessThanOrEqual(TIME_SLACK);
      expectBearings(volley, arms(angle, ...turns));
      for (const shot of volley) expect(distance(shot.position, ORIGIN)).toBeLessThan(0.5);
    }
  });
  expect(volleys("miko-fan-10")).toHaveLength(4);
});

test("P7, P8: walls at 5.2, 11.6 and 18.0 at the angle of the cycle's warning: one arm from the centre, six pairs of arms beside it, and no wall at 24.4", { timeout: SLOW }, () => {
  const warnings = volleys("miko-warning");
  expect(volleys("miko-wall-7")).toHaveLength(3);
  [5.2, 11.6, 18].forEach((time, cycle) => {
    const angle = angleOf(warnings[[2, 5, 8][cycle]!]!);
    const centre = volleys("miko-wall-7")[cycle]!;
    expect(Math.abs(centre[0]!.time - time)).toBeLessThanOrEqual(TIME_SLACK);
    expectBearings(centre, arms(angle, 0));
    [["miko-wall-6", 0.22], ["miko-wall-5", 0.36], ["miko-wall-4", 0.58], ["miko-wall-3", 0.81], ["miko-wall-2", 1.03], ["miko-wall-1", 1.17]].forEach(([projectile, d]) => {
      const volley = volleys(projectile as string)[cycle]!;
      expect(Math.abs(volley[0]!.time - time)).toBeLessThanOrEqual(TIME_SLACK);
      expect(volley).toHaveLength(8);
      // Each arm has one shot to its left and one to its right, d from the centre, side by side.
      for (const heading of arms(angle, 0))
        for (const side of [-90, 90]) {
          const spot = polar(d as number, heading + side);
          expect(volley.filter((shot) => apart(shot.bearing, heading) < 0.05 && distance(shot.position, spot) < 0.05 + 7 * TIME_SLACK)).toHaveLength(1);
        }
    });
  });
});

test("P9 to P16: the eight leaf fires", { timeout: SLOW }, () => expectLeafFires(rec, 46));

test("P17: five spikes 72 degrees apart from each of two helpers on a circle of 2 tiles, every 3.2 s from 8.9", { timeout: SLOW }, () => {
  const rings = byTime(rec.shots.filter((shot) => shot.projectile === "miko-ring-spike-70"));
  expect(rings).toHaveLength(12);
  rings.forEach((ring, k) => {
    expect(Math.abs(ring[0]!.time - (8.9 + 3.2 * k))).toBeLessThanOrEqual(TIME_SLACK);
    expect(ring).toHaveLength(10);
    for (const angle of [24, 96, 168, 240, 312]) expect(ring.filter((shot) => apart(shot.bearing, angle) < 0.05)).toHaveLength(2);
    for (const helper of [0, 180]) {
      const place = polar(2, 43.1 * (8.9 + 3.2 * k) + helper);
      expect(ring.filter((shot) => distance(shot.position, place) < 0.1)).toHaveLength(5);
    }
  });
  expect(distance(rings[0]![0]!.position, { x: 1.833, y: 0.8 })).toBeLessThan(0.1);
  expect(distance(rings[1]![0]!.position, { x: -1.897, y: 0.634 })).toBeLessThan(0.1);
  expect(distance(rings[2]![0]!.position, { x: 0.983, y: -1.742 })).toBeLessThan(0.1);
});

test("P18: the same from two helpers on a circle of 7.5 tiles, turning back, from 10.5", { timeout: SLOW }, () => {
  const rings = byTime(rec.shots.filter((shot) => shot.projectile === "miko-ring-spike-80"));
  expect(rings).toHaveLength(12);
  rings.forEach((ring, k) => {
    expect(Math.abs(ring[0]!.time - (10.5 + 3.2 * k))).toBeLessThanOrEqual(TIME_SLACK);
    expect(ring).toHaveLength(10);
    for (const angle of [24, 96, 168, 240, 312]) expect(ring.filter((shot) => apart(shot.bearing, angle) < 0.05)).toHaveLength(2);
    for (const helper of [0, 180]) {
      const place = polar(7.5, -26.8 * (10.5 + 3.2 * k) + helper);
      expect(ring.filter((shot) => distance(shot.position, place) < 0.1)).toHaveLength(5);
    }
  });
  expect(distance(rings[0]![0]!.position, { x: 1.482, y: 7.352 })).toBeLessThan(0.1);
  expect(distance(rings[1]![0]!.position, { x: 7.442, y: -0.935 })).toBeLessThan(0.1);
  expect(distance(rings[2]![0]!.position, { x: -0.382, y: -7.49 })).toBeLessThan(0.1);
});

test("the cycle's angle is drawn anew in each fight: 0, 30 and 60 all come up", { timeout: SLOW }, () => {
  const seen = new Set<number>();
  for (let seed = 1; seed <= 12; seed++) {
    const other = recordPhase("phase-6-floral-burst", 1, { seed });
    seen.add(Math.round(angleOf(byTime(other.shots.filter((shot) => shot.projectile === "miko-warning"))[0]!)) % 90);
  }
  expect([...seen].sort((a, b) => a - b)).toEqual([0, 30, 60]);
});
