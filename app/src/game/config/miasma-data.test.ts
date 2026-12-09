import { expect, test } from "vitest";
import {
  AUTHORED_APPEARANCES,
  AUTHORED_ARCHETYPES,
  AUTHORED_PROJECTILES,
  type CadencedAuthoredAttack,
} from "./data";
import { encounterConfigOf, projectileOf } from "./encounter";
import encounterData from "../data/encounter.json";
import arenaData from "../data/arena.json";
import fingerprint from "./rules-fingerprint.json";

// Plan V45 phase 136, step 136.1: every value comes from docs/miasma-encounter.md v1.
// Seconds are steps / 60 (sheet section 1).
const CONFIG = encounterConfigOf("miasma");
const sec = (steps: number) => steps / 60;
const CUBE = AUTHORED_ARCHETYPES["miasma-cube"];
/** The sole phase, with its attacks typed as the cadenced attacks every Miasma entity authors. */
const phase = (id: string) => {
  const sole = AUTHORED_ARCHETYPES[id].phases[0];
  return { ...sole, attacks: sole.attacks as readonly CadencedAuthoredAttack[] };
};
const spawnsOf = (id: string) => (CUBE.phases[0].spawns ?? []).filter((s) => s.archetype === id);

test("identity, arena, player and capacity match sheet section 2", () => {
  const entry = encounterData.encounters.miasma;
  expect(entry.rulesVersion).toBe("miasma-paladin-v1");
  expect(entry.displayName).toBe("Miasma");
  expect(entry.primaryArchetype).toBe("miasma-cube");
  expect(entry.playerSpawnTiles).toEqual({ x: -12, y: 9 });
  expect(entry.maxConcurrentMinions).toBeGreaterThanOrEqual(33);
  expect(entry.spawns).toMatchObject({
    archetype: "miasma-cube",
    firstSpawnSeconds: 0,
    everySeconds: null,
    maxConcurrent: 1,
    placement: { rule: "arena-offset", offsetTiles: { x: -1.5, y: 0.5 } },
  });
  expect(entry.session).toMatchObject({ startCountdownSeconds: 3, retryCountdownSeconds: 0 });
  expect(arenaData.arenas[entry.arenaId as keyof typeof arenaData.arenas]).toEqual({
    kind: "square",
    centerTiles: { x: 0, y: 0 },
    halfWidthTiles: 30,
    hazards: [],
  });
});

test("no Miasma entity has health, contact damage or blocks the player", () => {
  for (const id of ["miasma-cube", "miasma-portal", "miasma-gun"]) {
    const archetype = AUTHORED_ARCHETYPES[id];
    expect(archetype.health).toBeUndefined();
    expect(archetype.contactDamageHp).toBe(0);
    expect(archetype.contactConditions).toEqual([]);
    expect(archetype.blocksPlayer).toBe(false);
  }
});

test("the portals are 24 offsets in bottom, right, top, left arm order, near to far", () => {
  const [spawn] = spawnsOf("miasma-portal");
  expect(spawn.count).toBe(24);
  const placement = spawn.placement;
  if (placement.kind !== "offsets-from-owner") throw new Error("offsets expected");
  expect(placement.headingFromOwnerBearingOffsetDegrees).toBe(-90);
  const near = [0, 1, 2, 3, 4, 5];
  const expected = [
    ...near.map((i) => ({ x: 0, y: 3.5 + 2 * i })),
    ...near.map((i) => ({ x: 4 + 2 * i, y: 0.5 })),
    ...near.map((i) => ({ x: 0, y: -3.5 - 2 * i })),
    ...near.map((i) => ({ x: -4 - 2 * i, y: 0.5 })),
  ];
  expect(placement.instances.map((i) => i.offsetTiles)).toEqual(expected);
  expect(placement.instances.some((i) => i.headingDegrees !== undefined)).toBe(false);
});

test("the guns are 9 offsets with the sheet's headings and one delayed instance", () => {
  const [spawn] = spawnsOf("miasma-gun");
  expect(spawn.count).toBe(9);
  const placement = spawn.placement;
  if (placement.kind !== "offsets-from-owner") throw new Error("offsets expected");
  expect(placement.instances.map((i) => [i.offsetTiles.x, i.offsetTiles.y, i.headingDegrees])).toEqual([
    [-14, -15.515625, 90],
    [-16, 13, 0],
    [-15, 14, 0],
    [-14, 15, 0],
    [-13, 16, 0],
    [13, -16, 180],
    [14, -15, 180],
    [15, -14, 180],
    [16, -13, 180],
  ]);
  expect(placement.instances.map((i) => i.initialAttackDelaySeconds)).toEqual([
    sec(5), undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
  ]);
  expect(phase("miasma-gun").attacks[0].cadence.initialDelaySeconds).toBeCloseTo(sec(1), 12);
});

test("the cube authors two six-arm grey rings 24 steps apart, 130-step cooldown, -10 degrees per burst", () => {
  const [a, b] = phase("miasma-cube").attacks;
  for (const [attack, delay, phaseDeg] of [[a, 1, 0], [b, 25, -30]] as const) {
    expect(attack.projectile).toBe("miasma-grey");
    expect(attack.tuningSource).toBe("encounter-sheet");
    expect(attack.pattern).toMatchObject({
      kind: "ring",
      arms: 6,
      emitterRadiusTiles: 0,
      initialPhaseDegrees: phaseDeg,
      clockwiseDegreesPerSecond: 0,
      perBurstAdvanceDegrees: -10,
    });
    expect(attack.cadence.initialDelaySeconds).toBeCloseTo(sec(delay), 12);
    expect(attack.cadence.cooldownAfterLastShotSeconds).toBeCloseTo(sec(130), 12);
  }
});

test("the portal moves as a square loop and authors the green and blue attacks", () => {
  const portal = phase("miasma-portal");
  expect(portal.movement).toMatchObject({
    kind: "square-loop",
    speedFromInitialOwnerDistancePerSecond: 0.6,
  });
  const movement = portal.movement as { startAfterSeconds: number; firstTurnAfterSeconds: number; turnIntervalSeconds: number };
  expect(movement.startAfterSeconds).toBeCloseTo(sec(100), 12);
  expect(movement.firstTurnAfterSeconds).toBeCloseTo(sec(200), 12);
  expect(movement.turnIntervalSeconds).toBeCloseTo(sec(200), 12);

  const [green, blue] = portal.attacks;
  expect(green.projectile).toBe("miasma-green");
  expect(green.pattern).toMatchObject({
    kind: "one-of",
    patterns: [
      { kind: "spread", shots: 1, aim: "player" },
      { kind: "scatter", shots: 1, aim: "owner", offsetChoicesDegrees: [0, -1, -2, -3] },
    ],
  });
  expect(green.cadence.initialDelaySeconds).toBeCloseTo(1, 12);
  expect(green.cadence.cooldownChoicesSeconds?.map((s) => Math.round(s * 60))).toEqual([120, 160, 200]);
  expect(green.cadence.cooldownStepRamp).toEqual({
    startSeconds: 1.5,
    everySeconds: 1,
    shortenSeconds: expect.closeTo(sec(1), 12),
    maxShortenSeconds: expect.closeTo(sec(100), 12),
  });

  expect(blue.projectile).toBe("miasma-blue");
  expect(blue.minimumOwnerDistanceTiles).toBe(8.75);
  expect(blue.pattern).toMatchObject({ kind: "ring", arms: 3, emitterRadiusTiles: 0, aim: "front", offsetDegrees: 90 });
  expect(blue.cadence.initialDelaySeconds).toBeCloseTo(sec(150), 12);
  expect(blue.cadence.cooldownAfterLastShotSeconds).toBeCloseTo(sec(50), 12);
});

test("the gun authors a two-laser front spread every 40 steps", () => {
  const [laser] = phase("miasma-gun").attacks;
  expect(laser.projectile).toBe("miasma-laser");
  expect(laser.pattern).toMatchObject({
    kind: "spread",
    shots: 2,
    arcDegrees: 90,
    aim: "front",
    offsetDegrees: -45,
    emitterRadiusTiles: 0,
  });
  expect(laser.cadence.cooldownAfterLastShotSeconds).toBeCloseTo(sec(40), 12);
});

// Damage is rawDamage * 775 / 20 (DC-V45-7).
const SHEET = {
  "miasma-grey": { raw: 2, speed: 3, shape: "beveled-octagon", w: 0.6, h: 0.6, motion: { kind: "linear", rangeTiles: 15 } },
  "miasma-green": { raw: 4, speed: 3, shape: "beveled-octagon", w: 0.6, h: 0.6, motion: { kind: "linear", rangeTiles: 15 } },
  "miasma-blue": { raw: 2, speed: 2, shape: "beveled-octagon", w: 0.6, h: 0.6, motion: { kind: "boomerang", reversalAgeSeconds: 0.75, lifetimeSeconds: 1.5 } },
  "miasma-laser": { raw: 6, speed: 15, shape: "rectangle", w: 1, h: 0.35, motion: { kind: "linear", rangeTiles: 75 } },
} as const;

test.each(Object.entries(SHEET))("%s matches sheet section 8", (id, row) => {
  const projectile = AUTHORED_PROJECTILES[id];
  expect(projectile.type).toBe("bullet");
  if (projectile.type !== "bullet") return;
  expect(projectile.damageHp).toBeCloseTo((row.raw * 775) / 20, 9);
  expect(projectile.speedTilesPerSecond).toBe(row.speed);
  expect(projectile.armorPiercing).toBe(false);
  expect(projectile.conditions).toEqual([]);
  expect(projectile.expiration).toBe("lifetime-only");
  expect(projectile.hitPolicy).toBe("once-per-shard");
  expect(projectile.motion).toEqual(row.motion);
  expect(projectile.body).toEqual({ shape: row.shape, widthTiles: row.w, heightTiles: row.h });
  expect(projectile.source).toBe("docs/miasma-encounter.md v1");
  expect(projectileOf(CONFIG, id).appearance?.id).toBe(id);
  expect(AUTHORED_APPEARANCES.appearances[id]).toBeDefined();
});

test("the bodies are the sheet's placeholders", () => {
  expect(AUTHORED_ARCHETYPES["miasma-cube"].body).toMatchObject({ shape: "beveled-octagon", widthTiles: 2, heightTiles: 2 });
  expect(AUTHORED_ARCHETYPES["miasma-portal"].body).toMatchObject({ shape: "beveled-octagon", widthTiles: 0.8, heightTiles: 0.8 });
  expect(AUTHORED_ARCHETYPES["miasma-gun"].body).toMatchObject({ shape: "beveled-octagon", widthTiles: 1, heightTiles: 1 });
});

test("the rules fingerprint gains miasma and keeps the other encounters' versions", () => {
  expect(fingerprint.miasma.rulesVersion).toBe("miasma-paladin-v1");
  expect(fingerprint.loom.rulesVersion).toBe("loom-paladin-v1");
  expect(fingerprint["killer-bee-queen"].rulesVersion).toBe("killer-bee-queen-nest-paladin-v20");
  expect(fingerprint["crystal-worm"].rulesVersion).toBe("crystal-worm-child-solo-paladin-v3");
});
