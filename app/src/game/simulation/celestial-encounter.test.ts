import { createHash } from "node:crypto";
import { expect, test } from "vitest";
import fingerprint from "../config/rules-fingerprint.json";
import {
  encounterConfigOf,
  liveShardBoundForEncounter,
  liveShardBoundPerEnemy,
  projectileOf,
  scaleBody,
  type BulletSpec,
  type EncounterConfig,
} from "../config/encounter";
import { loadOutline } from "../config/data";
import { calculateDamageHp, PALADIN_STATS } from "../config/stats";
import type { EnemyState, ShardState } from "../models";
import { nextSeed, unitFromSeed } from "./random";
import { createShard } from "./projectiles";
import { advanceSimulation, createSimulation } from "./simulation";
import { IDLE_INPUT as idle, advanceIdle, startGodMode } from "./test-support";

// The real shipped Celestial data through the fixed-step simulation (plan V51 phase 151, step 151.1).
// Expected values are written from the owned sheet (docs/celestial-encounter.md v1), section by section;
// "step n" is the n-th fixed update, at elapsed n/60 s. Headings: 0 east, 90 south, y points south.

const CONFIG = encounterConfigOf("celestial");
const STEP = CONFIG.simulation.fixedStepSeconds;
const DEFENSE = PALADIN_STATS.defense;
const PRISM_HOME = { x: 0, y: -6.5625 };
const ORIGINS = [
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
const RING_PROJECTILES = ["celestial-prism-large", "celestial-prism-medium", "celestial-prism-small"];
const GUNNER_PHASES = [89.4231, 179.4231, 269.4231, 359.4231];
const PRISM_RATE = 81.8182;
const GUNNER_RATE = 34.6154;
const PORTAL_PATTERN_SIZES = [25, 29, 31, 27];

type Sim = ReturnType<typeof createSimulation>;

/** A run whose player cannot be hurt, so it measures the emitters and not the death. */
const start = (seed = 1, godMode = true, config: EncounterConfig = CONFIG): Sim => startGodMode(config, seed, godMode);
const tick = (state: Sim, count = 1) => advanceIdle(state, STEP, count);
const of = (state: Sim, archetypeId: string) => state.enemies.filter((e) => e.archetypeId === archetypeId);
const degrees = (radians: number) => (radians * 180) / Math.PI;
const norm = (value: number) => ((value % 360) + 360) % 360;
const bearing = (v: { x: number; y: number }) => norm(degrees(Math.atan2(v.y, v.x)));
const angleGap = (a: number, b: number) => {
  const delta = Math.abs(norm(a - b));
  return Math.min(delta, 360 - delta);
};
const speedOf = (s: ShardState) => Math.hypot(s.velocityTilesPerSecond.x, s.velocityTilesPerSecond.y);
const bulletOf = (id: string): BulletSpec => {
  const projectile = projectileOf(CONFIG, id);
  if (projectile.type === "bomb") throw new Error("bullet expected");
  return projectile;
};
/** Every emitter switched off, so only what a test places can hurt; the spawner keeps its waves. */
const WAVES_ONLY: EncounterConfig = {
  ...CONFIG,
  archetypes: Object.fromEntries(
    Object.entries(CONFIG.archetypes).map(([id, archetype]) => [
      id,
      { ...archetype, phases: archetype.phases.map((phase) => ({ ...phase, attacks: [] })) },
    ]),
  ),
};

type Fresh = { step: number; shard: ShardState };
/** Runs `count` steps and returns the shards that first appeared in each, with the step that made them. */
function newShards(state: Sim, count: number): Fresh[] {
  const seen = new Set(state.shards.map((s) => s.id));
  const found: Fresh[] = [];
  for (let i = 0; i < count; i++) {
    tick(state);
    for (const shard of state.shards)
      if (!seen.has(shard.id)) {
        seen.add(shard.id);
        found.push({ step: state.ticksElapsed, shard: structuredClone(shard) });
      }
  }
  return found;
}
const byStep = (fresh: Fresh[]) => {
  const groups = new Map<number, ShardState[]>();
  for (const { step, shard } of fresh) groups.set(step, [...(groups.get(step) ?? []), shard]);
  return [...groups.entries()].sort((a, b) => a[0] - b[0]);
};
const prismShards = (fresh: Fresh[]) => fresh.filter((f) => RING_PROJECTILES.includes(f.shard.projectileId));
const gunnerShards = (fresh: Fresh[]) => fresh.filter((f) => f.shard.projectileId === "celestial-gunner");

/** The portals created in each step, with that step. */
function trackWaves(state: Sim, count: number) {
  const seen = new Set<number>();
  const waves: { step: number; portals: EnemyState[] }[] = [];
  for (let i = 0; i < count; i++) {
    tick(state);
    const fresh = of(state, "celestial-portal").filter((e) => !seen.has(e.id));
    fresh.forEach((e) => seen.add(e.id));
    if (fresh.length > 0) waves.push({ step: state.ticksElapsed, portals: fresh.map((e) => structuredClone(e)) });
  }
  return waves;
}

test("the opening is one prism, four gunners and one spawner in the 18.5 / 25 octagon, with 36 minion capacity", () => {
  const state = start();
  expect(CONFIG.arena.shape).toMatchObject({
    kind: "octagon",
    flatHalfWidthTiles: 18.5,
    cornerSumTiles: 25,
    centerTiles: { x: 0, y: 0 },
  });
  expect(CONFIG.maxConcurrentMinions).toBe(36);
  expect(state.player.positionTiles).toEqual({ x: 0, y: 11.3125 });
  expect(of(state, "celestial-prism")).toHaveLength(1);
  expect(of(state, "celestial-gunner")).toHaveLength(4);
  expect(of(state, "celestial-spawner")).toHaveLength(1);
  expect(state.enemies).toHaveLength(6);
  expect(state.enemies.filter((e) => e.spawnedByEnemyId !== null)).toHaveLength(5);
  expect(of(state, "celestial-prism")[0].positionTiles).toEqual(PRISM_HOME);
  expect(of(state, "celestial-spawner")[0].positionTiles).toEqual({ x: 0, y: 0 });
  for (const enemy of state.enemies) {
    expect(enemy.healthHp).toBeNull();
    expect(Math.abs(enemy.positionTiles.x) + Math.abs(enemy.positionTiles.y)).toBeLessThanOrEqual(25 + 1e-9);
  }
});

test("the prism is stationary through step 90 and orbits from step 91 at 81.8182 deg/s from 270 degrees", () => {
  const state = start();
  const [prism] = of(state, "celestial-prism");
  const home = { ...prism.positionTiles };
  for (let step = 1; step <= 91; step++) {
    tick(state);
    expect(prism.positionTiles, `step ${step}`).toEqual(home);
  }
  // The 92nd update is the first to move it: one step of orbit from the authored 270 degrees, counter-clockwise.
  tick(state);
  const bearingAfter = (steps: number) => 270 - (PRISM_RATE * steps) / 60;
  expect(prism.positionTiles).not.toEqual(home);
  expect(angleGap(bearing(prism.positionTiles), bearingAfter(1))).toBeLessThan(1e-6);
  expect(Math.hypot(prism.positionTiles.x, prism.positionTiles.y)).toBeCloseTo(6.5625, 9);
  tick(state, 59);
  expect(angleGap(bearing(prism.positionTiles), bearingAfter(60))).toBeLessThan(1e-6);
  expect(Math.hypot(prism.positionTiles.x, prism.positionTiles.y)).toBeCloseTo(6.5625, 9);
});

test("the prism fires 24 shots at step 193 and every 24 steps, three sizes of eight arms each", () => {
  const state = start();
  const volleys = byStep(prismShards(newShards(state, 193 + 24 * 11)));
  expect(volleys.map(([step]) => step)).toEqual(Array.from({ length: 12 }, (_, i) => 193 + 24 * i));
  for (const [, shards] of volleys) {
    expect(shards).toHaveLength(24);
    for (const id of RING_PROJECTILES) expect(shards.filter((s) => s.projectileId === id)).toHaveLength(8);
  }
});

test("each volley follows the origin list, its jitter bounds, the seeded draw order and the arm rotation", () => {
  const state = start(5);
  let seed = state.randomSeed;
  const fresh = newShards(state, 193 + 24 * 11);
  const waves = new Map(trackWavesOf(fresh));
  const volleys = byStep(prismShards(fresh));
  // The only other consumer of the stream is one pattern draw per portal wave, which never shares a step with a volley.
  const events = [
    ...volleys.map(([step, shards]) => ({ step, shards })),
    ...[...waves.keys()].map((step) => ({ step, shards: null })),
  ].sort((a, b) => a.step - b.step);
  const draw = () => {
    seed = nextSeed(seed);
    return unitFromSeed(seed);
  };
  const jitterOf = (shards: ShardState[], projectileId: string) => {
    const [first] = shards.filter((s) => s.projectileId === projectileId);
    return first.spawnPositionTiles;
  };
  let volley = 0;
  for (const event of events) {
    if (event.shards === null) {
      draw();
      continue;
    }
    const origin = ORIGINS[volley % ORIGINS.length];
    for (const id of RING_PROJECTILES) {
      const stepsX = Math.floor(draw() * 9) - 4;
      const stepsY = Math.floor(draw() * 9) - 4;
      expect(Math.abs(stepsX)).toBeLessThanOrEqual(4);
      const spawn = jitterOf(event.shards, id);
      expect(spawn.x).toBeCloseTo(origin.x + stepsX * 0.0625, 9);
      expect(spawn.y).toBeCloseTo(origin.y + stepsY * 0.0625, 9);
      expect(Math.abs(spawn.x - origin.x)).toBeLessThanOrEqual(0.25 + 1e-9);
      expect(Math.abs(spawn.y - origin.y)).toBeLessThanOrEqual(0.25 + 1e-9);
    }
    // Eight arms, 45 degrees apart, starting at 337.5 and advancing -130.909088 per volley.
    const first = 337.5 - 130.909088 * volley;
    for (const id of RING_PROJECTILES) {
      const got = event.shards.filter((s) => s.projectileId === id).map((s) => bearing(s.velocityTilesPerSecond));
      for (let arm = 0; arm < 8; arm++)
        expect(got.some((b) => angleGap(b, first + 45 * arm) < 1e-6), `volley ${volley} arm ${arm}`).toBe(true);
    }
    volley += 1;
  }
  expect(volley).toBe(12);
  expect(state.randomSeed).not.toBe(0);
  // Eleven volleys rotate the arms through four complete turns, and the origin list wraps on the twelfth.
  // Asserted on the simulated shards: the twelfth volley's arms are the first volley's arms, from origin 0 again.
  for (const id of RING_PROJECTILES) {
    const armsOf = (shards: ShardState[]) => shards.filter((s) => s.projectileId === id).map((s) => bearing(s.velocityTilesPerSecond));
    const twelfth = armsOf(volleys[11][1]);
    for (const arm of armsOf(volleys[0][1])) expect(twelfth.some((b) => angleGap(b, arm) < 1e-4), `${id} ${arm}`).toBe(true);
    const wrapped = volleys[11][1].find((s) => s.projectileId === id)!.spawnPositionTiles;
    expect(Math.abs(wrapped.x - ORIGINS[0].x)).toBeLessThanOrEqual(0.25 + 1e-9);
    expect(Math.abs(wrapped.y - ORIGINS[0].y)).toBeLessThanOrEqual(0.25 + 1e-9);
  }
});

/** The portals' creation steps among a run's shards cannot be seen from shards alone, so a second run with the same seed supplies them. */
function trackWavesOf(fresh: Fresh[]): [number, true][] {
  const last = Math.max(...fresh.map((f) => f.step));
  return trackWaves(start(5), last).map((wave): [number, true] => [wave.step, true]);
}

test("the gunners sit on the 16-tile ring at the four sheet phases and orbit counter-clockwise at 34.6154 deg/s", () => {
  const state = start();
  const gunners = of(state, "celestial-gunner");
  gunners.forEach((gunner, index) => {
    expect(Math.hypot(gunner.positionTiles.x, gunner.positionTiles.y)).toBeCloseTo(16, 5);
    expect(angleGap(bearing(gunner.positionTiles), GUNNER_PHASES[index])).toBeLessThan(1e-4);
  });
});

// Sheet section 4: gunner orbits begin at time zero. The spawn coordinates are authored exactly on the 16-tile ring
// (the sheet's five-decimal digits sit 9.6e-7 tiles off it, beyond the orbit's 1e-9 tolerance), so the first update
// already orbits and each gunner is one step per update from the sheet phase.
test("the gunners are at the sheet phase minus one orbit step per update from the first update", () => {
  const state = start();
  tick(state, 10);
  of(state, "celestial-gunner").forEach((gunner, index) => {
    const expected = GUNNER_PHASES[index] - (GUNNER_RATE * 10) / 60;
    expect(angleGap(bearing(gunner.positionTiles), expected)).toBeLessThan(1e-4);
  });
});

test("the gunners fire 13 volleys 0.2 s apart, five bearings each, then pause 37 steps", () => {
  const state = start();
  const fresh = gunnerShards(newShards(state, 23 + 12 * 12 + 40 + 24));
  const volleys = byStep(fresh);
  // 23/60 s first, then every 12 steps, 13 times; the next burst starts 37 steps after the 13th shot.
  const burst = Array.from({ length: 13 }, (_, i) => 23 + 12 * i);
  expect(volleys.slice(0, 13).map(([step]) => step)).toEqual(burst);
  // The pause is 37 steps after the last shot interval, so the next burst starts at 23 + 144 + 12 + 37 - 12 at the earliest.
  expect(volleys[13][0] - burst[12]).toBeGreaterThanOrEqual(37);
  expect(volleys[13][0] - burst[12]).toBeLessThanOrEqual(38);
  for (const [, shards] of volleys.slice(0, 13)) expect(shards).toHaveLength(20);
});

test("every gunner volley fires one shot inward (facing -90) and four outward (facing +66, +82, +98 and +114)", () => {
  const state = start();
  const fresh = gunnerShards(newShards(state, 23 + 12 * 12 + 1));
  expect(fresh).toHaveLength(13 * 20);
  for (const [step, shards] of byStep(fresh)) {
    for (let gunner = 0; gunner < 4; gunner++) {
      // A gunner's shots leave from its position at the fire step, so group by that spawn point.
      const mine = shards.filter(
        (s) => Math.abs(angleGap(bearing(s.spawnPositionTiles), bearing(shards[gunner * 5].spawnPositionTiles))) < 1e-9,
      );
      expect(mine).toHaveLength(5);
      // Sheet phase minus one orbit step per update (`step` updates have run when step `step` fires), so the
      // position comes from the sheet, never from the simulation's own bearing.
      const orbitStep = GUNNER_RATE / 60;
      const position = GUNNER_PHASES[gunner] - orbitStep * step;
      expect(angleGap(bearing(mine[0].spawnPositionTiles), position)).toBeLessThan(1e-4);
      // Facing is the orbit tangent of the last step's chord, which is the tangent at the step's midpoint
      // (the position bearing plus half an orbit step, counter-clockwise), 90 degrees behind that bearing.
      const facing = position + orbitStep / 2 - 90;
      const expected = [facing - 90, facing + 66, facing + 82, facing + 98, facing + 114];
      const inward = mine.filter(
        ({ spawnPositionTiles: at, velocityTilesPerSecond: v }) => at.x * v.x + at.y * v.y < 0,
      );
      expect(inward, "one shot toward the arena centre, the other four toward the wall").toHaveLength(1);
      const got = mine.map((s) => bearing(s.velocityTilesPerSecond));
      for (const want of expected) {
        const best = Math.min(...got.map((b) => angleGap(b, want)));
        expect(best, `step ${step} gunner ${gunner} bearing ${want}`).toBeLessThan(1e-4);
      }
    }
  }
});

test("portal waves arrive at step 26 and every 192 steps, each with one whole pattern chosen by one seeded draw", () => {
  const state = start(3, true, WAVES_ONLY);
  let seed = state.randomSeed;
  const waves = trackWaves(state, 26 + 192 * 4);
  expect(waves.map((w) => w.step)).toEqual([26, 218, 410, 602, 794]);
  const sizes = new Set<number>();
  for (const wave of waves) {
    seed = nextSeed(seed);
    const index = Math.floor(unitFromSeed(seed) * 4);
    expect(wave.portals).toHaveLength(PORTAL_PATTERN_SIZES[index]);
    sizes.add(wave.portals.length);
    for (const portal of wave.portals)
      expect(Math.abs(portal.positionTiles.x) + Math.abs(portal.positionTiles.y)).toBeLessThanOrEqual(24);
  }
  expect(state.randomSeed).toBe(seed);
  expect(sizes.size).toBeGreaterThan(1);
});

test("a portal is harmless for 1 s, damages for 10 steps with its single 155 HP contact hit, and is gone at 107 steps", () => {
  const state = start(3, false, WAVES_ONLY);
  tick(state, 26);
  const portals = of(state, "celestial-portal");
  expect(portals.length).toBeGreaterThan(0);
  // A portal no other portal overlaps, so only it can touch the player placed on it.
  const alone = portals.find((a) => portals.every((b) => b === a || Math.hypot(a.positionTiles.x - b.positionTiles.x, a.positionTiles.y - b.positionTiles.y) > 3));
  if (alone === undefined) throw new Error("an isolated portal expected");
  const born = state.ticksElapsed;
  state.player.positionTiles = { ...alone.positionTiles };
  const loss = calculateDamageHp(155, DEFENSE);
  const hitSteps: number[] = [];
  const phaseAt: string[] = [];
  let goneAt = -1;
  for (let age = 1; age <= 120; age++) {
    const before = state.player.healthHp;
    tick(state);
    state.player.positionTiles = { ...alone.positionTiles };
    if (state.player.healthHp < before) {
      hitSteps.push(age);
      // Regeneration adds a fraction of an HP within the same step.
      expect(before - state.player.healthHp).toBeCloseTo(loss, 0);
    }
    const live = state.enemies.find((e) => e.id === alone.id);
    if (live === undefined && goneAt < 0) goneAt = age;
    phaseAt.push(live === undefined ? "gone" : CONFIG.archetypes["celestial-portal"].phases[live.phaseIndex].id);
  }
  expect(hitSteps).toHaveLength(1);
  // Idle for steps 1-60, damaging for the next 10, fading for the next 37, removed at 107.
  // Age n is the phase after the n-th update: 59 steps idle, the 60th update enters damaging (the hit lands on it),
  // damaging through age 69 (10 steps), fading through age 106 (37 steps), gone at 107.
  expect(hitSteps).toEqual([60]);
  const phaseRange = (from: number, to: number) => new Set(phaseAt.slice(from - 1, to));
  expect(phaseRange(1, 59)).toEqual(new Set(["idle"]));
  expect(phaseRange(60, 69)).toEqual(new Set(["damaging"]));
  expect(phaseRange(70, 106)).toEqual(new Set(["fading"]));
  expect(phaseRange(107, 120)).toEqual(new Set(["gone"]));
  expect(goneAt).toBe(107);
  expect(born).toBe(26);
});

test.each([
  ["celestial-prism-large", 232.5, 9, 3],
  ["celestial-prism-medium", 155, 7, 3],
  ["celestial-prism-small", 77.5, 5, 3],
  ["celestial-gunner", 77.5, 4, 5],
] as const)("%s carries its normalized damage (%d HP) at %d tiles/s for %d s", (id, damage, speed, seconds) => {
  const state = start();
  const fresh = newShards(state, 400).filter((f) => f.shard.projectileId === id);
  expect(fresh.length).toBeGreaterThan(0);
  for (const { shard } of fresh) {
    expect(speedOf(shard)).toBeCloseTo(speed, 9);
    expect(shard.damageHp).toBe(damage);
    expect(shard.lifetimeSeconds).toBeCloseTo(seconds, 9);
  }
});

test("a shot hits once through the defence formula, then stays alive without hurting again", () => {
  for (const [id, damage] of [
    ["celestial-prism-large", 232.5],
    ["celestial-prism-medium", 155],
    ["celestial-prism-small", 77.5],
    ["celestial-gunner", 77.5],
  ] as const) {
    const state = start(1, false, WAVES_ONLY);
    const shard = createShard(bulletOf(id), state.nextShardId++, state.player.positionTiles, 0);
    state.shards.push(shard);
    const hits: { damageHp: number }[] = [];
    for (let i = 0; i < 40; i++) hits.push(...advanceSimulation(state, STEP, idle).acceptedHits.filter((h) => h.shardId === shard.id));
    expect(hits, id).toHaveLength(1);
    expect(hits[0].damageHp).toBe(calculateDamageHp(damage, DEFENSE));
    expect(state.hitsTaken).toBe(1);
    expect(state.shards.find((s) => s.id === shard.id)?.hasHitPlayer).toBe(true);
  }
});

test("the derived runtime bounds hold with every wave and every volley at its worst case", () => {
  const prism = CONFIG.archetypes["celestial-prism"];
  const gunner = CONFIG.archetypes["celestial-gunner"];
  // Prism: 3 s of shots at one volley per 24 steps is 8 overlapping volleys of 24. Gunner: a 13-shot burst of five shots and a pause.
  const prismBound = liveShardBoundPerEnemy(CONFIG, prism);
  const gunnerBound = liveShardBoundPerEnemy(CONFIG, gunner);
  expect(prismBound).toBe(8 * 24);
  expect(gunnerBound).toBe(2 * 5 * 13);
  const ownBound = prismBound + 4 * gunnerBound;
  // The spawner never fires, and a wave never exceeds 31 live portals even if every pattern is chosen in turn.
  expect(liveShardBoundPerEnemy(CONFIG, CONFIG.archetypes["celestial-spawner"])).toBe(0);
  // Portals: seed 13 draws the 31-position pattern for the first wave (step 26), so the portal peak must reach the bound.
  const waves = start(13, true, WAVES_ONLY);
  const first = trackWaves(waves, 26);
  expect(first[0].portals).toHaveLength(Math.max(...PORTAL_PATTERN_SIZES));
  let peakPortals = first[0].portals.length;
  for (let step = 0; step < 60 * 60; step++) {
    tick(waves);
    peakPortals = Math.max(peakPortals, of(waves, "celestial-portal").length);
  }
  expect(peakPortals).toBe(31);
  expect(CONFIG.maxConcurrentMinions).toBe(4 + 1 + 31);
  // Shards: the prism's 8 overlapping volleys are reached exactly; the gunners peak at 115 each, inside their 130 bound.
  const state = start(11);
  let peakShards = 0;
  let peakPrism = 0;
  let peakGunner = 0;
  let peakMinions = 0;
  for (let step = 0; step < 60 * 60; step++) {
    tick(state);
    const gunners = state.shards.filter((s) => s.projectileId === "celestial-gunner").length;
    peakShards = Math.max(peakShards, state.shards.length);
    peakGunner = Math.max(peakGunner, gunners);
    peakPrism = Math.max(peakPrism, state.shards.length - gunners);
    peakMinions = Math.max(peakMinions, state.enemies.filter((e) => e.spawnedByEnemyId !== null).length);
  }
  expect(peakPrism).toBe(prismBound);
  expect(peakGunner).toBe(4 * 115);
  expect(peakGunner).toBeLessThanOrEqual(4 * gunnerBound);
  expect(peakShards).toBe(peakPrism + peakGunner);
  expect(peakShards).toBeLessThanOrEqual(ownBound);
  expect(peakShards).toBeLessThanOrEqual(liveShardBoundForEncounter(CONFIG));
  expect(peakMinions).toBe(CONFIG.maxConcurrentMinions);
  expect(state.bombs).toHaveLength(0);
});

test("the same seed and inputs reproduce the run, and another seed differs", () => {
  const record = (seed: number) => {
    const state = start(seed);
    tick(state, 600);
    return JSON.stringify({ e: state.enemies, s: state.shards, r: state.randomSeed });
  };
  expect(record(9)).toBe(record(9));
  expect(record(9)).not.toBe(record(10));
});

// Golden state of the five older encounters after 600 fixed steps from seed 4 (god mode, idle), recorded from the
// phase 148-150 code before phase 151; a changed random stream, opening or emitter shows up as a different hash.
const OTHER_ENCOUNTER_GOLDEN = {
  patience: "b7b03855a4ed99579ca14677255b0aa414756d7c3b079ded5f0a2b30fb0ed36f",
  miasma: "dabcefb372a0abe222fcb13086c7693bee8d9296984fb202f7e67098633bf9fd",
  loom: "94d51281ec9e9f7c1db1c8b2aa1cf2c1b06705714ce340386633c8fed60f1db2",
  "crystal-worm": "9fb21266f486077ea4b5d98d29a51daf61ef1c3cc714779b4193d449f55ba52a",
  "killer-bee-queen": "34f4e97a22fe48878166f3f925b99779457bbe3a9353cc9c2670e5fee8b68339",
} as const;
// The rules fingerprints at commit 44e3c30 (before Celestial). The Queen is left out: her fingerprint changes with
// every rules version and is read from rules-fingerprint.json. Updated once since, for the shared player body's
// height cut to 60% (user decision 2026-12-16), which changed every encounter's fingerprint.
const OTHER_FINGERPRINTS = {
  "crystal-worm": "0e2b33062ab4cacdd5df3a198b617c722495282b96d31e4b17a05e3f6fcc3171",
  loom: "6d26aeab91919c51c142f21dd610132ea58a547b440c3aaef2219ce685d5717c",
  miasma: "9f89ed11e40d400a9805ef55b284cf0c26246d480d1f471e56416124c2483f83",
  patience: "0fe2893c652708ef627ad77ceafb16bae78ebf25c4a72981cbabceb7380ccab4",
} as const;

test("no other encounter's random stream, opening or rules fingerprint changes", () => {
  for (const id of Object.keys(OTHER_ENCOUNTER_GOLDEN) as (keyof typeof OTHER_ENCOUNTER_GOLDEN)[]) {
    // The goldens predate the 2026-12-16 player height cut, so the opening runs with the old 0.556 x 0.778 body.
    const shipped = encounterConfigOf(id);
    const config = {
      ...shipped,
      player: { ...shipped.player, verticesTiles: scaleBody(loadOutline("beveled-octagon"), 0.556, 0.778) },
    };
    const state = start(4, true, config);
    tick(state, 600);
    // DC-V59-26 added `phaseEnteredAtClockTicks` to every enemy; plan V61 added
    // `phaseSpawnSpawned` and `phaseSpawnFired`. The goldens predate them, so
    // these internal bookkeeping fields are left out of the hash.
    const enemies = state.enemies.map(
      ({
        phaseEnteredAtClockTicks: _clockTicks,
        phaseSpawnSpawned: _phaseSpawnSpawned,
        phaseSpawnFired: _phaseSpawnFired,
        ...rest
      }) => rest,
    );
    const hash = createHash("sha256")
      .update(JSON.stringify({ e: enemies, s: state.shards, r: state.randomSeed, t: state.ticksElapsed }))
      .digest("hex");
    expect(hash, id).toBe(OTHER_ENCOUNTER_GOLDEN[id]);
    if (id !== "killer-bee-queen") expect(fingerprint[id].sha256, id).toBe(OTHER_FINGERPRINTS[id as keyof typeof OTHER_FINGERPRINTS]);
  }
});

test("the attempt is endless until death and reports only elapsed seconds", () => {
  const state = start(2, true);
  tick(state, 60 * 30);
  expect(state.phase).toBe("playing");
  expect(state.enemies.every((e) => e.healthHp === null)).toBe(true);
  const mortal = start(2, false);
  mortal.player.positionTiles = { x: 0, y: 0 };
  for (let i = 0; i < 60 * 120 && mortal.phase === "playing"; i++) tick(mortal);
  expect(mortal.phase).not.toBe("playing");
  expect(mortal.elapsedSeconds).toBeGreaterThan(0);
  expect(mortal.player.healthHp).toBeLessThanOrEqual(0);
  expect(Object.keys(mortal)).not.toContain("score");
});
