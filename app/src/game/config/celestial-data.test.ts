import { expect, test } from "vitest";
import { AUTHORED_APPEARANCES, AUTHORED_ARCHETYPES, AUTHORED_PROJECTILES, type AuthoredAttack } from "./data";
import { encounterConfigOf } from "./encounter";
import arenaData from "../data/arena.json";
import encounterData from "../data/encounter.json";
import fingerprint from "./rules-fingerprint.json";

// Every value comes from docs/celestial-encounter.md v1. Seconds are steps / 60 (sheet section 1).
const sec = (steps: number) => steps / 60;
const PRISM = AUTHORED_ARCHETYPES["celestial-prism"];
const GUNNER = AUTHORED_ARCHETYPES["celestial-gunner"];
const SPAWNER = AUTHORED_ARCHETYPES["celestial-spawner"];
const PORTAL = AUTHORED_ARCHETYPES["celestial-portal"];
const attacksOf = (archetype: typeof PRISM) => archetype.phases[0].attacks as readonly AuthoredAttack[];
const PRISM_ORIGIN_Y = -6.5625;

test("identity, arena, player, capacity and session match sheet section 2", () => {
  const entry = encounterData.encounters.celestial;
  expect(entry.rulesVersion).toBe("celestial-paladin-v2");
  expect(entry.displayName).toBe("O3: Celestial");
  expect(entry.primaryArchetype).toBe("celestial-prism");
  expect(entry.arenaId).toBe("celestial-octagon");
  expect(entry.playerSpawnTiles).toEqual({ x: 0, y: 11.3125 });
  expect(entry.maxConcurrentMinions).toBe(36);
  expect(entry.session).toEqual({ startCountdownSeconds: 3, retryCountdownSeconds: 0, historyLimit: 100 });
  expect(entry.spawns).toMatchObject({
    archetype: "celestial-prism",
    firstSpawnSeconds: 0,
    everySeconds: null,
    maxConcurrent: 1,
    placement: { rule: "arena-offset", offsetTiles: { x: 0, y: PRISM_ORIGIN_Y } },
  });
  expect(Object.keys(entry).sort()).toEqual(
    [
      "arenaId",
      "displayName",
      "maxConcurrentMinions",
      "playerSpawnTiles",
      "primaryArchetype",
      "rulesVersion",
      "session",
      "spawns",
    ].sort(),
  );
  expect(arenaData.arenas["celestial-octagon" as keyof typeof arenaData.arenas]).toEqual({
    kind: "octagon",
    centerTiles: { x: 0, y: 0 },
    flatHalfWidthTiles: 18.5,
    cornerSumTiles: 25,
    hazards: [],
  });
  const config = encounterConfigOf("celestial");
  expect(config.rulesVersion).toBe("celestial-paladin-v2");
  expect(config.maxConcurrentMinions).toBe(36);
  expect(fingerprint.celestial.rulesVersion).toBe("celestial-paladin-v2");
});

test("the four projectiles match sheet section 6", () => {
  const expected = {
    "celestial-prism-large": { damageHp: 232.5, speed: 9, range: 27 },
    "celestial-prism-medium": { damageHp: 155, speed: 7, range: 21 },
    "celestial-prism-small": { damageHp: 77.5, speed: 5, range: 15 },
    "celestial-gunner": { damageHp: 77.5, speed: 4, range: 20 },
  };
  for (const [id, value] of Object.entries(expected)) {
    expect(AUTHORED_PROJECTILES[id], id).toMatchObject({
      source: "docs/celestial-encounter.md v1",
      damageHp: value.damageHp,
      speedTilesPerSecond: value.speed,
      expiration: "lifetime-only",
      hitPolicy: "once-per-shard",
      conditions: [],
      armorPiercing: false,
      motion: { kind: "linear", rangeTiles: value.range },
    });
  }
  expect(expected["celestial-prism-large"].damageHp).toBe((6 * 775) / 20);
  expect(expected["celestial-prism-medium"].damageHp).toBe((4 * 775) / 20);
  expect(expected["celestial-gunner"].damageHp).toBe((2 * 775) / 20);
});

test("each projectile draws its own wiki sprite at the measured 14.4 pixels per tile and hits with exactly its pixels (section 6)", () => {
  const { projectiles } = encounterConfigOf("celestial");
  const sprites = {
    "celestial-prism-large": ["exalted-big-wave", 15, 16],
    "celestial-prism-medium": ["exalted-big-bash", 15, 10],
    "celestial-prism-small": ["exalted-big-spear", 13, 6],
    "celestial-gunner": ["big-blast", 14, 14],
  } as const;
  for (const [id, [templateId, widthPixels, heightPixels]] of Object.entries(sprites)) {
    expect(AUTHORED_PROJECTILES[id].appearance, id).toBe(id);
    expect(AUTHORED_APPEARANCES.appearances[id], id).toMatchObject({ templateId, sourceUpscale: 1 });
    expect(AUTHORED_APPEARANCES.templates[templateId], id).toMatchObject({ widthPixels, heightPixels });
    expect(AUTHORED_PROJECTILES[id].body, id).toBeFalsy();
    const { appearance, collisionPartsTiles } = projectiles[id];
    expect(collisionPartsTiles, id).toBe(appearance!.partsTiles);
    expect(appearance!.visualWidthTiles, id).toBeCloseTo(widthPixels / 14.4, 12);
    expect(appearance!.visualHeightTiles, id).toBeCloseTo(heightPixels / 14.4, 12);
  }
});

test("the prism is an unkillable orbiting primary with the sheet movement (section 3)", () => {
  expect(PRISM.health).toBeUndefined();
  expect(PRISM.contactDamageHp).toBe(0);
  expect(PRISM.blocksPlayer).toBe(false);
  expect(PRISM.body).toEqual({ shape: "beveled-octagon", widthTiles: 2.5, heightTiles: 2.5 });
  expect(PRISM.phases).toHaveLength(1);
  expect(PRISM.phases[0].movement).toEqual({
    kind: "orbit",
    radiusTiles: 6.5625,
    degreesPerSecond: 81.8182,
    direction: "ccw",
    initialPhaseDegrees: 270,
    startAfterSeconds: sec(91),
    approachSpeedTilesPerSecond: 3,
  });
});

test("the prism fires three eight-arm rings on one cadence from the 11 jittered origins (sections 3 and 7)", () => {
  const attacks = attacksOf(PRISM);
  expect(attacks.map((attack) => attack.projectile)).toEqual([
    "celestial-prism-large",
    "celestial-prism-medium",
    "celestial-prism-small",
  ]);
  const origins = [
    [-4.0, 5.25],
    [-0.375, 6.5],
    [3.625, 5.5],
    [6.0, 2.5],
    [6.5, -1.375],
    [4.75, -4.75],
    [2.375, -6.1875],
    [-1.4375, -6.25],
    [-5.0, -4.25],
    [-6.5, -0.875],
    [-6.0, 3.0],
  ].map(([x, y]) => ({ x, y }));
  for (const attack of attacks) {
    expect(attack.tuningSource).toBe("encounter-sheet");
    expect(attack.pattern).toEqual({
      kind: "ring",
      arms: 8,
      emitterRadiusTiles: 0,
      initialPhaseDegrees: 337.5,
      clockwiseDegreesPerSecond: 0,
      perBurstAdvanceDegrees: -130.909088,
    });
    expect(attack.cadence).toEqual({
      shotsPerBurst: 1,
      shotIntervalSeconds: 0.1,
      cooldownAfterLastShotSeconds: sec(24),
      initialDelaySeconds: sec(193),
    });
    expect(attack.volleyOrigins).toEqual({ positionsTiles: origins, jitterTiles: 0.25, jitterSteps: 4 });
  }
  expect(origins).toHaveLength(11);
  expect(11 * 130.909088).toBeCloseTo(4 * 360, 4);
});

test("the prism's only phase spawns the four gunners and the spawner as its minions", () => {
  const spawns = PRISM.phases[0].spawns ?? [];
  expect(spawns.map((spawn) => [spawn.archetype, spawn.count])).toEqual([
    ["celestial-gunner", 4],
    ["celestial-spawner", 1],
  ]);
  for (const spawn of spawns) {
    expect(spawn.despawnOnExit).toBe(false);
    expect(spawn.startPhaseIndex).toBe(0);
  }
  const [gunners, spawner] = spawns;
  if (gunners.placement.kind !== "offsets-from-owner") throw new Error("offsets expected");
  // Offsets are relative to the prism, which spawns at (0, -6.5625); the sheet positions are absolute.
  const sheet = [
    { x: 0.16109, y: 15.99919, phase: 89.4231 },
    { x: -15.99919, y: 0.16109, phase: 179.4231 },
    { x: -0.16109, y: -15.99919, phase: 269.4231 },
    { x: 15.99919, y: -0.16109, phase: 359.4231 },
  ];
  expect(gunners.placement.instances).toHaveLength(4);
  gunners.placement.instances.forEach((instance, index) => {
    // Authored exactly on the ring (16 cos/sin of the sheet phase): within the sheet's five-decimal rounding, and on the ring to 1e-12.
    expect(Math.abs(instance.offsetTiles.x - sheet[index].x)).toBeLessThan(1e-5);
    expect(Math.abs(instance.offsetTiles.y + PRISM_ORIGIN_Y - sheet[index].y)).toBeLessThan(1e-5);
    expect(Math.hypot(instance.offsetTiles.x, instance.offsetTiles.y + PRISM_ORIGIN_Y)).toBeCloseTo(16, 12);
    expect(instance.orbitPhaseDegrees).toBe(sheet[index].phase);
  });
  if (spawner.placement.kind !== "offsets-from-owner") throw new Error("offsets expected");
  expect(spawner.placement.instances).toHaveLength(1);
  expect(spawner.placement.instances[0].offsetTiles).toEqual({ x: 0, y: -PRISM_ORIGIN_Y });
});

test("the gunner orbits at 16 tiles and fires the two front attacks on one 13-shot cadence (section 4)", () => {
  expect(GUNNER.health).toBeUndefined();
  expect(GUNNER.contactDamageHp).toBe(0);
  expect(GUNNER.blocksPlayer).toBe(false);
  expect(GUNNER.body).toEqual({ shape: "beveled-octagon", widthTiles: 1.4, heightTiles: 1.4 });
  expect(GUNNER.phases[0].movement).toEqual({
    kind: "orbit",
    radiusTiles: 16,
    degreesPerSecond: 34.6154,
    direction: "ccw",
    approachSpeedTilesPerSecond: 3,
  });
  const [spread, opposite] = attacksOf(GUNNER);
  expect(spread.projectile).toBe("celestial-gunner");
  expect(opposite.projectile).toBe("celestial-gunner");
  expect(spread.pattern).toEqual({
    kind: "spread",
    shots: 4,
    arcDegrees: 48,
    aim: "front",
    offsetDegrees: 90,
    emitterRadiusTiles: 0,
  });
  expect(opposite.pattern).toEqual({
    kind: "spread",
    shots: 1,
    arcDegrees: 0,
    aim: "front",
    offsetDegrees: -90,
    emitterRadiusTiles: 0,
  });
  const cadence = {
    initialDelaySeconds: sec(23),
    shotsPerBurst: 13,
    shotIntervalSeconds: 0.2,
    cooldownAfterLastShotSeconds: sec(37),
  };
  expect(spread.cadence).toEqual(cadence);
  expect(opposite.cadence).toEqual(cadence);
  expect(spread.volleyOrigins).toBeUndefined();
});

const PATTERNS = [
  "-8,-3 0,-4 0,0 -3,0 -5,3 -15,3 -16,6 -11,7 -12,-6 -12,-11 -8,-13 7,-13 6,-8 11,-11 11,-6 6,-1 2,3 -2,6 11,8 12,0 14,0 -9,12 5,11 9,10 11,13",
  "-7,-13 -5,-15 0,-15 -3,-12 -6,-8 -10,-9 -13,-8 -13,-6 -16,3 -9,-2 -4,0 -1,-3 0,4 -3,8 -7,5 -10,9 -6,10 -6,13 10,12 6,10 9,5 10,4 13,7 5,0 12,-4 13,-4 5,-9 8,-10 5,-13",
  "-9,5 -13,9 -6,10 -3,9 -3,14 0,12 2,8 0,0 -4,-1 -3,-5 1,-2 5,0 7,4 2,8 5,13 9,13 8,8 11,3 14,8 16,-3 12,-6 9,-5 7,-10 5,-8 -2,-9 -5,-11 -8,-6 -10,2 -13,-2 -11,-6 -9,-11",
  "-13,-5 -14,-10 1,-15 8,-15 -3,-12 10,-12 -10,-11 6,-11 9,-6 -1,-5 14,-5 -16,-2 3,-2 -4,-1 1,0 13,2 -14,3 -2,3 -1,5 3,6 5,6 -5,7 -6,9 -13,11 5,15 9,11 -7,14",
].map((text) =>
  text.split(" ").map((pair) => {
    const [x, y] = pair.split(",").map(Number);
    return { x, y };
  }),
);

test("the spawner is stationary and harmless and spawns the four tabled patterns (section 5)", () => {
  expect(SPAWNER.health).toBeUndefined();
  expect(SPAWNER.contactDamageHp).toBe(0);
  expect(SPAWNER.blocksPlayer).toBe(false);
  expect(SPAWNER.phases).toHaveLength(1);
  expect(SPAWNER.phases[0].movement).toEqual({ kind: "stationary" });
  expect(SPAWNER.phases[0].attacks).toEqual([]);
  expect(SPAWNER.spawnWaves).toHaveLength(1);
  const [wave] = SPAWNER.spawnWaves ?? [];
  expect(wave).toMatchObject({
    archetype: "celestial-portal",
    firstSpawnSeconds: sec(26),
    everySeconds: 3.2,
    maxConcurrent: 31,
  });
  expect(wave.patterns.map((pattern) => pattern.length)).toEqual([25, 29, 31, 27]);
  expect(wave.patterns).toEqual(PATTERNS);
  for (const pattern of wave.patterns)
    for (const point of pattern) expect(Math.abs(point.x) + Math.abs(point.y)).toBeLessThanOrEqual(24);
});

test("the portal is idle for 1 s, damaging for 10 steps with 155 HP, then fading, and despawns at 107 steps (section 5)", () => {
  expect(PORTAL.health).toBeUndefined();
  expect(PORTAL.blocksPlayer).toBe(false);
  expect(PORTAL.contactDamageHp).toBe(0);
  expect(PORTAL.contactCooldownSeconds).toBe(0.25);
  expect(PORTAL.despawnAfterSeconds).toBe(sec(107));
  // The octagon with the area of the measured 2.2-tile circle.
  expect(PORTAL.body).toEqual({ shape: "beveled-octagon", widthTiles: 2.03, heightTiles: 2.03 });
  expect(PORTAL.drawAs).toBe("ground-hazard");
  expect(SPAWNER.drawAs).toBe("hidden");
  expect(PORTAL.phases.map((phase) => [phase.id, phase.exitAfterSeconds, phase.contactDamageHp])).toEqual([
    ["idle", 1, undefined],
    ["damaging", sec(10), 155],
    ["fading", sec(37), undefined],
  ]);
  expect(1 + sec(10) + sec(37)).toBeCloseTo(sec(107), 12);
  for (const phase of PORTAL.phases) expect(phase.attacks).toEqual([]);
});
