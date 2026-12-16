import { expect, test } from "vitest";
import { archetypeOf, encounterConfigOf, type BulletSpec } from "../config/encounter";
import { enterPhase } from "./phases";
import { curvedShardPositionAtAge } from "./projectiles";
import { advanceSimulation, createSimulation } from "./simulation";

const config = encounterConfigOf("kitsune-umi");
const step = config.simulation.fixedStepSeconds;
const idle = { north: false, south: false, east: false, west: false } as const;
const run = (state: ReturnType<typeof createSimulation>, steps: number) => {
  for (let index = 0; index < steps; index++)
    advanceSimulation(state, step, idle);
};

test("the Rage fight loads the 20x22 room, 60 s goal and centre lantern zone", () => {
  expect(config.arena.shape).toEqual({
    kind: "rectangle",
    centerTiles: { x: 0, y: 0 },
    halfWidthTiles: 10,
    halfHeightTiles: 11,
  });
  expect(config.player.spawnTiles).toEqual({ x: 0, y: 3 });
  expect(config.permanentConditions).toEqual(["sick"]);
  expect(config.surviveSeconds).toBe(60);
  expect(config.surviveZone).toEqual({
    archetype: "umi-lantern",
    radiusTiles: 3,
    chargeSeconds: 3,
    maxChargeSeconds: 4.5,
    clockMultiplier: 2,
  });
});

test("the controller spawns the boss and the stationary lantern at 76,80 px", () => {
  const state = createSimulation(config, 1);
  run(state, 1);
  expect(state.enemies.map((enemy) => enemy.archetypeId)).toEqual([
    "umi-controller",
    "umi-boss",
    "umi-lantern",
  ]);
  expect(state.enemies.filter((enemy) => enemy.archetypeId === "umi-boss")).toHaveLength(1);
  expect(archetypeOf(config, "umi-controller").drawAs).toBe("hidden");
  expect(archetypeOf(config, "umi-lantern").drawAs).toBe("hidden");
  const controller = state.enemies[0]!;
  const boss = state.enemies[1]!;
  const lantern = state.enemies[2]!;
  expect(controller.positionTiles).toEqual({ x: -0.5, y: -1 });
  expect(lantern.positionTiles).toEqual({ x: -0.5, y: -1 });
  expect(boss.spawnHomeTiles).toEqual({ x: -0.5, y: -1 });
  run(state, 240);
  expect(lantern.positionTiles).toEqual({ x: -0.5, y: -1 });
});

test("the Training preview's drilled phase 0 spawns the boss and lantern once", () => {
  const state = createSimulation(config, 1, {
    drill: { phaseIndices: [0], loop: true },
  });
  expect(state.enemies.filter((e) => e.archetypeId === "umi-boss")).toHaveLength(1);
  expect(state.enemies.filter((e) => e.archetypeId === "umi-lantern")).toHaveLength(1);
  expect(state.enemies.map((enemy) => enemy.archetypeId)).toEqual([
    "umi-controller",
    "umi-boss",
    "umi-lantern",
  ]);
});

test("the boss drifts 4.5 tiles in 3 s, rests 2 s, then orbits at 27 deg/s", () => {
  const state = createSimulation(config, 7);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  const boss = state.enemies.find((enemy) => enemy.archetypeId === "umi-boss")!;
  // Find the straight drift direction from two early samples.
  run(state, 1);
  const a = boss.positionTiles;
  run(state, 60);
  const b = boss.positionTiles;
  const driftDistance = Math.hypot(b.x - a.x, b.y - a.y);
  expect(driftDistance).toBeCloseTo(1.5, 6);
  const driftBearing = Math.atan2(b.y - a.y, b.x - a.x);
  // At 3 s the boss is 4.5 tiles from home in that direction.
  run(state, 180 - 61);
  const driftEnd = boss.positionTiles;
  expect(Math.hypot(driftEnd.x + 0.5, driftEnd.y + 1)).toBeCloseTo(4.5, 6);
  expect(Math.atan2(driftEnd.y + 1, driftEnd.x + 0.5)).toBeCloseTo(driftBearing, 6);
  // Holds through the 2 s rest.
  run(state, 119);
  expect(boss.positionTiles.x).toBeCloseTo(driftEnd.x, 9);
  expect(boss.positionTiles.y).toBeCloseTo(driftEnd.y, 9);
  // One second into the orbit: 27 deg counter-clockwise.
  run(state, 60);
  const orbitAngle = Math.atan2(boss.positionTiles.y + 1, boss.positionTiles.x + 0.5);
  const radius = Math.hypot(boss.positionTiles.x + 0.5, boss.positionTiles.y + 1);
  expect(radius).toBeCloseTo(4.5, 6);
  const turned = (orbitAngle - driftBearing) * (180 / Math.PI);
  const signed = ((((turned + 180) % 360) + 360) % 360) - 180;
  expect(signed).toBeCloseTo(-27, 0);
});

test("the cage fires 28 turning shots from seven radii every 0.3 s from 0.6 s", () => {
  const state = createSimulation(config, 3);
  run(state, 36);
  const cage = state.shards.filter((shard) => shard.projectileId.startsWith("umi-cage"));
  expect(cage).toHaveLength(28);
  for (const shard of cage) {
    const projectile = config.projectiles[shard.projectileId] as BulletSpec;
    if (projectile.motion.kind !== "turning") throw new Error("cage shard must turn");
    const radius = projectile.speedTilesPerSecond / (Math.abs(projectile.motion.turnRateDegreesPerSecond) * Math.PI / 180);
    expect([9.5, 10.5, 11.5, 12.5, 13.5, 14.5, 15.5]).toContain(Math.round(radius * 1e6) / 1e6);
    expect(Math.hypot(shard.positionTiles.x + 0.5, shard.positionTiles.y + 1)).toBeCloseTo(radius, 6);
  }
  run(state, 18);
  const next = state.shards.filter((shard) => shard.projectileId.startsWith("umi-cage"));
  expect(next).toHaveLength(56);
  // A burst shot stays on its ring for its whole 3 s life and turns 30 deg/s.
  const sample = next[0]!;
  const projectile = config.projectiles[sample.projectileId] as BulletSpec;
  if (projectile.motion.kind !== "turning") throw new Error("cage shard must turn");
  const radius = projectile.speedTilesPerSecond / (Math.abs(projectile.motion.turnRateDegreesPerSecond) * Math.PI / 180);
  for (const age of [0.25, 1, 2.5]) {
    const at = curvedShardPositionAtAge(
      projectile.motion,
      projectile.speedTilesPerSecond,
      sample.positionTiles,
      sample.orientationRadians,
      age,
    );
    expect(Math.hypot(at.x + 0.5, at.y + 1)).toBeCloseTo(radius, 5);
  }
});

// The fan game's cage stops at 12.5 tiles; the room corners are 13.8 to 15.9 tiles from its centre.
test.each([
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
])("the cage reaches a player pressed into the corner (%i, %i)", (x, y) => {
  const state = createSimulation(config, 1);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  const keys = { north: y < 0, south: y > 0, east: x > 0, west: x < 0 };
  for (let index = 0; index < 240; index++) advanceSimulation(state, step, keys);
  state.debugSettings = { ...state.debugSettings, godMode: false };
  const hits = new Set<number>();
  for (let index = 0; index < 180; index++) {
    state.player.healthHp = 700;
    advanceSimulation(state, step, keys);
    for (const shard of state.shards)
      if (shard.hasHitPlayer && shard.projectileId.startsWith("umi-cage")) hits.add(shard.id);
  }
  expect(hits.size).toBeGreaterThanOrEqual(5);
});

test("a mine starts at world angle 0 and spins counter-clockwise at 60 deg/s while its path keeps its heading", () => {
  const state = createSimulation(config, 11);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  run(state, 180);
  const marker = state.shards.find((shard) => shard.projectileId === "umi-marker-8" && Math.abs(shard.velocityTilesPerSecond.y) > 0.1)!;
  const heading = marker.orientationRadians;
  run(state, 120);
  expect(marker.projectileId).toBe("umi-mine");
  expect(marker.orientationRadians).toBeCloseTo(0, 12);
  const start = { ...marker.positionTiles };
  run(state, 60);
  expect(marker.orientationRadians).toBeCloseTo(-Math.PI / 3, 9);
  expect(marker.positionTiles.x - start.x).toBeCloseTo(0.375 * Math.cos(heading), 9);
  expect(marker.positionTiles.y - start.y).toBeCloseTo(0.375 * Math.sin(heading), 9);
});

test("re-entering a phase does not make the boss jump to another path", () => {
  const state = createSimulation(config, 7);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  run(state, 400);
  const boss = state.enemies.find((enemy) => enemy.archetypeId === "umi-boss")!;
  const before = { ...boss.positionTiles };
  enterPhase(state, boss, archetypeOf(config, "umi-boss"), 0);
  run(state, 1);
  expect(Math.hypot(boss.positionTiles.x - before.x, boss.positionTiles.y - before.y)).toBeLessThan(0.05);
});

test("the opening and periodic foxfire rings hang for 0.5 s then run for 10 s", () => {
  const state = createSimulation(config, 5);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  run(state, 1);
  const opening = state.shards.filter((shard) => shard.projectileId === "umi-foxfire-opening");
  expect(opening).toHaveLength(12);
  const shot = opening[0]!;
  const movedEarly = { ...shot.positionTiles };
  run(state, 30);
  const early = Math.hypot(shot.positionTiles.x - movedEarly.x, shot.positionTiles.y - movedEarly.y);
  expect(early).toBeCloseTo(0.45 * 0.5, 4);
  run(state, 30);
  const mid = Math.hypot(shot.positionTiles.x - movedEarly.x, shot.positionTiles.y - movedEarly.y);
  expect(mid).toBeCloseTo(0.45 * 0.5 + 2.25 * 0.5, 3);
  // Period ring at 2.5 s.
  run(state, 150 - 61);
  const periodic = state.shards.filter((shard) => shard.projectileId === "umi-foxfire");
  expect(periodic.length).toBeGreaterThanOrEqual(12);
  expect(shot.lifetimeSeconds).toBeCloseTo(10, 6);
});

test("the mine field releases 122 harmless markers at 3 s and arms them 2 s later", () => {
  const state = createSimulation(config, 11);
  run(state, 179);
  expect(state.shards.filter((shard) => shard.projectileId.startsWith("umi-marker"))).toHaveLength(0);
  run(state, 1);
  const markers = state.shards.filter((shard) => shard.projectileId.startsWith("umi-marker"));
  expect(markers).toHaveLength(122);
  const counts = new Map<string, number>();
  for (const marker of markers)
    counts.set(marker.projectileId, (counts.get(marker.projectileId) ?? 0) + 1);
  expect([...counts.values()].sort((a, b) => a - b)).toEqual([6, 8, 12, 16, 32, 48]);
  // Harmless while markers: keep only the markers, stand on the release point and overlap ring 6; no damage.
  const boss = state.enemies.find((e) => e.archetypeId === "umi-boss")!;
  const release = { ...boss.positionTiles };
  const hp = state.player.healthHp;
  state.shards = state.shards.filter((shard) => shard.projectileId.startsWith("umi-marker"));
  state.enemies = [];
  state.player.positionTiles = { ...release };
  advanceSimulation(state, step, idle);
  expect(state.player.healthHp).toBe(hp);
  expect(state.shards.every((shard) => shard.projectileId.startsWith("umi-marker"))).toBe(true);
  // Two seconds after release they become damaging slow mines at the reached radii.
  run(state, 119);
  const mines = state.shards.filter((shard) => shard.projectileId === "umi-mine");
  expect(mines).toHaveLength(122);
  expect(mines[0]!.damageHp).toBe(40);
  const radii = mines.map((mine) =>
    Math.hypot(mine.positionTiles.x - release.x, mine.positionTiles.y - release.y),
  );
  for (const [radius, expected] of [
    [0, 0],
    [1.125, 2.25],
    [2.25, 4.5],
    [3.375, 6.75],
    [4.5, 9],
    [5.625, 11.25],
  ] as const) {
    const ring = radii.filter((value) => Math.abs(value - expected) < 1e-6);
    expect(ring.length).toBeGreaterThan(0);
    expect(ring.length).toBe([6, 8, 12, 16, 32, 48][[0, 1.125, 2.25, 3.375, 4.5, 5.625].indexOf(radius)]);
  }
});

test("four-way volleys fire two rings of four from 3 s every 0.7 s and rotate 20 deg", () => {
  const state = createSimulation(config, 13);
  run(state, 180);
  const volleys = state.shards.filter((shard) => shard.projectileId === "umi-fourway");
  expect(volleys).toHaveLength(8);
  const angles = volleys
    .map((shard) => (Math.atan2(shard.velocityTilesPerSecond.y, shard.velocityTilesPerSecond.x) * 180) / Math.PI)
    .map((degrees) => Math.round(((degrees % 360) + 360) % 360))
    .sort((a, b) => a - b);
  // Our bearings: ring A starts at 20 + i*90, ring B at 40 + i*90.
  expect(angles).toEqual([20, 40, 110, 130, 200, 220, 290, 310]);
  run(state, 42);
  expect(state.shards.filter((shard) => shard.projectileId === "umi-fourway")).toHaveLength(16);
});

test("curse rings fire from paired random rim origins every 4 s from 8.1 s, advancing 15 deg per volley", () => {
  const state = createSimulation(config, 17);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  const origins = [
    { x: 9, y: -1 },
    { x: 6.125, y: -7.625 },
    { x: -0.5, y: -10.5 },
    { x: -7.125, y: -7.625 },
    { x: -10, y: -1 },
    { x: -7.125, y: 5.625 },
    { x: -0.5, y: 8.5 },
    { x: 6.125, y: 5.625 },
  ];
  const originIndex = (point: { x: number; y: number }) =>
    origins.findIndex((origin) => Math.abs(origin.x - point.x) < 1e-9 && Math.abs(origin.y - point.y) < 1e-9);
  const anglesOf = (shards: ReturnType<typeof state.shards.filter>) =>
    [
      ...new Set(
        shards
          .map((shard) => Math.round(((Math.atan2(shard.velocityTilesPerSecond.y, shard.velocityTilesPerSecond.x) * 180) / Math.PI + 360) % 360)),
      ),
    ].sort((a, b) => a - b);
  run(state, Math.round(8.1 / step));
  const first = state.shards.filter((shard) => shard.projectileId === "umi-curse");
  expect(first.length).toBe(12 * new Set(first.map((shard) => `${shard.spawnPositionTiles.x},${shard.spawnPositionTiles.y}`)).size);
  const firstOrigins = [...new Set(first.map((shard) => originIndex(shard.spawnPositionTiles)))].sort((a, b) => a - b);
  expect(firstOrigins.length === 1 || firstOrigins.length === 2).toBe(true);
  if (firstOrigins.length === 2) {
    const distance = (firstOrigins[1]! - firstOrigins[0]! + 8) % 8;
    expect([1, 2, 3]).toContain(distance);
  }
  expect(anglesOf(first)).toEqual([0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330]);
  const firstIds = new Set(first.map((shard) => shard.id));
  // Second volley 0.6 s later reuses the same origins and turns 15 degrees.
  run(state, Math.round(0.6 / step));
  const second = state.shards.filter(
    (shard) => shard.projectileId === "umi-curse" && !firstIds.has(shard.id),
  );
  expect(second.length).toBe(first.length);
  expect(
    [...new Set(second.map((shard) => originIndex(shard.spawnPositionTiles)))].sort((a, b) => a - b),
  ).toEqual(firstOrigins);
  const secondAngles = anglesOf(second);
  expect(secondAngles.map((angle) => (angle + 15) % 360).sort((a, b) => a - b)).toEqual(
    anglesOf(first).map((angle) => (angle + 360 - 30) % 360).sort((a, b) => a - b),
  );
  // Next cycle starts 4 s after the first, with the ring phase advanced another 15 degrees.
  const secondIds = new Set(second.map((shard) => shard.id));
  run(state, Math.round((12.1 - 8.7) / step));
  const third = state.shards.filter(
    (shard) => shard.projectileId === "umi-curse" && !firstIds.has(shard.id) && !secondIds.has(shard.id),
  );
  expect(third.length % 12).toBe(0);
  expect(anglesOf(third)).toHaveLength(12);
  expect(anglesOf(third).map((angle) => (angle + 30) % 360).sort((a, b) => a - b)).toEqual(
    anglesOf(first).map((angle) => (angle + 360 - 60) % 360).sort((a, b) => a - b),
  );
});

test("the survive clock doubles after 3 s charging at the lantern and clears at 60 s of clock", () => {
  const state = createSimulation(config, 19);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  // Stand on the lantern from the start; the clock charges 0 -> 4.5 s and lights after 3 s.
  for (let index = 0; index < 3 * 60; index++) {
    state.player.positionTiles = { x: -0.5, y: -1 };
    advanceSimulation(state, step, idle);
  }
  expect(state.surviveZoneChargeSteps).toBe(180);
  const clockAt3 = state.surviveClockTicks;
  for (let index = 0; index < 60; index++) {
    state.player.positionTiles = { x: -0.5, y: -1 };
    advanceSimulation(state, step, idle);
  }
  expect(state.surviveZoneChargeSteps).toBe(240);
  expect(state.surviveClockTicks - clockAt3).toBe(120);
  // Run until cleared; the fight clears at 60 s of the survive clock.
  let guard = 0;
  while (state.phase === "playing" && guard++ < 60 * 60) {
    state.player.positionTiles = { x: -0.5, y: -1 };
    advanceSimulation(state, step, idle);
  }
  expect(state.phase).toBe("cleared");
  expect(state.surviveClockTicks * step).toBeGreaterThanOrEqual(60);
  expect(state.surviveClockTicks * step).toBeLessThan(60 + step * 2);
});
