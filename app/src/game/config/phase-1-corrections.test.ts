import { expect, test } from "vitest";
import { encounterConfigOf, primaryArchetype } from "./encounter";
import { resolveBearings } from "../simulation/patterns";

// Plan V56 phase 161, steps 161.2 and 161.3 (DC-V56-4 to DC-V56-10): the phase-1 corrections to the Queen.
const config = encounterConfigOf("killer-bee-queen");
const phases = primaryArchetype(config).phases;
const phase1 = phases[0];
const attackOf = (phase: (typeof phases)[number], id: string) =>
  phase.attacks.find((attack) => attack.id === id)!;
const degrees = (radians: number) => (radians * 180) / Math.PI;
const bearingsDegrees = (id: string, player: { x: number; y: number }) =>
  resolveBearings(attackOf(phase1, id).pattern, {
    enemyPositionTiles: { x: 0, y: 0 },
    playerPositionTiles: player,
    ringPhaseRadians: 0,
    volleyIndexInBurst: 0,
    burstsFired: 0,
    secondsSinceEpoch: 0,
  }).map((bearing) => degrees(bearing.bearingRadians));
const burstTimes = (id: string) => attackOf(phase1, id).marks!.bursts.map((burst) => burst[0]);

test("blue-bomb takes 1.6 s and 1.8 tiles", () => {
  expect(config.projectiles["blue-bomb"]).toMatchObject({ travelSeconds: 1.6, rangeTiles: 1.8 });
});

test("phase 1's blue bomb ring has 4 arms", () => {
  expect(attackOf(phase1, "blue-bomb-ring").pattern).toMatchObject({ kind: "ring", arms: 4 });
});

test("phase 1's targeted white bomb uses white-bomb-v3, phase 2's white bombs still use white-bomb-v1 at 0.6 s", () => {
  expect(attackOf(phase1, "white-bomb-targeted").projectileId).toBe("white-bomb-v3");
  const phase2Ids = JSON.stringify(phases[1]).match(/white-bomb-v\d/g) ?? [];
  expect(phase2Ids.length).toBeGreaterThan(0);
  expect(new Set(phase2Ids)).toEqual(new Set(["white-bomb-v1"]));
  expect(config.projectiles["white-bomb-v1"]).toMatchObject({ travelSeconds: 0.6 });
});

test.each(["red-stinger-spread", "yellow-stinger-spread"])(
  "one %s volley fires 6 bullets in 3 pairs 120 degrees apart, a pair centred on the player",
  (id) => {
    const bearings = bearingsDegrees(id, { x: 0, y: 4 });
    expect(bearings).toHaveLength(6);
    [90, 210, 330].forEach((centre, arm) => {
      expect(bearings[arm * 2]).toBeCloseTo(centre - 5.5, 6);
      expect(bearings[arm * 2 + 1]).toBeCloseTo(centre + 5.5, 6);
    });
  },
);

test("one blue stinger volley fires 3 bullets 9 degrees apart, centred on the player", () => {
  const bearings = bearingsDegrees("blue-stinger-spread", { x: 0, y: 4 });
  expect(bearings).toHaveLength(3);
  expect(bearings[0]).toBeCloseTo(81, 6);
  expect(bearings[1]).toBeCloseTo(90, 6);
  expect(bearings[2]).toBeCloseTo(99, 6);
});

test("the red and blue stinger mark lists repeat no time", () => {
  for (const id of ["red-stinger-spread", "blue-stinger-spread"]) {
    const times = burstTimes(id);
    expect(new Set(times).size).toBe(times.length);
  }
});
