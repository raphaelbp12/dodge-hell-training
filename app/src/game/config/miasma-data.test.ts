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

// Every value comes from docs/miasma-encounter.md v2 (v1: plan V45 phase 136).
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
  expect(entry.rulesVersion).toBe("miasma-paladin-v3");
  expect(entry.displayName).toBe("Miasma");
  expect(entry.primaryArchetype).toBe("miasma-cube");
  expect(entry.playerSpawnTiles).toEqual({ x: -10.5, y: 8.5 });
  expect(entry.maxConcurrentMinions).toBeGreaterThanOrEqual(52);
  expect(entry.spawns).toMatchObject({
    archetype: "miasma-cube",
    firstSpawnSeconds: 0,
    everySeconds: null,
    maxConcurrent: 1,
    placement: { rule: "arena-center" },
  });
  expect(entry.session).toMatchObject({ startCountdownSeconds: 3, retryCountdownSeconds: 0 });
  expect(arenaData.arenas[entry.arenaId as keyof typeof arenaData.arenas]).toEqual({
    kind: "square",
    centerTiles: { x: 0, y: 0 },
    halfWidthTiles: 14.9,
    hazards: [],
  });
});

test("no Miasma entity has health, contact damage or blocks the player", () => {
  for (const id of ["miasma-cube", "miasma-portal", "miasma-red-portal"]) {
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

test("the turrets are gone and 28 red portals line the arena wall, 29/7 tiles apart, bottom, right, top, left", () => {
  expect(AUTHORED_ARCHETYPES["miasma-gun"]).toBeUndefined();
  expect(AUTHORED_PROJECTILES["miasma-laser"]).toBeUndefined();
  expect(CUBE.phases[0].spawns?.map((s) => s.archetype)).toEqual(["miasma-portal", "miasma-red-portal"]);
  const [spawn] = spawnsOf("miasma-red-portal");
  expect(spawn.count).toBe(28);
  const placement = spawn.placement;
  if (placement.kind !== "offsets-from-owner") throw new Error("offsets expected");
  const along = [-3, -2, -1, 0, 1, 2, 3].map((k) => (k * 29) / 7);
  const expected = [
    ...along.map((x) => ({ x, y: 14.5 })),
    ...along.map((y) => ({ x: 14.5, y })),
    ...along.map((x) => ({ x, y: -14.5 })),
    ...along.map((y) => ({ x: -14.5, y })),
  ];
  const offsets = placement.instances.map((i) => i.offsetTiles);
  expect(offsets).toHaveLength(28);
  offsets.forEach((o, i) => {
    expect(o.x).toBeCloseTo(expected[i].x, 12);
    expect(o.y).toBeCloseTo(expected[i].y, 12);
  });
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

test("the red portal stands still, spears inward at Dammah and blasts on itself", () => {
  const red = phase("miasma-red-portal");
  expect(red.movement).toEqual({ kind: "stationary" });
  const [spear, blast] = red.attacks;
  expect(spear.projectile).toBe("miasma-orange");
  expect(spear.pattern).toMatchObject({ kind: "spread", shots: 1, arcDegrees: 0, aim: "owner", emitterRadiusTiles: 0 });
  expect(spear.cadence.cooldownChoicesSeconds).toEqual([2, 2.5, 3]);
  expect(blast.projectile).toBe("miasma-yellow-aoe");
  expect(blast.pattern).toMatchObject({ kind: "spread", shots: 1, aim: "front", emitterRadiusTiles: 0 });
  expect(blast.cadence.cooldownChoicesSeconds).toEqual([0.75, 1, 1.25]);
  for (const attack of [spear, blast]) expect(attack.tuningSource).toBe("encounter-sheet");
});

// Damage, condition, speed and range are the RealmEye Chancellor Dammah rows (sheet section 8); bodies are screenshot estimates.
const SHEET = {
  "miasma-grey": { damage: 120, speed: 3, piercing: false, conditions: [{ key: "silenced", seconds: 5 }], shape: "beveled-octagon", w: 1, h: 1, motion: { kind: "linear", rangeTiles: 21 } },
  "miasma-green": { damage: 180, speed: 3, piercing: false, conditions: [{ key: "sick", seconds: 4 }], shape: "rectangle", w: 0.8, h: 0.35, motion: { kind: "linear", rangeTiles: 45 } },
  "miasma-blue": { damage: 150, speed: 2, piercing: false, conditions: [{ key: "petStasis", seconds: 5 }], shape: "beveled-octagon", w: 0.7, h: 0.7, motion: { kind: "boomerang", reversalAgeSeconds: 0.75, lifetimeSeconds: 1.5 } },
  "miasma-orange": { damage: 100, speed: 2, piercing: false, conditions: [{ key: "armorBroken", seconds: 3 }], shape: "rectangle", w: 0.75, h: 0.35, motion: { kind: "linear", rangeTiles: 7 } },
} as const;

test.each(Object.entries(SHEET))("%s matches sheet section 8", (id, row) => {
  const projectile = AUTHORED_PROJECTILES[id];
  expect(projectile.type).toBe("bullet");
  if (projectile.type !== "bullet") return;
  expect(projectile.damageHp).toBe(row.damage);
  expect(projectile.speedTilesPerSecond).toBe(row.speed);
  expect(projectile.armorPiercing).toBe(row.piercing);
  expect(projectile.conditions).toEqual(row.conditions);
  expect(projectile.expiration).toBe("lifetime-only");
  expect(projectile.hitPolicy).toBe("once-per-shard");
  expect(projectile.motion).toEqual(row.motion);
  expect(projectile.body).toEqual({ shape: row.shape, widthTiles: row.w, heightTiles: row.h });
  expect(projectile.source).toBe("docs/miasma-encounter.md v2");
  expect(projectileOf(CONFIG, id).appearance?.id).toBe(id);
  expect(AUTHORED_APPEARANCES.appearances[id]).toBeDefined();
});

test("the yellow blast is a bomb that detonates on the red portal: 120 HP, radius 2, ignores defence", () => {
  const blast = AUTHORED_PROJECTILES["miasma-yellow-aoe"];
  expect(blast).toMatchObject({
    type: "bomb",
    source: "docs/miasma-encounter.md v2",
    damageHp: 120,
    armorPiercing: true,
    conditions: [],
    rangeTiles: 0,
    travelSeconds: 0.5,
    detonationRadiusTiles: 2,
  });
  expect(projectileOf(CONFIG, "miasma-yellow-aoe").appearance?.id).toBe("miasma-yellow-aoe");
});

test("the bodies are the sheet's placeholders", () => {
  expect(AUTHORED_ARCHETYPES["miasma-cube"].body).toMatchObject({ shape: "beveled-octagon", widthTiles: 2, heightTiles: 2 });
  expect(AUTHORED_ARCHETYPES["miasma-portal"].body).toMatchObject({ shape: "beveled-octagon", widthTiles: 0.8, heightTiles: 0.8 });
  expect(AUTHORED_ARCHETYPES["miasma-red-portal"].body).toMatchObject({ shape: "beveled-octagon", widthTiles: 0.8, heightTiles: 0.8 });
});

test("the rules fingerprint gains miasma and keeps the other encounters' versions", () => {
  expect(fingerprint.miasma.rulesVersion).toBe("miasma-paladin-v3");
  expect(fingerprint.loom.rulesVersion).toBe("loom-paladin-v2");
  expect(fingerprint["killer-bee-queen"].rulesVersion).toBe(encounterConfigOf("killer-bee-queen").rulesVersion);
  expect(fingerprint["crystal-worm"].rulesVersion).toBe("crystal-worm-child-solo-paladin-v4");
});
