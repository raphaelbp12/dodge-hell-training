import { expect, test } from "vitest";
import projectilesFile from "../data/projectiles.json";
import { encounterConfigOf, primaryArchetype, projectileOf } from "./encounter";
import { resolveBearings } from "../simulation/patterns";

// Plan V61: the source-backed phase-3 attacks of the original Exalted Sanctum
// EH King Bee fight.
const queenConfig = encounterConfigOf("killer-bee-queen");
const archetype = primaryArchetype(queenConfig);
const phases = archetype.phases;
const phase3 = phases[2];
const phase4 = phases[3];
const allAttacks = phases.flatMap((phase) => [
  ...phase.attacks,
  ...(phase.variants ?? []).flatMap((variant) => variant.attacks),
  ...(phase.subPhases ?? []).flatMap((sub) => sub.attacks),
]);
const attackOf = (id: string) => allAttacks.find((attack) => attack.id === id)!;
const degrees = (radians: number) => (radians * 180) / Math.PI;

test("the phase 3 and 4 compass bombs use white-bomb-v3 at 1.6 s and 2.5 tiles", () => {
  const compass = [
    "white-bomb-compass-cardinal",
    "white-bomb-compass-diagonal",
  ];
  for (const phase of [phase3, phase4])
    for (const id of compass)
      expect(phase.attacks.find((attack) => attack.id === id)!.projectileId).toBe(
        "white-bomb-v3",
      );
  expect(projectileOf(queenConfig, "white-bomb-v3")).toMatchObject({
    type: "bomb",
    damageHp: 100,
    conditions: [{ key: "dazed", seconds: 2 }],
    appearance: expect.objectContaining({ id: "white-bomb" }),
    expiration: "lifetime-only",
    hitPolicy: "once-per-shard",
    detonationRadiusTiles: 2.5,
    travelSeconds: 1.6,
    rangeTiles: 0,
  });
  expect(projectilesFile.projectiles["white-bomb-v3"].source).toMatch(/fan-game-extracted/);
  // Plan V61 moved phase 1's targeted bomb to the separate WhiteAt projectile.
  expect(attackOf("white-bomb-targeted").projectileId).toBe("white-bomb-targeted-v61");
  expect(projectileOf(queenConfig, "white-bomb-targeted-v61")).toMatchObject({
    type: "bomb",
    damageHp: 120,
    detonationRadiusTiles: 3,
    travelSeconds: 1.6,
    conditions: [{ key: "dazed", seconds: 2 }],
  });
  expect(allAttacks.map((attack) => attack.projectileId)).not.toContain("white-bomb-v1");
});

test("the phase 3 bee-shot fan fires 11 shots over 920 degrees aimed at the player every 3 s from 1 s", () => {
  const burst = attackOf("bee-shot-aimed");
  expect(burst.projectileId).toBe("bee-shot");
  expect(burst.pattern).toMatchObject({
    kind: "spread",
    shots: 11,
    arcDegrees: 920,
    aim: "player",
  });
  expect(burst.cadence).toMatchObject({
    shotsPerBurst: 1,
    shotIntervalSeconds: 0.1,
    cooldownAfterLastShotSeconds: 3,
    initialDelaySeconds: 1,
  });
  expect(projectileOf(queenConfig, "bee-shot")).toMatchObject({
    type: "bullet",
    damageHp: 80,
    speedTilesPerSecond: 5,
    motion: { kind: "linear", rangeTiles: 10 },
    conditions: [{ key: "slowed", seconds: 0.8 }],
    armorPiercing: true,
  });
  const bearings = resolveBearings(burst.pattern, {
    enemyPositionTiles: { x: 0, y: 0 },
    playerPositionTiles: { x: 1, y: 0 },
    ringPhaseRadians: 0,
    volleyIndexInBurst: 0,
    burstsFired: 0,
    secondsSinceEpoch: 0,
  }).map((bearing) => degrees(bearing.bearingRadians));
  expect(bearings).toHaveLength(11);
  bearings.forEach((bearing, index) =>
    expect(bearing).toBeCloseTo(0 - 460 + index * 92, 5),
  );
});

test("phase 3 fires the source's glaive wave, blue fans, red fan and white compass", () => {
  expect(phase3.attacks.map((attack) => attack.id)).toEqual([
    "red-glaive-wave",
    "blue-ball-fan-a",
    "blue-ball-fan-b-0",
    "blue-ball-fan-b-1",
    "blue-ball-fan-b-3",
    "red-ball-fan-spin",
    "yellow-ball-aimed",
    "bee-shot-aimed",
    "white-bomb-compass-cardinal",
    "white-bomb-compass-diagonal",
  ]);
  expect(phase3.attacks.find((attack) => attack.id === "red-glaive-wave")).toMatchObject({
    projectileId: "red-glaive-v1",
    pattern: { kind: "spread", shots: 60, arcDegrees: 354, aim: "fixed", fixedBearingDegrees: 447 },
    cadence: { shotsPerBurst: 1, cooldownAfterLastShotSeconds: 6, initialDelaySeconds: 0 },
    tuningSource: "fan-game-extracted",
  });

  const blueFanA = phase3.attacks.find((attack) => attack.id === "blue-ball-fan-a")!;
  expect(blueFanA.projectileId).toBe("blue-ball-v2");
  expect(blueFanA.pattern).toMatchObject({
    kind: "ring",
    arms: 1,
    perBurstAdvanceDegrees: 15,
    armPattern: { kind: "spread", shots: 3, arcDegrees: 240 },
  });
  if (blueFanA.pattern.kind !== "ring") throw new Error("expected ring");
  expect(blueFanA.pattern.initialPhaseRadians).toBeCloseTo((360 * Math.PI) / 180, 9);
  expect(blueFanA.cadence).toMatchObject({
    shotsPerBurst: 1,
    cooldownAfterLastShotSeconds: 0.4,
    initialDelaySeconds: 1,
  });

  const blueFanB = [
    ["blue-ball-fan-b-0", 420, 1],
    ["blue-ball-fan-b-1", 405, 1.4],
    ["blue-ball-fan-b-3", 375, 2.2],
  ] as const;
  for (const [id, initialDegrees, initialDelaySeconds] of blueFanB) {
    const attack = phase3.attacks.find((entry) => entry.id === id)!;
    expect(attack.projectileId).toBe("blue-ball-v2");
    expect(attack.pattern).toMatchObject({
      kind: "ring",
      arms: 1,
      perBurstAdvanceDegrees: -60,
      armPattern: { kind: "spread", shots: 3, arcDegrees: 240 },
    });
    if (attack.pattern.kind !== "ring") throw new Error("expected ring");
    expect(attack.pattern.initialPhaseRadians).toBeCloseTo(
      (initialDegrees * Math.PI) / 180,
      9,
    );
    expect(attack.cadence).toMatchObject({
      shotsPerBurst: 1,
      cooldownAfterLastShotSeconds: 1.6,
      initialDelaySeconds,
    });
  }

  expect(phase3.attacks.find((attack) => attack.id === "red-ball-fan-spin")).toMatchObject({
    projectileId: "red-ball",
    pattern: {
      kind: "ring",
      arms: 1,
      perBurstAdvanceDegrees: 11,
      armPattern: { kind: "spread", shots: 2, arcDegrees: 180 },
    },
    cadence: { shotsPerBurst: 1, cooldownAfterLastShotSeconds: 0.4, initialDelaySeconds: 1 },
  });
  expect(phase3.attacks.find((attack) => attack.id === "yellow-ball-aimed")).toMatchObject({
    projectileId: "yellow-ball-v1",
    pattern: { kind: "spread", shots: 9, arcDegrees: 320, aim: "player" },
    cadence: { shotsPerBurst: 1, cooldownAfterLastShotSeconds: 2.5, initialDelaySeconds: 1 },
  });
  expect(phase3.attacks.find((attack) => attack.id === "white-bomb-compass-cardinal")).toMatchObject({
    projectileId: "white-bomb-v3",
    pattern: { kind: "ring", arms: 4, emitterRadiusTiles: 5.5 },
    cadence: { shotsPerBurst: 1, cooldownAfterLastShotSeconds: 6.4, initialDelaySeconds: 1 },
  });
  const diagonal = phase3.attacks.find((attack) => attack.id === "white-bomb-compass-diagonal")!;
  expect(diagonal).toMatchObject({
    projectileId: "white-bomb-v3",
    cadence: { shotsPerBurst: 1, cooldownAfterLastShotSeconds: 6.4, initialDelaySeconds: 4.2 },
  });
  if (diagonal.pattern.kind !== "ring") throw new Error("expected ring");
  expect(diagonal.pattern.initialPhaseRadians).toBeCloseTo(Math.PI / 4, 9);
  expect(phase3.movement).toEqual({
    kind: "move-to-point",
    target: "arena-center",
    speedTilesPerSecond: 5.5,
  });
});
