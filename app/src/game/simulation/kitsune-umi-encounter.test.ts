import { expect, test } from "vitest";
import { archetypeOf, encounterConfigOf, type BulletSpec } from "../config/encounter";
import { enterPhase } from "./phases";
import { curvedShardPositionAtAge } from "./projectiles";
import { advanceSimulation, createSimulation } from "./simulation";
import { volleyWarningsOf } from "./volley-warnings";

const config = encounterConfigOf("kitsune-umi");
const step = config.simulation.fixedStepSeconds;
const idle = { north: false, south: false, east: false, west: false } as const;
const run = (state: ReturnType<typeof createSimulation>, steps: number) => {
  for (let index = 0; index < steps; index++)
    advanceSimulation(state, step, idle);
};

/** A looped drill of one phase, `skipSteps` steps in. Where the lantern moves, the player waits in the corner it never lights. */
const drilled = (phaseIndex: number, seed: number, skipSteps: number) => {
  const state = createSimulation(config, seed, { drill: { phaseIndices: [phaseIndex], loop: true } });
  if (phaseIndex !== 1) state.player.positionTiles = { x: 9.7, y: 10.6 };
  const settings = state.debugSettings;
  state.debugSettings = { ...settings, godMode: true };
  run(state, skipSteps);
  state.debugSettings = settings;
  return state;
};
/** The 3 s pause Rage, Remembrance and Finale open with. */
const PAUSE_STEPS = 180;
const rage = (seed: number) => drilled(1, seed, PAUSE_STEPS);

test("the fight loads the 20x22 room, 240 s goal and lantern zone", () => {
  expect(config.arena.shape).toEqual({
    kind: "rectangle",
    centerTiles: { x: 0, y: 0 },
    halfWidthTiles: 10,
    halfHeightTiles: 11,
  });
  expect(config.player.spawnTiles).toEqual({ x: 0, y: 3 });
  expect(config.permanentConditions).toEqual(["sick"]);
  expect(config.surviveSeconds).toBe(240);
  expect(config.surviveZone).toEqual({
    archetype: "umi-lantern",
    radiusTiles: 3,
    chargeSeconds: 3,
    maxChargeSeconds: 4.5,
    clockMultiplier: 2,
  });
});

test("in Rage the controller spawns the boss and the stationary lantern at 76,80 px", () => {
  const state = rage(1);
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

test.each([0, 1, 2, 3])("the Training preview's drilled phase %i spawns the boss and lantern once", (phaseIndex) => {
  const state = drilled(phaseIndex, 1, 0);
  expect(state.enemies.filter((e) => e.archetypeId === "umi-boss")).toHaveLength(1);
  expect(state.enemies.filter((e) => e.archetypeId === "umi-lantern")).toHaveLength(1);
  expect(state.enemies.map((enemy) => enemy.archetypeId)).toEqual([
    "umi-controller",
    "umi-boss",
    "umi-lantern",
  ]);
});

test("the Rage boss waits out the pause, drifts 4.5 tiles in 3 s, rests 2 s, then orbits at 27 deg/s", () => {
  const state = rage(7);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  const boss = state.enemies.find((enemy) => enemy.archetypeId === "umi-boss")!;
  expect(boss.positionTiles).toEqual({ x: -0.5, y: -1 });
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
  const state = rage(3);
  run(state, 36);
  const cage = state.shards.filter((shard) => shard.projectileId.startsWith("umi-cage"));
  expect(cage).toHaveLength(28);
  for (const shard of cage) {
    const projectile = config.projectiles[shard.projectileId] as BulletSpec;
    if (projectile.motion.kind !== "turning") throw new Error("cage shard must turn");
    const radius = projectile.speedTilesPerSecond / (Math.abs(projectile.motion.turnRateDegreesPerSecond) * Math.PI / 180);
    expect([9, 10, 11, 12.5, 13.5, 14.5, 15.5]).toContain(Math.round(radius * 1e6) / 1e6);
    expect(Math.hypot(shard.positionTiles.x + 0.5, shard.positionTiles.y + 1)).toBeCloseTo(radius, 6);
  }
  run(state, 18);
  const next = state.shards.filter((shard) => shard.projectileId.startsWith("umi-cage"));
  expect(next).toHaveLength(56);
  // A burst shot stays on its ring for its whole life.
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
  const state = rage(1);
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
  const state = rage(11);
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
  expect(marker.positionTiles.x - start.x).toBeCloseTo(0.5 * Math.cos(heading), 9);
  expect(marker.positionTiles.y - start.y).toBeCloseTo(0.5 * Math.sin(heading), 9);
});

test("re-entering a phase does not make the boss jump to another path", () => {
  const state = rage(7);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  run(state, 400);
  const boss = state.enemies.find((enemy) => enemy.archetypeId === "umi-boss")!;
  const before = { ...boss.positionTiles };
  enterPhase(state, boss, archetypeOf(config, "umi-boss"), 1);
  run(state, 1);
  expect(Math.hypot(boss.positionTiles.x - before.x, boss.positionTiles.y - before.y)).toBeLessThan(0.05);
});

test("the opening and periodic foxfire rings keep 2 tiles/s for 0.75 s, then speed up to 4 and live 6 s", () => {
  const state = drilled(1, 5, PAUSE_STEPS - 1);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  expect(state.shards).toHaveLength(0);
  run(state, 1);
  const foxfire = () => state.shards.filter((shard) => shard.projectileId === "umi-foxfire");
  expect(foxfire()).toHaveLength(12);
  const shot = foxfire()[0]!;
  const from = { ...shot.positionTiles };
  const travelled = () => Math.hypot(shot.positionTiles.x - from.x, shot.positionTiles.y - from.y);
  run(state, 30);
  expect(travelled()).toBeCloseTo(2 * 0.5, 4);
  run(state, 75);
  // 1 s of speeding up at 1 tile/s per second after the 0.75 s.
  expect(travelled()).toBeCloseTo(2 * 1.75 + 0.5, 1);
  expect(shot.lifetimeSeconds).toBeCloseTo(6, 2);
  // Period ring at 2.5 s.
  run(state, 150 - 105);
  expect(foxfire()).toHaveLength(24);
});

test("the mine field releases 122 harmless markers at 3 s and arms them 2 s later", () => {
  const state = rage(11);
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
  const state = rage(13);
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
  const state = rage(17);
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

test("the survive clock doubles after 3 s charging at the lantern, gives each phase 60 s and clears at 240 s", () => {
  const state = createSimulation(config, 19);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  const named = (id: string) => state.enemies.filter((enemy) => enemy.archetypeId === id);
  const followLantern = () => {
    state.player.positionTiles = { ...named("umi-lantern")[0]!.positionTiles };
    advanceSimulation(state, step, idle);
  };
  // Stand on the lantern from the start; the clock charges 0 -> 4.5 s and lights after 3 s.
  for (let index = 0; index < 3 * 60; index++) followLantern();
  expect(state.surviveZoneChargeSteps).toBe(180);
  const clockAt3 = state.surviveClockTicks;
  for (let index = 0; index < 60; index++) followLantern();
  expect(state.surviveZoneChargeSteps).toBe(240);
  expect(state.surviveClockTicks - clockAt3).toBe(120);
  // Run until cleared, noting the clock each phase starts at.
  const entered: number[][] = [];
  let guard = 0;
  while (state.phase === "playing" && guard++ < 240 * 60) {
    followLantern();
    const phaseIndex = named("umi-controller")[0]!.phaseIndex;
    if (entered.at(-1)?.[0] !== phaseIndex) entered.push([phaseIndex, Math.round(state.surviveClockTicks * step)]);
    for (const id of ["umi-boss", "umi-lantern"]) expect(named(id).map((enemy) => enemy.phaseIndex)).toEqual([phaseIndex]);
  }
  expect(entered.map(([phaseIndex]) => phaseIndex)).toEqual([0, 1, 2, 3]);
  expect(entered.slice(1).map(([, clock]) => clock)).toEqual([60, 120, 180]);
  expect(state.phase).toBe("cleared");
  expect(state.surviveClockTicks * step).toBeGreaterThanOrEqual(240);
  expect(state.surviveClockTicks * step).toBeLessThan(240 + step * 2);
});

/** Runs `steps` steps unharmed and returns, per projectile id, every volley with its time and shots. */
const recordVolleys = (state: ReturnType<typeof createSimulation>, steps: number) => {
  state.debugSettings = { ...state.debugSettings, godMode: true };
  const volleys: { at: number; shots: typeof state.shards }[] = [];
  let nextId = state.nextShardId;
  for (let index = 0; index < steps; index++) {
    advanceSimulation(state, step, idle);
    const shots = state.shards.filter((shard) => shard.id >= nextId);
    nextId = state.nextShardId;
    if (shots.length > 0) volleys.push({ at: state.elapsedSeconds, shots });
  }
  return (id: string) =>
    volleys.flatMap(({ at, shots }) => {
      const own = shots.filter((shard) => shard.projectileId === id);
      return own.length > 0 ? [{ at, shots: own }] : [];
    });
};
const bearingOf = (shard: { velocityTilesPerSecond: { x: number; y: number } }) =>
  ((Math.atan2(shard.velocityTilesPerSecond.y, shard.velocityTilesPerSecond.x) * 180) / Math.PI + 360) % 360;
const FIGHT_CENTRE = { x: -0.5, y: -1 };

test("the Procession boss bounces at 7.5 tiles/s and fires 12 fast and 4 slow shots at every bounce", () => {
  const state = drilled(0, 23, 0);
  const boss = state.enemies.find((enemy) => enemy.archetypeId === "umi-boss")!;
  // The decoded bounce points, 1 px per step on a diagonal; the room keeps the boss's body 0.125 tiles off the first.
  const points = [[-0.5, -10], [3.5, -6.125], [-4.5, 1.875], [3.5, 9.875], [-4.5, 9.875], [3.5, 1.875], [-4.5, -6.125]];
  const times = [0, 0.754, 2.263, 3.771, 4.838, 6.346, 7.855];
  const seen = times.map(() => Infinity);
  const loops = 6;
  const fired: { at: number; fast: number; slow: number }[] = [];
  let nextId = state.nextShardId;
  state.debugSettings = { ...state.debugSettings, godMode: true };
  for (let index = 0; index < Math.floor(loops * 8.609 * 60) - 2; index++) {
    advanceSimulation(state, step, idle);
    const shots = state.shards.filter((shard) => shard.id >= nextId);
    nextId = state.nextShardId;
    const fast = shots.filter((shard) => shard.projectileId === "umi-foxfire-fast");
    const slow = shots.filter((shard) => shard.projectileId === "umi-foxfire-slow");
    if (fast.length + slow.length > 0) fired.push({ at: state.elapsedSeconds, fast: fast.length, slow: slow.length });
    // The last loop proves the path does not drift.
    const late = state.elapsedSeconds - (loops - 1) * 8.609139;
    times.forEach((time, point) => {
      if (Math.abs(late - time) <= step)
        seen[point] = Math.min(seen[point]!, Math.hypot(boss.positionTiles.x - points[point]![0]!, boss.positionTiles.y - points[point]![1]!));
    });
  }
  for (const distance of seen) expect(distance).toBeLessThan(0.15);
  expect(fired.every(({ fast, slow }) => fast === 12 && slow === 4)).toBe(true);
  const expected = Array.from({ length: loops }, (_, loop) => times.map((time) => time + loop * 8.609139)).flat();
  expect(fired).toHaveLength(expected.length);
  fired.forEach(({ at }, index) => expect(Math.abs(at - expected[index]!)).toBeLessThan(2 * step));
});

test("a boss spawned late in the fight starts its path from the beginning", () => {
  const bossAfter = (phaseIndex: number, seconds: number) => {
    const state = drilled(phaseIndex, 7, 5 * 60);
    state.debugSettings = { ...state.debugSettings, godMode: true };
    const boss = state.enemies.find((enemy) => enemy.archetypeId === "umi-boss")!;
    boss.spawnedAtSeconds = state.elapsedSeconds;
    run(state, Math.round(seconds / step));
    return boss.positionTiles;
  };
  // Procession: half a second along the first diagonal at 7.5 tiles/s, 4 tiles east for every 4 south.
  const along = (0.5 * 7.5) / Math.SQRT2;
  const bouncing = bossAfter(0, 0.5);
  expect(bouncing.x).toBeCloseTo(-0.5 + along, 6);
  expect(bouncing.y).toBeCloseTo(-10.125 + along, 6);
  // Rage: still holding at the centre halfway through the pause.
  expect(bossAfter(1, 1.5)).toEqual(FIGHT_CENTRE);
});

test("the Procession walls rise in two alternating rows on both sides of the rain", () => {
  const volleys = recordVolleys(drilled(0, 29, 0), 3 * 60 - 1)("umi-wall");
  expect(volleys.map(({ at }) => Math.round(at * 10) / 10)).toEqual([0.6, 1, 1.6, 2, 2.6]);
  volleys.forEach(({ shots }, index) => {
    expect(shots.map((shard) => shard.spawnPositionTiles.x).sort((a, b) => a - b)).toEqual(
      index % 2 === 0 ? [-9, -7, -5, 4, 6, 8] : [-8, -6, 5, 7, 9],
    );
    for (const shard of shots) {
      expect(shard.spawnPositionTiles.y).toBe(11);
      expect(bearingOf(shard)).toBeCloseTo(270, 6);
      expect(shard.lifetimeSeconds).toBeCloseTo(22.5 / 3.5, 6);
    }
  });
});

test("the Procession rain drops only the fan game's rows, in its 3 : 2 : 4 proportions", () => {
  // Columns d of the decoded rows, x = d - 5: {d, d+1, d+5 up to d = 3}, {d, d+4, d+5} and {d, d+4}, for d from 1 to 4.
  const kinds = new Map<string, number>();
  for (const d of [1, 2, 3, 4]) {
    kinds.set([d, d + 1, ...(d <= 3 ? [d + 5] : [])].join(), 0);
    kinds.set([d, d + 4, d + 5].join(), 1);
    kinds.set([d, d + 4].join(), 2);
  }
  const counts = [0, 0, 0];
  for (const seed of [1, 2, 3, 4]) {
    const volleysOf = recordVolleys(drilled(0, seed, 0), 59 * 60);
    for (const [id, first] of [["umi-rain-slow", 0.6], ["umi-rain-fast", 1]] as const)
      volleysOf(id).forEach(({ at, shots }, index) => {
        expect(at).toBeCloseTo(first + index, 1);
        const kind = kinds.get(shots.map((shard) => shard.spawnPositionTiles.x + 5).sort((a, b) => a - b).join());
        expect(kind).toBeDefined();
        counts[kind!]!++;
        for (const shard of shots) {
          expect(shard.spawnPositionTiles.y).toBe(-11);
          expect(bearingOf(shard)).toBeCloseTo(90, 6);
        }
      });
  }
  const total = counts[0]! + counts[1]! + counts[2]!;
  expect(total).toBeGreaterThan(460);
  [3 / 9, 2 / 9, 4 / 9].forEach((share, kind) => expect(Math.abs(counts[kind]! / total - share)).toBeLessThan(0.06));
});

test("the lantern travels between 8 tiles north and south in Procession and circles the centre in Finale", () => {
  const procession = drilled(0, 31, 0);
  procession.debugSettings = { ...procession.debugSettings, godMode: true };
  const lanternOf = (state: typeof procession) => state.enemies.find((enemy) => enemy.archetypeId === "umi-lantern")!;
  run(procession, 60);
  expect(lanternOf(procession).positionTiles.y).toBeCloseTo(-1 - 1.875, 6);
  const ys: number[] = [];
  for (let index = 0; index < 18 * 60; index++) {
    run(procession, 1);
    expect(lanternOf(procession).positionTiles.x).toBe(0);
    ys.push(lanternOf(procession).positionTiles.y);
  }
  expect(Math.min(...ys)).toBeCloseTo(-8, 1);
  expect(Math.max(...ys)).toBeCloseTo(8, 1);

  const finale = drilled(3, 31, PAUSE_STEPS);
  finale.debugSettings = { ...finale.debugSettings, godMode: true };
  const angle = () => (Math.atan2(lanternOf(finale).positionTiles.y + 1, lanternOf(finale).positionTiles.x + 0.5) * 180) / Math.PI;
  const distance = () => Math.hypot(lanternOf(finale).positionTiles.x + 0.5, lanternOf(finale).positionTiles.y + 1);
  // It waits out the pause at the centre, so it drifts during the first 3 s of fire as in the fan game.
  expect(distance()).toBeCloseTo(0, 6);
  run(finale, 60);
  expect(distance()).toBeCloseTo(1.5, 6);
  run(finale, 120);
  expect(distance()).toBeCloseTo(4.5, 6);
  const start = angle();
  run(finale, 60);
  expect(distance()).toBeCloseTo(4.5, 6);
  expect((start - angle() + 360) % 360).toBeCloseTo(24, 6);
});

const bearingFromCentre = (at: { x: number; y: number }) =>
  ((Math.atan2(at.y - FIGHT_CENTRE.y, at.x - FIGHT_CENTRE.x) * 180) / Math.PI + 360) % 360;
const distanceFromCentre = (at: { x: number; y: number }) => Math.hypot(at.x - FIGHT_CENTRE.x, at.y - FIGHT_CENTRE.y);
/** The turn from one bearing to another, -180 to 180 degrees, clockwise positive. */
const turnBetween = (from: number, to: number) => ((to - from + 540) % 360) - 180;

test("in Remembrance the lantern and the orange flame circle clockwise at 20 deg/s on opposite sides", () => {
  const state = drilled(2, 31, 0);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  const lantern = state.enemies.find((enemy) => enemy.archetypeId === "umi-lantern")!;
  const rings: { at: number; spawn: { x: number; y: number }; bearings: number[]; lantern: number }[] = [];
  let nextId = state.nextShardId;
  let before = bearingFromCentre(lantern.positionTiles);
  for (let index = 0; index < 40 * 60; index++) {
    advanceSimulation(state, step, idle);
    expect(Math.abs(distanceFromCentre(lantern.positionTiles) - 5)).toBeLessThan(0.03);
    const shots = state.shards.filter((shard) => shard.id >= nextId && shard.projectileId === "umi-scythe");
    nextId = state.nextShardId;
    if (shots.length > 0)
      rings.push({ at: state.elapsedSeconds, spawn: shots[0]!.spawnPositionTiles, bearings: shots.map(bearingOf), lantern: bearingFromCentre(lantern.positionTiles) });
    if (index % 60 === 59) {
      const now = bearingFromCentre(lantern.positionTiles);
      expect(Math.abs(turnBetween(before, now) - 20)).toBeLessThan(0.1);
      before = now;
    }
  }
  expect(rings[0]!.at).toBeCloseTo(PAUSE_STEPS * step + 0.45, 1);
  expect(rings.length).toBeGreaterThanOrEqual(60);
  rings.forEach((ring, index) => {
    expect(Math.abs(ring.at - rings[0]!.at - 0.6 * index)).toBeLessThan(2 * step);
    expect(distanceFromCentre(ring.spawn)).toBeCloseTo(5, 3);
    expect(ring.bearings).toHaveLength(10);
    // Opposite the lantern on every lap, and the ring turns with it.
    expect(Math.abs(Math.abs(turnBetween(ring.lantern, bearingFromCentre(ring.spawn))) - 177.1)).toBeLessThan(1);
    expect(Math.abs(turnBetween(ring.lantern, ring.bearings[0]!) + 10.3)).toBeLessThan(1);
  });
});

test("the Remembrance boss turns three arms of stars counter-clockwise and the green flame leaves waves that start in turn", () => {
  const volleysOf = recordVolleys(drilled(2, 37, 0), 12 * 60);
  const stars = volleysOf("umi-star-spiral");
  expect(stars.every(({ shots }) => shots.length === 3)).toBe(true);
  stars.slice(1).forEach(({ at, shots }, index) => {
    expect(at - stars[index]!.at).toBeCloseTo(0.4, 1);
    expect(turnBetween(bearingOf(stars[index]!.shots[0]!), bearingOf(shots[0]!))).toBeCloseTo(-18, 6);
  });
  const waves = (["umi-wave", "umi-wave-long-wait", "umi-wave-short-wait"] as const).map(volleysOf);
  for (const volleys of waves)
    volleys.forEach(({ shots }, index) => {
      expect(shots).toHaveLength(1);
      const { spawnPositionTiles, orientationRadians } = shots[0]!;
      expect(distanceFromCentre(spawnPositionTiles)).toBeCloseTo(2, 6);
      // Each wave heads straight away from the centre.
      expect(turnBetween(bearingFromCentre(spawnPositionTiles), (orientationRadians * 180) / Math.PI)).toBeCloseTo(0, 6);
      if (index > 0)
        expect(turnBetween(bearingFromCentre(volleys[index - 1]!.shots[0]!.spawnPositionTiles), bearingFromCentre(spawnPositionTiles))).toBeCloseTo(28.6, 6);
    });
  const [now, long, short] = waves;
  expect(long![0]!.at).toBe(now![0]!.at);
  expect(short![0]!.at - now![0]!.at).toBeCloseTo(0.2, 1);

  const state = drilled(2, 37, PAUSE_STEPS + 30);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  const waiting = state.shards.find((shard) => shard.projectileId === "umi-wave-long-wait")!;
  run(state, 110);
  expect(distanceFromCentre(waiting.positionTiles)).toBeCloseTo(2, 6);
  run(state, 70);
  expect(distanceFromCentre(waiting.positionTiles)).toBeGreaterThan(2.5);
});

test("Remembrance rows of three spirits enter from outside and cross the centre, a thirteenth of a turn apart", () => {
  const volleysOf = recordVolleys(drilled(2, 41, 0), 30 * 60);
  const lanes = (["umi-spirit-13", "umi-spirit-12", "umi-spirit-11"] as const).map(volleysOf);
  const middle = lanes[1]!;
  expect(middle.length).toBeGreaterThan(26);
  middle.forEach(({ at, shots }, index) => {
    const shot = shots[0]!;
    expect(shots).toHaveLength(1);
    expect(distanceFromCentre(shot.spawnPositionTiles)).toBeCloseTo(12, 3);
    expect(Math.abs(Math.abs(turnBetween(bearingFromCentre(shot.spawnPositionTiles), bearingOf(shot))) - 180)).toBeLessThan(0.1);
    if (index > 0) expect(turnBetween(bearingOf(middle[index - 1]!.shots[0]!), bearingOf(shot))).toBeCloseTo(-360 / 13, 6);
    for (const lane of [lanes[0]!, lanes[2]!]) {
      expect(lane[index]!.at).toBe(at);
      expect(bearingOf(lane[index]!.shots[0]!)).toBeCloseTo(bearingOf(shot), 6);
      // 1.2 tiles along the row's heading and 1.5 across it.
      const from = lane[index]!.shots[0]!.spawnPositionTiles;
      expect(Math.hypot(from.x - shot.spawnPositionTiles.x, from.y - shot.spawnPositionTiles.y)).toBeCloseTo(Math.hypot(1.2, 1.5), 3);
    }
  });
});

test("the Finale boss turns a five-armed ring one way for 12 s, then a six-armed ring the other way", () => {
  const volleysOf = recordVolleys(drilled(3, 37, 0), 22 * 60);
  const five = volleysOf("umi-spiral-five");
  const six = volleysOf("umi-spiral-six");
  expect(five).toHaveLength(20);
  expect(five.every(({ shots }) => shots.length === 5)).toBe(true);
  expect(six.every(({ shots }) => shots.length === 6)).toBe(true);
  expect(five[0]!.at).toBeCloseTo(PAUSE_STEPS * step + 0.1, 1);
  expect(six[0]!.at).toBeCloseTo(PAUSE_STEPS * step + 12.6, 1);
  expect(five.at(-1)!.at).toBeLessThan(six[0]!.at);
  for (const group of [five, six])
    group.forEach(({ at }, index) => expect(Math.abs(at - group[0]!.at - 0.605 * index)).toBeLessThan(2 * step));
  const turn = (group: typeof five, index: number) =>
    (bearingOf(group[index]!.shots[0]!) - bearingOf(group[0]!.shots[0]!) + 720) % 360;
  expect(Math.cos((bearingOf(five[0]!.shots[0]!) * Math.PI) / 180)).toBeCloseTo(1, 4);
  expect(turn(five, 3)).toBeCloseTo(360 - 3 * 18.15, 6);
  expect(Math.abs(bearingOf(six[0]!.shots[0]!) - 260)).toBeLessThan(0.5);
  expect(turn(six, 3)).toBeCloseTo(3 * 18.23, 6);
});

test("a spiral shot bends 65 degrees off its start over its 10 s, each ring against the way it turns", () => {
  for (const [id, sweep] of [["umi-spiral-five", 65], ["umi-spiral-six", -65]] as const) {
    const projectile = config.projectiles[id] as BulletSpec;
    if (projectile.motion.kind !== "turning") throw new Error("a spiral shot must turn");
    const end = curvedShardPositionAtAge(projectile.motion, projectile.speedTilesPerSecond, { x: 0, y: 0 }, 0, 10);
    expect((Math.atan2(end.y, end.x) * 180) / Math.PI).toBeCloseTo(sweep, 6);
  }
});

test("two flames circle the Finale at 24 deg/s without a gap and fire a star a second toward the centre, at three speeds in turn", () => {
  const state = drilled(3, 41, 180);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  const stars: { flame: string; id: string; offBy: number }[] = [];
  let nextId = state.nextShardId;
  for (let index = 0; index < 33 * 60; index++) {
    const seconds = state.elapsedSeconds - PAUSE_STEPS * step;
    const places = ([["umi-flame-12", 12, 90], ["umi-flame-10", 10, 270]] as const).map(([id, radius, start]) => {
      const bearing = ((start + 24 * seconds) * Math.PI) / 180;
      const place = { x: -0.5 + radius * Math.cos(bearing), y: -1 + radius * Math.sin(bearing) };
      const flames = state.shards.filter((shard) => shard.projectileId === id);
      expect(flames).toHaveLength(1);
      expect(Math.hypot(flames[0]!.positionTiles.x - place.x, flames[0]!.positionTiles.y - place.y)).toBeLessThan(0.12);
      return { id, place };
    });
    advanceSimulation(state, step, idle);
    for (const star of state.shards.filter((shard) => shard.id >= nextId && shard.projectileId.startsWith("umi-star-"))) {
      const from = star.spawnPositionTiles;
      const { id } = places.find(({ place }) => Math.hypot(place.x - from.x, place.y - from.y) < 0.2)!;
      const toCentre = (Math.atan2(FIGHT_CENTRE.y - from.y, FIGHT_CENTRE.x - from.x) * 180) / Math.PI;
      stars.push({ flame: id, id: star.projectileId, offBy: ((bearingOf(star) - toCentre + 540) % 360) - 180 });
    }
    nextId = state.nextShardId;
  }
  for (const id of ["umi-flame-12", "umi-flame-10"])
    expect(stars.filter(({ flame }) => flame === id).map((star) => star.id)).toEqual(
      // The first star leaves at the step the recording starts from, so the second one is the first seen.
      Array.from({ length: 33 }, (_, index) => ["umi-star-middle", "umi-star-slow", "umi-star-fast"][index % 3]),
    );
  for (const { offBy } of stars) expect(Math.abs(offBy)).toBeLessThanOrEqual(30.01);
  expect(Math.max(...stars.map(({ offBy }) => offBy))).toBeGreaterThan(15);
  expect(Math.min(...stars.map(({ offBy }) => offBy))).toBeLessThan(-15);
});

test("Finale explosions alternate sides every 3 s after a 1.5 s warning and add rainbow rings from the seventh", () => {
  const warningsAt = (seconds: number) =>
    volleyWarningsOf(drilled(3, 43, PAUSE_STEPS +Math.round(seconds / step)))
      .map(({ positionTiles }) => `${positionTiles.x},${positionTiles.y}`)
      .sort();
  expect(warningsAt(10.4)).toEqual([]);
  expect(warningsAt(10.6)).toEqual(["-8.5,-1", "7.5,-1"]);
  expect(warningsAt(14)).toEqual(["-0.5,-9", "-0.5,7"]);
  const volleysOf = recordVolleys(drilled(3, 43, 0), 40 * 60);
  const sides = [["-8.5,-1", "7.5,-1"], ["-0.5,-9", "-0.5,7"]];
  for (const [id, first, count] of [["umi-explosion-slow", 12, 9], ["umi-explosion-fast", 12, 9], ["umi-explosion-rainbow", 30, 3]] as const) {
    const volleys = volleysOf(id);
    expect(volleys).toHaveLength(count);
    volleys.forEach(({ at, shots }, index) => {
      expect(at).toBeCloseTo(PAUSE_STEPS * step + first + 3 * index, 1);
      expect(shots).toHaveLength(16);
      const from = new Set(shots.map((shard) => `${shard.spawnPositionTiles.x},${shard.spawnPositionTiles.y}`));
      expect([...from].sort()).toEqual(sides[index % 2]);
    });
  }
});

// The fan game leaves a strip at the right wall in Procession and the corners in Finale untouched; the added lanes close them.
test.each([
  [0, -20, 0],
  [0, 20, 0],
  [0, -20, 20],
  [0, 20, 20],
  [0, -20, -20],
  [0, 20, -20],
  [2, -20, 20],
  [2, 20, 20],
  [2, -20, -20],
  [2, 20, -20],
  [3, -20, 20],
  [3, 20, 20],
  [3, -20, -20],
  [3, 20, -20],
])("phase %i leaves no safe place against the wall at (%i, %i)", (phaseIndex, x, y) => {
  const state = drilled(phaseIndex, 5, 8 * 60);
  const hitTimes = [state.elapsedSeconds];
  const hits = new Set<number>();
  for (let index = 0; index < 30 * 60; index++) {
    state.player.healthHp = 700;
    state.player.positionTiles = { x, y };
    advanceSimulation(state, step, idle);
    for (const shard of state.shards)
      if (shard.hasHitPlayer && !hits.has(shard.id)) {
        hits.add(shard.id);
        hitTimes.push(state.elapsedSeconds);
      }
  }
  hitTimes.push(state.elapsedSeconds);
  const gaps = hitTimes.slice(1).map((time, index) => time - hitTimes[index]!);
  expect(Math.max(...gaps)).toBeLessThan(5);
});
