import { expect, test } from "vitest";
import { encounterConfigOf, primaryArchetype } from "./encounter";
import { resolveBearings } from "../simulation/patterns";

// Plan V61: the source-backed phase-1 attacks of the original Exalted Sanctum
// EH King Bee fight.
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

test("blue-bomb travels 1.6 s from the ring at range 0", () => {
  expect(config.projectiles["blue-bomb"]).toMatchObject({
    travelSeconds: 1.6,
    rangeTiles: 0,
    detonationRadiusTiles: 2,
    damageHp: 80,
  });
});

test("phase 1's blue bomb ring has 4 arms at emitter radius 2", () => {
  expect(attackOf(phase1, "blue-bomb-ring").pattern).toMatchObject({
    kind: "ring",
    arms: 4,
    emitterRadiusTiles: 2,
  });
});

test("phase 1's targeted white bomb uses white-bomb-targeted-v61 at the WhiteAt values", () => {
  expect(attackOf(phase1, "white-bomb-targeted").projectileId).toBe("white-bomb-targeted-v61");
  expect(attackOf(phase1, "white-bomb-targeted").target).toBe("player");
  expect(config.projectiles["white-bomb-targeted-v61"]).toMatchObject({
    type: "bomb",
    travelSeconds: 1.6,
    damageHp: 120,
    detonationRadiusTiles: 3,
    conditions: [{ key: "dazed", seconds: 2 }],
  });
  expect(config.projectiles["white-bomb-targeted-v61"]).toMatchObject({
    rangeTiles: expect.any(Number),
  });
  expect(
    phases.flatMap((phase) => phase.attacks.map((attack) => attack.projectileId)),
  ).not.toContain("white-bomb-v1");
});

test.each([
  ["red-stinger-spread", 6, 1180],
  ["yellow-stinger-spread", 4, 696],
] as const)(
  "one %s volley fires %i bullets across the source's %i degree fan centred on the player",
  (id, shots, arc) => {
    expect(attackOf(phase1, id).pattern).toMatchObject({
      kind: "spread",
      shots,
      arcDegrees: arc,
      aim: "player",
    });
    const bearings = bearingsDegrees(id, { x: 0, y: 4 });
    expect(bearings).toHaveLength(shots);
    const step = arc / (shots - 1);
    bearings.forEach((bearing, index) =>
      expect(bearing).toBeCloseTo(90 - arc / 2 + index * step, 6),
    );
  },
);

test("one blue stinger volley fires 3 bullets 9 degrees apart, centred on the player", () => {
  const bearings = bearingsDegrees("blue-stinger-spread", { x: 0, y: 4 });
  expect(bearings).toHaveLength(3);
  expect(bearings[0]).toBeCloseTo(81, 6);
  expect(bearings[1]).toBeCloseTo(90, 6);
  expect(bearings[2]).toBeCloseTo(99, 6);
});

test("the phase 1 stinger spreads fire in sync on a 2004 ms cadence with no mark list", () => {
  for (const id of ["red-stinger-spread", "yellow-stinger-spread", "blue-stinger-spread"]) {
    const attack = attackOf(phase1, id);
    expect(attack.marks).toBeUndefined();
    expect(attack.cadence).toMatchObject({
      shotsPerBurst: 1,
      shotIntervalSeconds: 0.1,
      cooldownAfterLastShotSeconds: 2.004,
      initialDelaySeconds: 0,
    });
  }
});
