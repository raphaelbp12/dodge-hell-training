import { describe, expect, test } from "vitest";
import skyData from "../data/enemies/orrery-sky.json";
import { encounterConfigOf, projectileOf, type BulletSpec, type EncounterConfig } from "../config/encounter";
import type { ShardState } from "../models";
import { hasCondition } from "./conditions";
import { acceleratingDistanceAtAge, createShard, curvedShardPositionAtAge } from "./projectiles";
import { advanceSimulation, createSimulation } from "./simulation";
import { IDLE_INPUT as idle, startGodMode } from "./test-support";

// The real shipped Orrery data through the fixed-step simulation (plan V59 step 165.2).
// Expected values are written from the Value Sheet; "step n" is the n-th fixed update, at n/60 s.
// Bearings: 0 east, angles grow clockwise on screen (y points south).

const CONFIG = encounterConfigOf("orrery");
const STEP = CONFIG.simulation.fixedStepSeconds;
const SEED = 20261215;

type Sim = ReturnType<typeof createSimulation>;
type Vec = { x: number; y: number };

const start = (seed = SEED, godMode = true, config: EncounterConfig = CONFIG): Sim => startGodMode(config, seed, godMode);
const tick = (state: Sim, input: Parameters<typeof advanceSimulation>[2] = idle) => advanceSimulation(state, STEP, input);
const of = (state: Sim, id: string) => state.enemies.filter((e) => e.archetypeId === id);
const norm = (degrees: number) => ((degrees % 360) + 360) % 360;
const bearing = (v: Vec) => norm((Math.atan2(v.y, v.x) * 180) / Math.PI);
const gap = (a: number, b: number) => Math.min(norm(a - b), 360 - norm(a - b));
const radius = (v: Vec) => Math.hypot(v.x, v.y);
const bulletOf = (id: string): BulletSpec => {
  const projectile = projectileOf(CONFIG, id);
  if (projectile.type === "bomb") throw new Error("bullet expected");
  return projectile;
};

/** Every attack switched off, so only what a test places can hurt. */
const STRIPPED: EncounterConfig = {
  ...CONFIG,
  archetypes: Object.fromEntries(
    Object.entries(CONFIG.archetypes).map(([id, archetype]) => [
      id,
      { ...archetype, phases: archetype.phases.map((phase) => ({ ...phase, attacks: [] })) },
    ]),
  ),
};
/** Only the named archetype keeps its attacks. */
const onlyAttacking = (archetypeId: string): EncounterConfig => ({
  ...CONFIG,
  archetypes: Object.fromEntries(
    Object.entries(CONFIG.archetypes).map(([id, archetype]) => [
      id,
      id === archetypeId
        ? archetype
        : { ...archetype, phases: archetype.phases.map((phase) => ({ ...phase, attacks: [] })) },
    ]),
  ),
});

type Fresh = { step: number; shard: ShardState };
/** Runs `count` steps and returns each shard of `projectileId` with the step in which it first appeared. */
const withoutSpawnWaves = (config: EncounterConfig): EncounterConfig => ({
  ...config,
  archetypes: Object.fromEntries(Object.entries(config.archetypes).map(([id, archetype]) => [id, { ...archetype, spawnWaves: undefined }])),
});
function newShards(state: Sim, count: number, projectileId: string, each?: (step: number) => void): Fresh[] {
  const seen = new Set(state.shards.map((s) => s.id));
  const found: Fresh[] = [];
  for (let i = 0; i < count; i++) {
    tick(state);
    each?.(state.ticksElapsed);
    for (const shard of state.shards)
      if (!seen.has(shard.id)) {
        seen.add(shard.id);
        if (shard.projectileId === projectileId) found.push({ step: state.ticksElapsed, shard: structuredClone(shard) });
      }
  }
  return found;
}
const steps = (fresh: Fresh[]) => [...new Set(fresh.map((f) => f.step))];

test("the arena, the player, the rules version and the 28 enemies after the first step", () => {
  expect(CONFIG.rulesVersion).toBe("orrery-paladin-v6");
  expect(CONFIG.arena.shape).toMatchObject({ kind: "circle", radiusTiles: 11.5 });
  const state = createSimulation(CONFIG, SEED);
  expect(state.player.positionTiles).toEqual({ x: 0, y: 5.5 });
  expect(hasCondition(state.player, "sick")).toBe(true);
  tick(state);
  const counts = Object.fromEntries(
    [...new Set(state.enemies.map((e) => e.archetypeId))].map((id) => [id, of(state, id).length]),
  );
  expect(counts).toEqual({
    "orrery-core": 1,
    "orrery-lamp": 1,
    "orrery-wanderer": 1,
    "orrery-cage-post-inner": 6,
    "orrery-cage-post-outer": 6,
    "orrery-rim-post": 12,
    "orrery-sky": 1,
  });
  expect(state.enemies).toHaveLength(28);
});

test("the Lamp and the Wanderer stay on their rings, turn opposite ways and meet every 600 steps from step 300", () => {
  const state = start(SEED, true, STRIPPED);
  const lamp = () => of(state, "orrery-lamp")[0].positionTiles;
  const wanderer = () => of(state, "orrery-wanderer")[0].positionTiles;
  tick(state);
  let lampBearing = bearing(lamp());
  let wandererBearing = bearing(wanderer());
  const meetings: number[] = [];
  let lampTurn = 0;
  let wandererTurn = 0;
  const signed = (from: number, to: number) => ((to - from + 540) % 360) - 180;
  for (let i = 0; i < 1200; i++) {
    tick(state);
    expect(radius(lamp())).toBeCloseTo(4, 2);
    expect(radius(wanderer())).toBeCloseTo(7, 2);
    const nextLamp = bearing(lamp());
    const nextWanderer = bearing(wanderer());
    lampTurn += signed(lampBearing, nextLamp);
    wandererTurn += signed(wandererBearing, nextWanderer);
    lampBearing = nextLamp;
    wandererBearing = nextWanderer;
    if (gap(nextLamp, nextWanderer) < 0.5) meetings.push(state.ticksElapsed);
  }
  const seconds = 1200 * STEP;
  expect(lampTurn / seconds).toBeCloseTo(-12, 1); // counter-clockwise
  expect(wandererTurn / seconds).toBeCloseTo(24, 1); // clockwise
  expect(meetings.some((s) => Math.abs(s - 300) <= 1)).toBe(true);
  expect(meetings.some((s) => Math.abs(s - 900) <= 1)).toBe(true);
  expect(meetings.some((s) => s < 290 || (s > 310 && s < 890) || s > 910)).toBe(false);
});

describe("the cage", () => {
  const BEARINGS = { "orrery-cage-inner": [9.75, 0, 1], "orrery-cage-outer": [10.75, 30, -1] } as const;

  test.each(Object.entries(BEARINGS))("%s shots fire every 12 steps and stay on their ring until the next post", (id, [ring, first, way]) => {
    const state = start(SEED, true, onlyAttacking(id === "orrery-cage-inner" ? "orrery-cage-post-inner" : "orrery-cage-post-outer"));
    const postBearings = [0, 1, 2, 3, 4, 5].map((k) => norm(first + 60 * k));
    const postAt = (b: number) => ({ x: ring * Math.cos((b * Math.PI) / 180), y: ring * Math.sin((b * Math.PI) / 180) });
    const track = new Map<number, { shard: ShardState; born: number; last: Vec; maxOff: number; turned: number; lastBearing: number }>();
    const fires = new Map<string, number[]>();
    for (let i = 0; i < 400; i++) {
      tick(state);
      for (const shard of state.shards) {
        if (shard.projectileId !== id) continue;
        const known = track.get(shard.id);
        const b = bearing(shard.positionTiles);
        if (!known) {
          track.set(shard.id, { shard: structuredClone(shard), born: state.ticksElapsed, last: shard.positionTiles, maxOff: 0, turned: 0, lastBearing: b });
          const post = `${Math.round(shard.spawnPositionTiles.x * 10)},${Math.round(shard.spawnPositionTiles.y * 10)}`;
          fires.set(post, [...(fires.get(post) ?? []), state.ticksElapsed]);
        } else {
          known.turned += ((b - known.lastBearing + 540) % 360) - 180;
          known.lastBearing = b;
          known.last = { ...shard.positionTiles };
          known.maxOff = Math.max(known.maxOff, Math.abs(radius(shard.positionTiles) - ring));
        }
      }
    }
    expect(fires.size).toBe(6);
    for (const times of fires.values()) {
      expect(times.length).toBeGreaterThan(10);
      // A delay of 0 fires on step 1; the cooldown then runs from the clock the shot was due on, so step 12, 24, ...
      expect(times[0]).toBe(1);
      for (let k = 2; k < times.length; k++) expect(times[k] - times[k - 1]).toBe(12);
    }
    // A shot lives about 170 steps at most, so every shot born in the first 200 steps has expired by step 400.
    const finished = [...track.values()].filter((t) => t.born < 200);
    expect(finished.length).toBeGreaterThan(30);
    for (const t of finished) {
      expect(t.maxOff).toBeLessThan(0.02);
      expect(Math.sign(t.turned)).toBe(way); // inner clockwise, outer counter-clockwise
      const from = bearing(t.shard.spawnPositionTiles);
      const nextPost = postAt(norm(from + way * 60));
      // Where it expires (its own lifetime) is the next post, and the last position seen is within two steps of that.
      const motion = bulletOf(id).motion;
      if (motion.kind !== "turning") throw new Error("turning expected");
      const end = curvedShardPositionAtAge(motion, 4, t.shard.spawnPositionTiles, t.shard.spawnOrientationRadians, t.shard.lifetimeSeconds);
      expect(Math.hypot(end.x - nextPost.x, end.y - nextPost.y)).toBeLessThan(0.01);
      expect(Math.hypot(t.last.x - end.x, t.last.y - end.y)).toBeLessThan(2 * 4 * STEP);
    }
    expect(postBearings).toHaveLength(6);
  });
});

test("the pinwheel fires bursts of four at steps 90, 102, 114 and 126, then every 72 steps, three clockwise arms", () => {
  const state = start(SEED, true, onlyAttacking("orrery-core"));
  const fresh = newShards(state, 400, "orrery-spark");
  expect(steps(fresh).slice(0, 8)).toEqual([90, 102, 114, 126, 162, 174, 186, 198]);
  const at = (step: number) => fresh.filter((f) => f.step === step).map((f) => bearing(f.shard.velocityTilesPerSecond));
  expect(at(90)).toHaveLength(3);
  const sorted = at(90).sort((a, b) => a - b);
  expect(gap(sorted[1], sorted[0])).toBeCloseTo(120, 3);
  expect(gap(sorted[2], sorted[1])).toBeCloseTo(120, 3);
  // 40 deg/s over 12 steps is 8 degrees, clockwise (growing).
  const turn = norm(at(102)[0] - at(90)[0]);
  expect(turn).toBeCloseTo(8, 3);
});

test("comet volleys: 14 comets at step 150 and every 150, each rotated 9 degrees, on the accelerating formula", () => {
  const state = start(SEED, true, onlyAttacking("orrery-wanderer"));
  const fresh = newShards(state, 460, "orrery-comet");
  expect(steps(fresh)).toEqual([150, 300, 450]);
  for (const s of steps(fresh)) expect(fresh.filter((f) => f.step === s)).toHaveLength(14);
  const sector = 360 / 14;
  const arm0 = (step: number) => norm(Math.min(...fresh.filter((f) => f.step === step).map((f) => norm(bearing(f.shard.velocityTilesPerSecond)) % sector)));
  for (const [a, b] of [[150, 300], [300, 450]]) {
    const turned = (arm0(b) - arm0(a) + sector) % sector;
    expect(turned).toBeCloseTo(9, 2);
  }
  // Position at sampled ages against the closed form, from the first sighting's own position and age.
  const motion = bulletOf("orrery-comet").motion;
  if (motion.kind !== "accelerating") throw new Error("accelerating expected");
  const comet = fresh.find((f) => f.step === 150)!;
  const born = comet.shard;
  const probe = start(SEED, true, onlyAttacking("orrery-wanderer"));
  const samples = [0.5, 1, 2, 3].map((age) => Math.round(age / STEP));
  const found = new Map<number, ShardState>();
  for (let i = 0; i < 150 + samples[samples.length - 1] + 2; i++) {
    tick(probe);
    const shard = probe.shards.find((s) => s.id === born.id);
    if (shard) for (const n of samples) if (Math.abs(shard.ageSeconds - n * STEP) < STEP / 2) found.set(n, structuredClone(shard));
  }
  expect(found.size).toBe(samples.length);
  for (const [, shard] of found) {
    const travelled = Math.hypot(shard.positionTiles.x - born.spawnPositionTiles.x, shard.positionTiles.y - born.spawnPositionTiles.y);
    expect(travelled).toBeCloseTo(acceleratingDistanceAtAge(motion, 0.8, shard.ageSeconds), 6);
  }
});

describe("the rim posts", () => {
  test("a decision every 180 steps from step 360, a success fires five shots 30 steps later toward the centre, about one in ten", () => {
    // 18000 steps is 300 s: the goal (DC-V59-25) would end the run and the first phase's clock exit
    // (DC-V59-26) would remove the posts after 90 s, so both are removed here.
    const quiet = withoutSpawnWaves(onlyAttacking("orrery-rim-post"));
    const core = quiet.archetypes["orrery-core"];
    const state = start(SEED, true, {
      ...quiet,
      surviveSeconds: undefined,
      archetypes: { ...quiet.archetypes, "orrery-core": { ...core, phases: [{ ...core.phases[0], exitAfterClockSeconds: undefined }] } },
    });
    const total = 18000;
    const fresh = newShards(state, total, "orrery-meteor");
    expect(fresh.length % 5).toBe(0);
    for (const s of steps(fresh)) expect((s - 390) % 180).toBe(0);
    expect(Math.min(...steps(fresh))).toBeGreaterThanOrEqual(390);
    const byPost = new Map<string, Fresh[]>();
    for (const f of fresh) {
      const key = `${f.step}:${f.shard.positionTiles.x.toFixed(2)},${f.shard.positionTiles.y.toFixed(2)}`;
      byPost.set(key, [...(byPost.get(key) ?? []), f]);
    }
    for (const group of byPost.values()) {
      expect(group).toHaveLength(5);
      const origin = group[0].shard.positionTiles;
      const mean = group.reduce((a, f) => ({ x: a.x + f.shard.velocityTilesPerSecond.x, y: a.y + f.shard.velocityTilesPerSecond.y }), { x: 0, y: 0 });
      expect(mean.x * origin.x + mean.y * origin.y).toBeLessThan(0); // toward the centre
      expect(gap(bearing(mean), bearing({ x: -origin.x, y: -origin.y }))).toBeLessThan(1);
    }
    const rounds = Math.floor((total - 360) / 180) + 1;
    const rate = byPost.size / (rounds * 12);
    expect(rate).toBeGreaterThan(0.07);
    expect(rate).toBeLessThan(0.13);
  }, 60_000);
});

describe("the stars", () => {
  const PATTERNS = skyData.spawnWaves[0].patterns;
  const key = (p: Vec) => `${p.x.toFixed(4)},${p.y.toFixed(4)}`;

  test("a wave of sixteen from one pattern at step 240 and every 360, gone after 300 steps", () => {
    const state = start(SEED, true, STRIPPED);
    const waves: { step: number; positions: string[] }[] = [];
    let alive = 0;
    const seen = new Set<number>();
    for (let i = 0; i < 1100; i++) {
      tick(state);
      const fresh = of(state, "orrery-star").filter((s) => !seen.has(s.id));
      if (fresh.length) {
        fresh.forEach((s) => seen.add(s.id));
        waves.push({ step: state.ticksElapsed, positions: fresh.map((s) => key(s.positionTiles)).sort() });
      }
      alive = of(state, "orrery-star").length;
      if (state.ticksElapsed === 240 + 299) expect(alive).toBe(16);
      if (state.ticksElapsed === 240 + 300) expect(alive).toBe(0);
    }
    expect(waves.map((w) => w.step)).toEqual([240, 600, 960]);
    for (const wave of waves) {
      expect(wave.positions).toHaveLength(16);
      expect(PATTERNS.some((p) => JSON.stringify(p.map(key).sort()) === JSON.stringify(wave.positions))).toBe(true);
    }
  });

  test("a star is harmless for 90 steps, then hits for 40 armour-piercing damage at most once", () => {
    const state = start(SEED, false, STRIPPED);
    for (let i = 0; i < 240; i++) tick(state);
    const stars = of(state, "orrery-star");
    expect(stars).toHaveLength(16);
    // The star farthest from every other star, so the player touches only it.
    const lone = stars.reduce((best, s) => {
      const nearest = (e: typeof s) => Math.min(...stars.filter((o) => o !== e).map((o) => Math.hypot(o.positionTiles.x - e.positionTiles.x, o.positionTiles.y - e.positionTiles.y)));
      return nearest(s) > nearest(best) ? s : best;
    });
    const hits: number[] = [];
    const before = state.player.healthHp;
    for (let age = 1; age <= 300; age++) {
      state.player.positionTiles = { ...lone.positionTiles };
      const result = tick(state);
      hits.push(...result.acceptedHits.map(() => age));
      if (age < 90) expect(state.player.healthHp).toBe(before);
    }
    expect(hits).toHaveLength(1);
    expect(hits[0]).toBeGreaterThanOrEqual(90);
    expect(before - state.player.healthHp).toBe(40);
    expect(hasCondition(state.player, "sick")).toBe(true);
    expect(Object.entries(state.player.conditionSeconds).filter(([k, v]) => k !== "sick" && v > 0)).toEqual([]);
  });
});

test.each([
  ["orrery-cage-inner", 100, null],
  ["orrery-cage-outer", 100, null],
  ["orrery-spark", 60, null],
  ["orrery-comet", 60, "exposed"],
  ["orrery-meteor", 50, "cursed"],
] as const)("%s hits the player for %d armour-piercing damage and applies %s", (id, damage, condition) => {
  const state = start(SEED, false, STRIPPED);
  const before = state.player.healthHp;
  const shard = createShard(bulletOf(id), state.nextShardId++, state.player.positionTiles, 0);
  state.shards.push(shard);
  const hits: number[] = [];
  for (let i = 0; i < 40; i++) for (const h of tick(state).acceptedHits) if (h.shardId === shard.id) hits.push(h.damageHp);
  expect(hits).toEqual([damage]);
  expect(before - state.player.healthHp).toBe(damage);
  for (const key of ["exposed", "cursed"] as const) expect(hasCondition(state.player, key)).toBe(key === condition);
});

// Owner decision DC-V59-25: Orrery's own goal, carried by the baseline entry; no difficulty levels.
describe("survive clock in the normal fight", () => {
  const config = CONFIG;
  const goal = Math.round((config.surviveSeconds ?? 0) / STEP);

  test("the baseline entry carries a 210 s goal: 90 s of Clockwork, 60 s of Transit and 60 s of Eclipse", () => {
    expect(config.surviveSeconds).toBe(210);
    expect(goal).toBe(12600);
    expect(config.archetypes["orrery-core"].phases.map((phase) => phase.exitAfterClockSeconds)).toEqual([90, 60, 60]);
  });

  test("a player outside the zone clears on the step of the survive seconds", () => {
    const state = start(SEED, true, config);
    state.player.positionTiles = { x: 0, y: 0 };
    for (let i = 1; i < goal; i++) {
      state.player.positionTiles = { x: 0, y: 0 };
      tick(state);
    }
    expect(state.phase).toBe("playing");
    state.player.positionTiles = { x: 0, y: 0 };
    tick(state);
    expect(state.phase).toBe("cleared");
    expect(state.ticksElapsed).toBe(goal);
  }, 120_000);

  test("a player who follows the Lamp clears earlier by the steps the lit zone added", () => {
    const state = start(SEED, true, config);
    // Charge reaches 120 steps (2 s) on step 120, so that step and each later one counts double.
    const expected = 119 + Math.ceil((goal - 119) / 2);
    let guard = 0;
    while (state.phase === "playing" && guard++ < goal + 5) {
      state.player.positionTiles = { ...of(state, "orrery-lamp")[0].positionTiles };
      tick(state);
    }
    expect(state.phase).toBe("cleared");
    expect(state.ticksElapsed).toBe(expected);
    expect(goal - state.ticksElapsed).toBeGreaterThan(0);
  }, 120_000);
});

test("the same seed and inputs reproduce the run", () => {
  const run = () => {
    const state = start(SEED);
    for (let i = 0; i < 900; i++) tick(state, { ...idle, east: i % 90 < 40 });
    return state;
  };
  const a = run();
  const b = run();
  expect(a.randomSeed).toBe(b.randomSeed);
  expect(a.shards).toEqual(b.shards);
  expect(a.enemies).toEqual(b.enemies);
});

test("the two cage attacks carry the Value Sheet's names", () => {
  const attackIds = (post: string) => CONFIG.archetypes[post].phases.flatMap((p) => p.attacks.map((a) => a.id));
  expect(attackIds("orrery-cage-post-inner")).toEqual(["cage-inner"]);
  expect(attackIds("orrery-cage-post-outer")).toEqual(["cage-outer"]);
});

test("no existing encounter's rules version changed", () => {
  expect(Object.fromEntries(["crystal-worm", "loom", "miasma", "patience", "celestial", "killer-bee-queen"].map((id) => [id, encounterConfigOf(id).surviveZone]))).toEqual({
    "crystal-worm": undefined,
    loom: undefined,
    miasma: undefined,
    patience: undefined,
    celestial: undefined,
    "killer-bee-queen": undefined,
  });
  expect(encounterConfigOf("loom").rulesVersion).toBe("loom-paladin-v3");
  expect(encounterConfigOf("celestial").rulesVersion).toBe("celestial-paladin-v5");
});
