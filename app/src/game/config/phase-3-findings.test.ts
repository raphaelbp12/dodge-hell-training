import { expect, test } from "vitest";
import projectilesFile from "../data/projectiles.json";
import { encounterConfigOf, primaryArchetype, projectileOf } from "./encounter";
import { resolveBearings } from "../simulation/patterns";

// Plan V53 phase 155 (D-53-2 to D-53-8): the phase-3 findings applied to the Queen.
const queenConfig = encounterConfigOf("killer-bee-queen");
const archetype = primaryArchetype(queenConfig);
const phase3 = archetype.phases[2];
const allAttacks = archetype.phases.flatMap((phase) => [
  ...phase.attacks,
  ...(phase.subPhases ?? []).flatMap((sub) => sub.attacks),
]);
const attackOf = (id: string) => allAttacks.find((attack) => attack.id === id)!;

test("only the phase 3 compass ring uses the 1.6 s, 4.5 tile white bomb", () => {
  const ring = phase3.attacks.find((attack) => attack.id === "white-bomb-compass-ring")!;
  expect(ring.projectileId).toBe("white-bomb-v3");
  expect(projectileOf(queenConfig, "white-bomb-v3")).toMatchObject({
    type: "bomb",
    damageHp: 100,
    conditions: [{ key: "dazed", seconds: 2 }],
    appearance: expect.objectContaining({ id: "white-bomb" }),
    expiration: "lifetime-only",
    hitPolicy: "once-per-shard",
    detonationRadiusTiles: 2,
    travelSeconds: 1.6,
    rangeTiles: 4.5,
  });
  expect(projectilesFile.projectiles["white-bomb-v3"].source).toMatch(/V53.*D73/);
  // Plan V56 (DC-V56-6) moved phase 1's white-bomb-targeted to white-bomb-v3.
  for (const id of ["white-bomb-ring", "target-white-bomb"]) {
    expect(attackOf(id).projectileId).toBe("white-bomb-v1");
  }
  expect(projectileOf(queenConfig, "white-bomb-v1")).toMatchObject({ travelSeconds: 0.6, rangeTiles: 1.8 });
  expect(projectileOf(queenConfig, "white-bomb-v2")).toMatchObject({
    damageHp: 120,
    travelSeconds: 0.6,
    rangeTiles: 1.8,
    detonationRadiusTiles: 3,
  });
});

test("the phase 3 bee burst is a ring of 4 arms of 3 shots, 8 degrees apart", () => {
  const burst = attackOf("bee-shot-burst-occasional");
  if (burst.pattern.kind !== "ring") throw new Error("expected ring");
  expect(burst.pattern.arms).toBe(4);
  expect(burst.pattern.clockwiseDegreesPerSecond).toBe(0);
  expect(burst.pattern.armPattern).toEqual({ kind: "spread", shots: 3, arcDegrees: 16 });
  expect(burst.marks?.bursts.flat()).toEqual([3.833, 6.9, 9.933, 13, 16]);
  // 3 shots over 16 degrees: the gap between neighbours is 8 degrees.
  const bearings = resolveBearings(burst.pattern, {
    enemyPositionTiles: { x: 0, y: 0 },
    playerPositionTiles: { x: 1, y: 0 },
    ringPhaseRadians: 0,
    volleyIndexInBurst: 0,
    burstsFired: 0,
    secondsSinceEpoch: 0,
  }).map((bearing) => (bearing.bearingRadians * 180) / Math.PI);
  expect(bearings).toHaveLength(12);
  const sorted = bearings.map((degrees) => ((degrees % 360) + 360) % 360).sort((a, b) => a - b);
  const gaps = sorted.map((degrees, i) => (i === 0 ? 360 - sorted[11] + degrees : degrees - sorted[i - 1]));
  expect(gaps.map((gap) => Math.round(gap * 1e6) / 1e6).sort((a, b) => a - b)).toEqual([
    ...Array(8).fill(8),
    ...Array(4).fill(74),
  ]);
  });

test("the phase 3 red spiral is 28 deg/s, yellow ring 9 arms, blue spirals 37.5 deg/s", () => {
  const red = attackOf("red-ball-spiral-cw");
  if (red.pattern.kind !== "ring") throw new Error("expected ring");
  expect(red.pattern.clockwiseDegreesPerSecond).toBe(28);
  const yellow = attackOf("yellow-ball-ring-frequent");
  if (yellow.pattern.kind !== "ring") throw new Error("expected ring");
  expect(yellow.pattern.arms).toBe(9);
  const blue = phase3.attacks.filter((attack) => attack.projectileId.startsWith("blue-ball"));
  expect(blue.length).toBe(2);
  expect(
    blue.map((attack) => (attack.pattern.kind === "ring" ? attack.pattern.clockwiseDegreesPerSecond : NaN)).sort(),
  ).toEqual([-37.5, 37.5]);
});
