import { expect, test } from "vitest";
import { SLOW, TIME_SLACK, apart, distance, expectBearings, phaseOf, placeAt, polar, record, shotsAt, volleysOf, wrap } from "./miko-test-support";

// Life's Everlasting Bloom (lantern phase) against docs/exalted-sanctum/sheets/miko.md, section 5. Numbers typed from the sheet.
const ID = "phase-5-lifes-everlasting-bloom";
const rec = record({ phase: ID, seconds: 15 });
/** Bloom volleys are ten petals 36 degrees apart. */
const tenApart = (volley: { bearing: number }[]) => {
  expect(volley).toHaveLength(10);
  const headings = volley.map((shot) => shot.bearing).sort((a, b) => a - b);
  for (let k = 1; k < 10; k++) expect(headings[k]! - headings[k - 1]!).toBeCloseTo(36, 3);
};
/** The volley whose first shot is nearest to `place`, among those at `time`. */
const at = (projectile: string, time: number, place: { x: number; y: number }) =>
  shotsAt(rec, projectile, time).filter((shot) => distance(shot.position, place) < 0.35);

test("it is a lantern phase of 60 s with Sick and Drought", { timeout: SLOW }, () => {
  const phase = phaseOf(ID);
  expect(phase.exitAfterClockSeconds).toBe(60);
  expect(phase.playerConditions).toEqual(["sick", "drought"]);
});

test("she reaches (0.659, -0.417) at 0.6 s and then circles at radius 0.78, 53.8 degrees/s counter-clockwise", { timeout: SLOW }, () => {
  expect(distance(placeAt(rec, "miko-dancer", 0.6), { x: 0.659, y: -0.417 })).toBeLessThan(0.1);
  for (let time = 0.8; time <= 14.9; time += 0.1) expect(distance(placeAt(rec, "miko-dancer", time), polar(0.78, -53.8 * time))).toBeLessThan(0.1);
});

test("the lantern (born with the phase, at the centre) chases a circle of 5.1 tiles turning 13 degrees/s clockwise from 80 degrees, and is on it from 1.85 s", { timeout: SLOW }, () => {
  for (const [time, at] of [[0.5, { x: 0.166, y: 1.49 }], [1, { x: 0.085, y: 2.985 }], [1.5, { x: -0.416, y: 4.387 }]] as const)
    expect(distance(placeAt(rec, "miko-lantern", time), at), `at ${time}`).toBeLessThan(0.15);
  for (let time = 1.9; time <= 14.9; time += 0.1) expect(distance(placeAt(rec, "miko-lantern", time), polar(5.1, 80 + 13 * time)), `at ${time}`).toBeLessThan(0.15);
  expect(distance(placeAt(rec, "miko-lantern", 5), { x: -4.178, y: 2.925 })).toBeLessThan(0.15);
  expect(distance(placeAt(rec, "miko-lantern", 10), { x: -4.417, y: -2.55 })).toBeLessThan(0.15);
});

test("B1: three helpers on a circle of 2.75 tiles bloom ten petals 36 degrees apart every second from 1.6 s", { timeout: SLOW }, () => {
  for (const [time, places] of [
    [1.6, [{ x: 1.434, y: 2.346 }, { x: -2.749, y: 0.069 }, { x: 1.315, y: -2.415 }]],
    [2.6, [{ x: -0.247, y: 2.739 }, { x: -2.248, y: -1.584 }, { x: 2.496, y: -1.155 }]],
    [3.6, [{ x: -1.832, y: 2.051 }, { x: -0.861, y: -2.612 }, { x: 2.692, y: 0.56 }]],
  ] as const)
    for (const place of places) tenApart(at("miko-burst-petal", time, place));
  for (let v = 0; v < 12; v++) for (let i = 0; i < 3; i++) {
    const angle = 120 * i + 36.6 * (1.6 + v);
    tenApart(at("miko-burst-petal", 1.6 + v, polar(2.75, angle)));
  }
});

test("B2: five helpers on a circle of 9 tiles bloom ten petals every second from 1.6 s", { timeout: SLOW }, () => {
  for (const [time, place] of [
    [1.6, { x: 8.981, y: -0.584 }], [1.6, { x: 3.331, y: 8.361 }], [1.6, { x: -6.923, y: 5.751 }], [1.6, { x: -7.609, y: -4.807 }], [1.6, { x: 2.22, y: -8.722 }],
    [2.6, { x: 8.349, y: -3.36 }], [3.6, { x: -3.389, y: -8.338 }],
  ] as const) tenApart(at("miko-burst-petal", time, place));
  for (let v = 0; v < 12; v++) for (let i = 0; i < 5; i++) tenApart(at("miko-burst-petal", 1.6 + v, polar(9, 25.4 + 72 * i - 18.2 * (1.6 + v))));
});

test("B3: eight scythes 45 degrees apart from her every 1.2 s, two wheels 0.6 s apart, from 7.5 and 8.1 s", { timeout: SLOW }, () => {
  const volleys = volleysOf(rec, "miko-scythe-3");
  expect(Math.abs(volleys[0]![0]!.time - 8.1)).toBeLessThanOrEqual(TIME_SLACK);
  expectBearings(volleys[0]!, [0, 45, 90, 135, 180, 225, 270, 315]);
  expect(distance(volleys[0]![0]!.position, { x: 0.192, y: -0.756 })).toBeLessThan(0.15);
  expectBearings(volleys[1]!, [18, 63, 108, 153, 198, 243, 288, 333]);
  expect(Math.abs(volleys[1]![0]!.time - 8.7)).toBeLessThanOrEqual(TIME_SLACK);
  expect(distance(volleys[1]![0]!.position, { x: -0.242, y: -0.742 })).toBeLessThan(0.15);
  expectBearings(volleys[2]!, [0, 45, 90, 135, 180, 225, 270, 315]);
  expect(Math.abs(volleys[2]![0]!.time - 9.3)).toBeLessThanOrEqual(TIME_SLACK);
  expect(volleys.length).toBeGreaterThanOrEqual(5);
});

test("B4, B5: every 2.4 s a warning flies from one of the four corners toward the centre and 1.2 s and 1.6 s later a triple of leaves 30 degrees apart follows from the same corner", { timeout: SLOW }, () => {
  const corners = [
    { x: -8, y: 10, toward: 308.66, leaf: "miko-corner-leaf-3" },
    { x: 8, y: 10, toward: 231.34, leaf: "miko-corner-leaf-1" },
    { x: -8, y: -10, toward: 51.34, leaf: "miko-corner-leaf-1" },
    { x: 8, y: -10, toward: 128.66, leaf: "miko-corner-leaf-1" },
  ];
  const seen = new Set<number>();
  for (let beat = 0; beat < 6; beat++) {
    const time = 2.4 * beat;
    const warning = rec.shots.filter((shot) => shot.projectile === "miko-corner-warning" && Math.abs(shot.time - time) <= TIME_SLACK);
    expect(warning).toHaveLength(1);
    const corner = corners.findIndex((c) => distance(warning[0]!.position, c) < 0.5 && apart(warning[0]!.bearing, c.toward) < 0.05);
    expect(corner, `corner of beat ${beat}`).toBeGreaterThanOrEqual(0);
    seen.add(corner);
    for (const later of [1.2, 1.6]) {
      const leaves = shotsAt(rec, corners[corner]!.leaf, time + later).filter((shot) => distance(shot.position, corners[corner]!) < 0.5);
      expect(leaves, `triple at ${time + later}`).toHaveLength(3);
      const turns = leaves.map((shot) => wrap(shot.bearing - corners[corner]!.toward + 180) - 180).sort((a, b) => a - b);
      expect(turns[1]! - turns[0]!).toBeCloseTo(30, 3);
      expect(turns[2]! - turns[1]!).toBeCloseTo(30, 3);
      expect(Math.abs(turns[1]!)).toBeLessThanOrEqual(45 + 1e-6);
    }
  }
  expect(seen.size).toBeGreaterThanOrEqual(2);
  // The sheet (section B4) types the bearing of each corner: A (-8, 10) 308.66, B (8, 10) 231.34, C (-8, -10) 51.34, D (8, -10) 128.66.
  const sheet: Record<string, number> = { "-1,1": 308.66, "1,1": 231.34, "-1,-1": 51.34, "1,-1": 128.66 };
  for (const shot of rec.shots.filter((one) => one.projectile === "miko-corner-warning"))
    expect(shot.bearing, `warning at ${shot.time}`).toBeCloseTo(sheet[`${Math.sign(shot.position.x)},${Math.sign(shot.position.y)}`]!, 1);
});

test("B4: the corner is never the same twice in a row, over 20 beats (neverRepeats, gap E16)", { timeout: SLOW }, () => {
  const long = record({ phase: ID, seconds: 49 });
  const warnings = long.shots.filter((shot) => shot.projectile === "miko-corner-warning");
  expect(warnings).toHaveLength(21);
  const cornerOf = (shot: (typeof warnings)[number]) => `${Math.sign(shot.position.x)},${Math.sign(shot.position.y)}`;
  for (let beat = 1; beat < warnings.length; beat++)
    expect(cornerOf(warnings[beat]!), `beat ${beat}`).not.toBe(cornerOf(warnings[beat - 1]!));
});
