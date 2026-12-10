import { expect, test } from "vitest";
import {
  archetypeOf,
  attackShardBound,
  encounterConfigOf,
  liveShardBoundPerEnemy,
  projectileOf,
  type BulletSpec,
  type EncounterConfig,
} from "../config/encounter";
import { calculateDamageHp, PALADIN_STATS } from "../config/stats";
import { SessionController } from "../session/session";
import type { ShardState } from "../models";
import { conditionChipLabel, hasCondition, visibleConditions } from "./conditions";
import { nextSeed, unitFromSeed } from "./random";
import { transformBodyVertices } from "./geometry";
import { createShard } from "./projectiles";
import { advanceSimulation, createSimulation } from "./simulation";

// The real shipped Patience data through the fixed-step simulation. Expected values are written from
// the owned sheet (docs/patience-encounter.md v1), section by section; "step n" is the n-th fixed
// update, at elapsed n/60 s. Headings: 0 east, 90 south, y points south.

const idle = { north: false, south: false, east: false, west: false };
const CONFIG = encounterConfigOf("patience");
const STEP = CONFIG.simulation.fixedStepSeconds;
const DEFENSE = PALADIN_STATS.defense;
const PLAYER = { x: 0.5, y: 8.25 };
const SHADE_HOMES = [
  { x: -8.5, y: 8 },
  { x: 8.5, y: 8 },
  { x: -8.5, y: -8 },
  { x: 8.5, y: -8 },
];
const TURRET_HEADINGS = [
  ...Array.from({ length: 29 }, () => 270),
  ...Array.from({ length: 29 }, () => 0),
  ...Array.from({ length: 29 }, () => 180),
  ...Array.from({ length: 29 }, () => 90),
];

type Sim = ReturnType<typeof createSimulation>;

/** A run whose player cannot be hurt, so it measures the emitters and not the death. */
function start(seed = 1, godMode = true, config: EncounterConfig = CONFIG): Sim {
  const state = createSimulation(config, seed);
  state.debugSettings = { ...state.debugSettings, godMode };
  return state;
}
const tick = (state: Sim, count = 1) => {
  for (let i = 0; i < count; i++) advanceSimulation(state, STEP, idle);
};
const of = (state: Sim, archetypeId: string) => state.enemies.filter((e) => e.archetypeId === archetypeId);
const bearing = (v: { x: number; y: number }) => (((Math.atan2(v.y, v.x) * 180) / Math.PI) % 360 + 360) % 360;
const sameBearing = (actual: number, expected: number) => {
  const delta = Math.abs((((actual - expected) % 360) + 360) % 360);
  expect(Math.min(delta, 360 - delta)).toBeCloseTo(0, 6);
};
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const bulletOf = (id: string): BulletSpec => {
  const projectile = projectileOf(CONFIG, id);
  if (projectile.type === "bomb") throw new Error("bullet expected");
  return projectile;
};
/** The shipped projectiles, conditions and permanent conditions with every emitter switched off, so only a shard the test places can hit. */
const SILENT: EncounterConfig = {
  ...CONFIG,
  archetypes: Object.fromEntries(
    Object.entries(CONFIG.archetypes).map(([id, archetype]) => [
      id,
      { ...archetype, phases: archetype.phases.map((phase) => ({ ...phase, attacks: [] })) },
    ]),
  ),
};
const speedOf = (s: ShardState) => Math.hypot(s.velocityTilesPerSecond.x, s.velocityTilesPerSecond.y);

/** Runs `count` steps and returns the shards that first appeared in each, with the step that made them. */
function newShards(state: Sim, count: number) {
  const seen = new Set(state.shards.map((s) => s.id));
  const found: { step: number; shard: ShardState }[] = [];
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

test("the opening is one King, 116 turrets, four Shades and 120 minions in the 30 x 30 arena", () => {
  const state = start();
  // Counted at time zero, before the first step: every opening entity exists at its authored offset.
  expect(CONFIG.arena.shape).toMatchObject({ kind: "square", halfWidthTiles: 15 });
  expect(state.player.positionTiles).toEqual(PLAYER);
  expect(of(state, "patience-king")).toHaveLength(1);
  expect(of(state, "patience-turret")).toHaveLength(116);
  expect(of(state, "patience-shade")).toHaveLength(4);
  expect(state.enemies).toHaveLength(121);
  expect(state.enemies.filter((e) => e.spawnedByEnemyId !== null)).toHaveLength(120);
  expect(state.enemies.filter((e) => e.spawnedByEnemyId !== null)).toHaveLength(CONFIG.maxConcurrentMinions);
  const [king] = of(state, "patience-king");
  expect(king.positionTiles).toEqual({ x: 0, y: 0 });
  for (const enemy of state.enemies) {
    expect(enemy.healthHp).toBeNull();
    expect(Math.abs(enemy.positionTiles.x)).toBeLessThanOrEqual(15);
    expect(Math.abs(enemy.positionTiles.y)).toBeLessThanOrEqual(15);
  }
  // Spawn order: King, 29 bottom, 29 left, 29 right, 29 top, then the four Shades.
  expect(state.enemies.map((e) => e.archetypeId)).toEqual([
    "patience-king",
    ...Array.from({ length: 116 }, () => "patience-turret"),
    ...Array.from({ length: 4 }, () => "patience-shade"),
  ]);
  of(state, "patience-turret").forEach((turret, index) => {
    sameBearing((turret.headingRadians * 180) / Math.PI, TURRET_HEADINGS[index]);
    expect(turret.spawnHomeTiles).toEqual(turret.positionTiles);
  });
  expect(of(state, "patience-turret")[0].positionTiles).toEqual({ x: -13.5, y: 14.5 });
  expect(of(state, "patience-turret")[115].positionTiles).toEqual({ x: 13.5, y: -15 });
  expect(of(state, "patience-shade").map((e) => e.positionTiles)).toEqual(SHADE_HOMES);
  expect(of(state, "patience-shade")).toHaveLength(4);
  tick(state);
  expect(state.enemies).toHaveLength(121);
});

// Resolved (owner decision 2026-12-10): arena containment clamps a body by its half-size, so the perimeter turrets
// use a tiny (3e-13 rectangle) body and keep the sheet's exact offsets; only the shot position matters.
test("every one of the 116 turrets keeps its exact sheet offset after stepping", () => {
  const state = start();
  const authored = of(state, "patience-turret").map((t) => ({ ...t.positionTiles }));
  expect(authored).toHaveLength(116);
  tick(state);
  expect(of(state, "patience-turret").map((t) => t.positionTiles)).toEqual(authored);
});

test("the renderer can still transform every turret body at its exact offset and any heading (edges stay above the geometry tolerance)", () => {
  const state = start();
  tick(state);
  const { verticesTiles } = archetypeOf(state.config, "patience-turret");
  for (const turret of of(state, "patience-turret"))
    for (const heading of [0, turret.headingRadians, Math.PI / 2])
      expect(() => transformBodyVertices(verticesTiles, turret.positionTiles, heading)).not.toThrow();
});

/**
 * The sheet's draw order, replayed from the seed alone: at every step 26k each turret in spawn order
 * draws once to decide; at step 26k + 12 each turret that succeeded draws colour, then speed.
 */
function modelledEmissions(seed: number, rounds: number) {
  let value = seed;
  const draw = () => unitFromSeed((value = nextSeed(value)));
  const found: { step: number; turret: number; projectileId: string; speed: number }[] = [];
  for (let round = 1; round <= rounds; round++) {
    const pending: number[] = [];
    for (let turret = 0; turret < 116; turret++) if (draw() < 1 / 12) pending.push(turret);
    for (const turret of pending) {
      const projectileId = ["patience-turret-red", "patience-turret-blue"][Math.floor(draw() * 2)];
      found.push({ step: 26 * round + 12, turret, projectileId, speed: [2, 3, 5][Math.floor(draw() * 3)] });
    }
  }
  return { found, seed: value };
}

test("turret decisions at step 26 every 26 draw once each; emission 12 steps later draws colour then speed", () => {
  const state = start(11);
  const initial = state.randomSeed;
  tick(state, 25);
  expect(state.randomSeed).toBe(initial);
  expect(state.shards).toHaveLength(0);
  tick(state);
  // The first decision round: 116 turrets, one draw each and nothing else.
  expect(state.ticksElapsed).toBe(26);
  let seed = initial;
  for (let i = 0; i < 116; i++) seed = nextSeed(seed);
  expect(state.randomSeed).toBe(seed);
  const pendingAt = of(state, "patience-turret").filter((e) => e.attackClocks[0].pendingEmissionSeconds !== undefined);
  expect(pendingAt.length).toBeGreaterThan(0);
  for (const turret of pendingAt) expect(turret.attackClocks[0].pendingEmissionSeconds).toBeCloseTo(38 / 60, 12);
});

test("the shipped fire matches the replayed draw sequence exactly, with inward headings and range 36", () => {
  const rounds = 40;
  const state = start(11);
  const initial = state.randomSeed;
  // Containment settles the perimeter turrets on the first step; shots start at the exact sheet offsets.
  tick(state);
  const turrets = of(state, "patience-turret");
  const indexAt = new Map(turrets.map((t, index) => [`${t.positionTiles.x},${t.positionTiles.y}`, index]));
  expect(indexAt.size).toBe(116);
  const emissions = newShards(state, 26 * rounds + 12 - 1)
    .filter(({ shard }) => shard.projectileId.startsWith("patience-turret-"))
    .map(({ step, shard }) => ({
    step,
    shard,
    turret: indexAt.get(`${shard.positionTiles.x},${shard.positionTiles.y}`),
  }));
  const model = modelledEmissions(initial, rounds);
  expect(model.found.length).toBeGreaterThan(300);
  expect(emissions.map(({ step, turret, shard }) => ({
    step,
    turret,
    projectileId: shard.projectileId,
    speed: Math.round(speedOf(shard) * 1e6) / 1e6,
  }))).toEqual(model.found);
  expect(state.randomSeed).toBe(model.seed);
  // Decisions and emissions only: the earliest shot is step 38, then 64, 90, ... (26k + 12).
  expect(Math.min(...emissions.map((e) => e.step))).toBe(38);
  for (const { step } of emissions) expect((step - 12) % 26).toBe(0);
  expect(new Set(emissions.map((e) => e.shard.projectileId))).toEqual(
    new Set(["patience-turret-red", "patience-turret-blue"]),
  );
  expect(new Set(model.found.map((e) => e.speed))).toEqual(new Set([2, 3, 5]));
  for (const { shard, turret } of emissions) {
    if (turret === undefined) throw new Error("a turret shot did not start at a turret");
    // Fixed heading, never aimed at the player, and inward: it closes on the arena centre.
    sameBearing(bearing(shard.velocityTilesPerSecond), TURRET_HEADINGS[turret]);
    const pos = shard.positionTiles;
    expect(pos.x * shard.velocityTilesPerSecond.x + pos.y * shard.velocityTilesPerSecond.y).toBeLessThan(0);
    // The selected speed sets the range-derived lifetime: 36 tiles / speed, never the catalog speed 2.
    expect(shard.lifetimeSeconds).toBeCloseTo(36 / speedOf(shard), 9);
    expect(shard.damageHp).toBe(projectileOf(CONFIG, shard.projectileId).damageHp);
  }
});

test("a turret holds at most one pending emission and makes one decision per 26 steps without drift", () => {
  const state = start(3);
  const bound = Math.ceil(12 / 26);
  for (let step = 1; step <= 26 * 12; step++) {
    tick(state);
    for (const turret of of(state, "patience-turret")) {
      const clock = turret.attackClocks[0];
      const pending = clock.pendingEmissionSeconds === undefined ? 0 : 1;
      expect(pending).toBeLessThanOrEqual(bound);
      expect(clock.decisionsMade ?? 0).toBe(Math.floor(step / 26));
    }
  }
});

test("Shade rings: 16-arm blue at 110 and red at 290, each every 360, alternating every 180", () => {
  const state = start(5);
  state.player.positionTiles = { x: -2, y: 8 };
  const rings = newShards(state, 1020).filter(({ shard }) => shard.projectileId.startsWith("patience-shade-"));
  const stepsOf = (id: string) => [...new Set(rings.filter((r) => r.shard.projectileId === id).map((r) => r.step))];
  expect(stepsOf("patience-shade-blue")).toEqual([110, 470, 830]);
  expect(stepsOf("patience-shade-red")).toEqual([290, 650, 1010]);
  const all = [...new Set(rings.map((r) => r.step))].sort((a, b) => a - b);
  expect(all).toEqual([110, 290, 470, 650, 830, 1010]);
  for (let i = 1; i < all.length; i++) expect(all[i] - all[i - 1]).toBe(180);
  // Four Shades, 16 arms each, every volley.
  for (const step of all) expect(rings.filter((r) => r.step === step)).toHaveLength(64);
  for (const { step, shard } of rings.filter((r) => r.step === 110 || r.step === 290)) {
    const blue = shard.projectileId === "patience-shade-blue";
    expect(speedOf(shard)).toBeCloseTo(4, 9);
    expect(shard.lifetimeSeconds).toBeCloseTo(9, 9);
    expect(shard.damageHp).toBe(projectileOf(CONFIG, shard.projectileId).damageHp);
    expect(step).toBe(blue ? 110 : 290);
  }
  // Each Shade's volley is 16 arms 22.5 degrees apart, starting east.
  const first = rings.filter((r) => r.step === 110);
  for (const home of SHADE_HOMES) {
    const arms = first
      .filter((r) => dist(r.shard.positionTiles, home) < 1e-9)
      .map((r) => bearing(r.shard.velocityTilesPerSecond))
      .sort((a, b) => a - b);
    expect(arms).toHaveLength(16);
    arms.forEach((arm, index) => expect(arm).toBeCloseTo(22.5 * index, 6));
  }
  // Both rings pierce armour and the red one Bleeds like the red turret shot (owner decisions 2026-12-10).
  expect(projectileOf(CONFIG, "patience-shade-blue").armorPiercing).toBe(true);
  expect(projectileOf(CONFIG, "patience-shade-red").armorPiercing).toBe(true);
  expect(projectileOf(CONFIG, "patience-shade-red").conditions).toEqual([{ key: "bleeding", seconds: 3, tickDamageHp: 20 }]);
});

// 11.18 tiles from the lower-right Shade: inside the 11.375 threshold and far enough that its 10-tile chase never touches the player.
const CHASED_PLAYER = { x: -1.5, y: 3 };

test("Shades hold to step 360, chase the player only at 2 tiles/s, return from 660, snap home at 854, chase again at 964", () => {
  const state = start(5);
  state.player.positionTiles = { ...CHASED_PLAYER };
  const home = SHADE_HOMES[1];
  const lowerRight = () => of(state, "patience-shade")[1].positionTiles;
  tick(state, 360);
  for (const shade of of(state, "patience-shade")) expect(shade.positionTiles).toEqual(shade.spawnHomeTiles);
  tick(state);
  // Chase begins at step 361 toward the player itself: along home -> player, not toward any other entity.
  const toward = { x: CHASED_PLAYER.x - home.x, y: CHASED_PLAYER.y - home.y };
  const length = Math.hypot(toward.x, toward.y);
  expect(lowerRight().x).toBeCloseTo(home.x + (toward.x / length) * 2 * STEP, 12);
  expect(lowerRight().y).toBeCloseTo(home.y + (toward.y / length) * 2 * STEP, 12);
  tick(state, 299);
  expect(state.ticksElapsed).toBe(660);
  // 300 chase steps at 2 tiles/s are exactly 10 tiles along the same line.
  expect(dist(lowerRight(), home)).toBeCloseTo(10, 9);
  expect(lowerRight().x).toBeCloseTo(home.x + (toward.x / length) * 10, 9);
  const entry = { ...lowerRight() };
  const perStep = dist(entry, home) / 194;
  tick(state);
  expect(dist(lowerRight(), entry)).toBeCloseTo(perStep, 9);
  tick(state, 192);
  expect(state.ticksElapsed).toBe(853);
  expect(dist(lowerRight(), home)).toBeGreaterThan(0);
  tick(state);
  expect(lowerRight()).toEqual(home);
  tick(state, 109);
  expect(state.ticksElapsed).toBe(963);
  expect(lowerRight()).toEqual(home);
  tick(state);
  expect(state.ticksElapsed).toBe(964);
  expect(lowerRight()).toEqual(home);
  tick(state);
  expect(dist(lowerRight(), home)).toBeCloseTo(2 * STEP, 9);
  // The Shades out of range (upper pair, 13.2+ tiles away) never moved at all.
  for (const shade of of(state, "patience-shade").slice(2)) expect(shade.positionTiles).toEqual(shade.spawnHomeTiles);
});

test.each([
  ["exactly 11.375 tiles holds", { x: -2.875, y: 8 }, false],
  ["11.376 tiles holds", { x: -2.876, y: 8 }, false],
  ["11.374 tiles chases", { x: -2.874, y: 8 }, true],
] as const)("the chase threshold is strict: lower-right Shade, player at %s", (_name, player, chases) => {
  const state = start(5);
  state.player.positionTiles = { ...player };
  tick(state, 361);
  const shade = of(state, "patience-shade")[1];
  if (chases) expect(dist(shade.positionTiles, SHADE_HOMES[1])).toBeCloseTo(2 * STEP, 9);
  else expect(shade.positionTiles).toEqual(SHADE_HOMES[1]);
  // The other lower Shade is 5.6 tiles away and chases either way.
  expect(of(state, "patience-shade")[0].positionTiles.x).toBeCloseTo(-8.5 + 2 * STEP, 9);
});

test("the Shade rings keep their schedule and fire from wherever the Shade is, chasing or returning", () => {
  const state = start(5);
  state.player.positionTiles = { ...CHASED_PLAYER };
  const home = SHADE_HOMES[1];
  const volleys: { step: number; origin: { x: number; y: number }; count: number }[] = [];
  const seen = new Set<number>();
  for (let i = 1; i <= 840; i++) {
    tick(state);
    const origin = { ...of(state, "patience-shade")[1].positionTiles };
    const fresh = state.shards.filter(
      (s) => !seen.has(s.id) && s.projectileId.startsWith("patience-shade-") && dist(s.positionTiles, origin) < 1e-9,
    );
    for (const shard of state.shards) seen.add(shard.id);
    if (fresh.length > 0) volleys.push({ step: state.ticksElapsed, origin, count: fresh.length });
  }
  // Every ring fired on schedule, 16 arms from the lower-right Shade, whatever segment it was in.
  expect(volleys.map((v) => [v.step, v.count])).toEqual([[110, 16], [290, 16], [470, 16], [650, 16], [830, 16]]);
  const unit = { x: (CHASED_PLAYER.x - home.x) / Math.hypot(CHASED_PLAYER.x - home.x, CHASED_PLAYER.y - home.y), y: (CHASED_PLAYER.y - home.y) / Math.hypot(CHASED_PLAYER.x - home.x, CHASED_PLAYER.y - home.y) };
  const at = (step: number) => volleys.find((v) => v.step === step)?.origin;
  expect(at(110)).toEqual(home);
  // 290: the 70th step of the chase; 470: the 110th; 650: the 290th.
  for (const [step, chaseSteps] of [[290, 0], [470, 110], [650, 290]] as const) {
    const travelled = (step === 290 ? 0 : 2 * chaseSteps) / 60;
    expect(at(step)?.x).toBeCloseTo(home.x + unit.x * travelled, 9);
    expect(at(step)?.y).toBeCloseTo(home.y + unit.y * travelled, 9);
  }
  // 830 is the 170th step of the return: 24 of 194 steps from home along the same line.
  const entry = { x: home.x + unit.x * 10, y: home.y + unit.y * 10 };
  expect(at(830)?.x).toBeCloseTo(entry.x + (home.x - entry.x) * (170 / 194), 9);
  expect(at(830)?.y).toBeCloseTo(entry.y + (home.y - entry.y) * (170 / 194), 9);
});

test("uneven frame times reproduce the whole-step run through every Shade and ring boundary", () => {
  const whole = start(21);
  whole.player.positionTiles = { ...CHASED_PLAYER };
  const key = (s: Sim) =>
    JSON.stringify([
      s.randomSeed,
      s.nextShardId,
      s.shards.map((sh) => [sh.id, sh.projectileId, sh.positionTiles.x, sh.positionTiles.y]),
      of(s, "patience-shade").map((e) => [e.positionTiles.x, e.positionTiles.y]),
    ]);
  const history: string[] = [key(whole)];
  for (let i = 0; i < 1100; i++) {
    tick(whole);
    history.push(key(whole));
  }
  const uneven = start(21);
  uneven.player.positionTiles = { ...CHASED_PLAYER };
  const frames = [0.7, 2.6, 0.5, 1.3, 3.1, 0.9];
  let frame = 0;
  while (uneven.ticksElapsed < 1090) {
    advanceSimulation(uneven, frames[frame++ % frames.length] * STEP, idle);
    expect(key(uneven)).toBe(history[uneven.ticksElapsed]);
  }
  // The walk crossed the turret decision/emission steps and the 110/290/360/660/854/964 boundaries.
  expect(uneven.ticksElapsed).toBeGreaterThanOrEqual(1090);
});

test("Sick, Silenced and Drought stay until death with no regeneration and no initial Exposed", () => {
  const state = start(1);
  const permanent = ["sick", "silenced", "drought"] as const;
  expect(state.player.permanentConditions).toEqual(permanent);
  for (const key of permanent) expect(hasCondition(state.player, key)).toBe(true);
  expect(hasCondition(state.player, "exposed")).toBe(false);
  expect(visibleConditions(state.player).map((c) => c.key)).toEqual(["sick", "silenced", "drought"]);
  expect(visibleConditions(state.player).map(conditionChipLabel)).toEqual([
    "Sick Until death",
    "Silenced Until death (inert)",
    "Drought Until death (inert)",
  ]);
  state.player.healthHp = 100;
  state.player.positionTiles = { x: 0, y: 0 };
  tick(state, 1200);
  expect(state.player.healthHp).toBe(100);
  for (const key of permanent) expect(hasCondition(state.player, key)).toBe(true);
  // The same run without permanent Sick regenerates, so the Sick above is what held the HP down.
  const healthy = start(1, true, { ...CONFIG, permanentConditions: [] });
  healthy.player.healthHp = 100;
  healthy.player.positionTiles = { x: 0, y: 0 };
  tick(healthy, 1200);
  expect(healthy.player.healthHp).toBeGreaterThan(100);
});

/** A real shipped shard placed on the player, so the simulation's own hit path resolves it. */
function shootPlayer(state: Sim, id: string, speed?: number) {
  const shard = createShard(bulletOf(id), state.nextShardId++, state.player.positionTiles, 0, speed);
  state.shards.push(shard);
  return shard;
}
/** Steps until a hit lands; returns the step and the accepted hits of that step. */
function untilHit(state: Sim, limit = 5) {
  for (let i = 0; i < limit; i++) {
    const { acceptedHits } = advanceSimulation(state, STEP, idle);
    if (acceptedHits.length > 0) return { step: state.ticksElapsed, hits: acceptedHits };
  }
  throw new Error("no hit");
}

test.each([
  ["patience-turret-red", 20, 20],
  ["patience-turret-blue", 45, 45],
  ["patience-shade-red", 20, 20],
  ["patience-shade-blue", 45, 45],
] as const)("%s deals its normalized damage through the existing defence formula", (id, damage, loss) => {
  const state = start(1, false, SILENT);
  const spec = projectileOf(CONFIG, id);
  expect(spec.damageHp).toBeCloseTo(damage, 12);
  shootPlayer(state, id);
  const { hits } = untilHit(state);
  expect(hits).toHaveLength(1);
  expect(hits[0].damageHp).toBe(loss);
  expect(hits[0].damageHp).toBe(calculateDamageHp(damage, 0));
  expect(state.player.healthHp).toBe(PALADIN_STATS.healthHp - loss);
  expect(state.hitsTaken).toBe(1);
});

test("a red Shade hit applies Bleeding for 3 s and never Cursed", () => {
  const state = start(1, false, SILENT);
  shootPlayer(state, "patience-shade-red");
  untilHit(state);
  expect(hasCondition(state.player, "bleeding")).toBe(true);
  expect(state.player.conditionSeconds.bleeding).toBe(3);
  expect(state.player.bleeding).toEqual({ updatesProcessed: 0, tickDamageHp: 20 });
  expect(hasCondition(state.player, "cursed")).toBe(false);
  shootPlayer(state, "patience-turret-blue");
  const { hits } = untilHit(state);
  expect(hits[0].damageHp).toBe(45);
});

test("every Patience shot ignores defence: the same 45 would lose 14 HP through the defence formula", () => {
  const pierce = start(1, false);
  shootPlayer(pierce, "patience-shade-blue");
  expect(untilHit(pierce).hits[0].damageHp).toBe(45);
  expect(calculateDamageHp(45, DEFENSE)).toBe(13);
});

test("a shard stays alive after its hit and cannot damage the player again", () => {
  const state = start(1, false, SILENT);
  const shard = shootPlayer(state, "patience-turret-blue");
  const { step } = untilHit(state);
  const healthAfterHit = state.player.healthHp;
  let hitRecords = 0;
  for (let i = 0; i < 80; i++) hitRecords += advanceSimulation(state, STEP, idle).acceptedHits.filter((h) => h.shardId === shard.id).length;
  expect(step).toBeGreaterThan(0);
  expect(hitRecords).toBe(0);
  expect(state.player.healthHp).toBe(healthAfterHit);
  expect(state.hitsTaken).toBe(1);
  const live = state.shards.find((s) => s.id === shard.id);
  expect(live).toBeDefined();
  expect(live?.hasHitPlayer).toBe(true);
});

test("a red turret hit applies Bleeding: ticks at +59, +119, +179 for 2 HP, no stacking, expiry at +180", () => {
  const state = start(1, false, SILENT);
  shootPlayer(state, "patience-turret-red");
  const { step: hitStep } = untilHit(state);
  expect(hasCondition(state.player, "bleeding")).toBe(true);
  expect(state.player.conditionSeconds.bleeding).toBe(3);
  expect(state.player.bleeding).toEqual({ updatesProcessed: 0, tickDamageHp: 20 });
  const direct = PALADIN_STATS.healthHp - state.player.healthHp;
  expect(direct).toBe(20);
  const losses: number[] = [];
  const hitsBefore = state.hitsTaken;
  for (let i = 1; i <= 200; i++) {
    const before = state.player.healthHp;
    advanceSimulation(state, STEP, idle);
    losses.push(before - state.player.healthHp);
  }
  const ticks = losses.flatMap((loss, index) => (loss > 0 ? [index + 1] : []));
  expect(ticks).toEqual([59, 119, 179]);
  for (const index of ticks) expect(losses[index - 1]).toBe(2);
  expect(hasCondition(state.player, "bleeding")).toBe(false);
  expect(state.hitsTaken).toBe(hitsBefore);
  expect(hitStep).toBeGreaterThan(0);
});

test("a second red hit refreshes only the duration: the tick phase continues to 239 and nothing stacks", () => {
  const state = start(1, false, SILENT);
  shootPlayer(state, "patience-turret-red");
  untilHit(state);
  const ticks: number[] = [];
  let step = 0;
  const run = (count: number) => {
    for (let i = 0; i < count; i++) {
      const before = state.player.healthHp;
      const { acceptedHits } = advanceSimulation(state, STEP, idle);
      step++;
      // A bleed tick is a loss with no accepted hit.
      if (before > state.player.healthHp && acceptedHits.length === 0) ticks.push(step);
    }
  };
  run(99);
  shootPlayer(state, "patience-turret-red");
  run(1);
  expect(state.hitsTaken).toBe(2);
  expect(state.player.conditionSeconds.bleeding).toBe(3);
  expect(state.player.bleeding?.tickDamageHp).toBe(20);
  run(300);
  // Hit at update 0, refreshed at update 100: ticks 59, 119, 179, 239; expiry 180 updates after the refresh.
  expect(ticks).toEqual([59, 119, 179, 239]);
  expect(hasCondition(state.player, "bleeding")).toBe(false);
});

test("a Bleeding tick can kill: the attempt ends with one hit counted, not two", () => {
  const state = start(1, false, SILENT);
  shootPlayer(state, "patience-turret-red");
  untilHit(state);
  state.player.healthHp = 1;
  for (let i = 0; i < 59 && state.phase !== "ended"; i++) advanceSimulation(state, STEP, idle);
  expect(state.player.healthHp).toBe(0);
  expect(state.phase).toBe("ended");
  expect(state.hitsTaken).toBe(1);
});

test("the attempt is endless: it runs past 30 s with no clear, and a death reports only elapsed seconds", () => {
  const session = new SessionController(() => 9, {}, CONFIG);
  session.start();
  let result = session.advance(3, idle);
  expect(result).toBeNull();
  expect(session.phase).toBe("playing");
  for (let step = 0; step < 40 * 60; step++) {
    session.simulation.player.healthHp = PALADIN_STATS.healthHp;
    result = session.advance(STEP, idle);
    expect(result).toBeNull();
  }
  expect(session.simulation.elapsedSeconds).toBeGreaterThan(39.9);
  expect(session.simulation.phase).toBe("playing");
  expect(of(session.simulation, "patience-king")).toHaveLength(1);
  expect(session.simulation.player.permanentConditions).toEqual(["sick", "silenced", "drought"]);
  session.simulation.player.healthHp = 1;
  shootPlayer(session.simulation, "patience-shade-blue");
  const ended = session.advance(STEP, idle);
  expect(ended).not.toBeNull();
  expect(ended?.outcome).toBe("death");
  expect(ended?.elapsedSeconds).toBe(session.simulation.ticksElapsed * STEP);
  expect(ended?.rulesVersion).toBe("patience-paladin-v3");
  expect(Object.keys(ended ?? {}).sort()).toEqual(["attemptId", "elapsedSeconds", "hitsTaken", "outcome", "rulesVersion"]);
});

test("the derived bounds hold the worst case: every attempt succeeding and the longest lifetime", () => {
  const turret = CONFIG.archetypes["patience-turret"];
  const shade = CONFIG.archetypes["patience-shade"];
  // 36 / 2 = 18 s at the slowest selected speed, one emission per 26 steps, plus the pending one.
  expect(attackShardBound(CONFIG, turret.phases[0].attacks[0])).toBe(Math.ceil(18 / (26 / 60)) + 1);
  expect(liveShardBoundPerEnemy(CONFIG, turret)).toBe(43);
  // 16 arms per ring; the 9 s lifetime outlives the 6 s cooldown, so two volleys of each ring can overlap.
  expect(attackShardBound(CONFIG, shade.phases[0].attacks[0])).toBe(32);
  expect(attackShardBound(CONFIG, shade.phases[0].attacks[1])).toBe(32);
  expect(liveShardBoundPerEnemy(CONFIG, shade)).toBe(64);
  expect(liveShardBoundPerEnemy(CONFIG, CONFIG.archetypes["patience-king"])).toBe(0);
  // Range 36 for the turret and Shade projectiles (owner decision 2026-12-10).
  expect(bulletOf("patience-turret-red").motion).toEqual({ kind: "linear", rangeTiles: 36 });
  expect(bulletOf("patience-shade-red").motion).toEqual({ kind: "linear", rangeTiles: 36 });
  expect(bulletOf("patience-shade-blue").motion).toEqual({ kind: "linear", rangeTiles: 36 });
});

test("a Shade ring shard expires exactly at its lifetime: 540 steps (9 s) after its ring, so rings overlap", () => {
  const state = start(8);
  state.player.positionTiles = { x: 0, y: 0 };
  const alive: Record<number, [number, number]> = {};
  for (let i = 1; i <= 830; i++) {
    tick(state);
    alive[i] = [
      state.shards.filter((s) => s.projectileId === "patience-shade-blue").length,
      state.shards.filter((s) => s.projectileId === "patience-shade-red").length,
    ];
  }
  expect(alive[109]).toEqual([0, 0]);
  expect(alive[110]).toEqual([64, 0]);
  expect(alive[289]).toEqual([64, 0]);
  expect(alive[290]).toEqual([64, 64]);
  // The second blue ring (470) is up while the first (110 + 540 = 650) is still alive.
  expect(alive[469]).toEqual([64, 64]);
  expect(alive[470]).toEqual([128, 64]);
  expect(alive[649]).toEqual([128, 64]);
  expect(alive[650]).toEqual([64, 128]);
  expect(alive[829]).toEqual([64, 128]);
  // Red ring 290 expires at 830; the third blue ring (830) arrives the same step.
  expect(alive[830]).toEqual([128, 64]);
});

test("the same seed and inputs reproduce the run, and another seed does not", () => {
  const run = (seed: number) => {
    const state = start(seed);
    state.player.positionTiles = { ...CHASED_PLAYER };
    tick(state, 400);
    return structuredClone({ ...state, config: undefined });
  };
  expect(run(4)).toEqual(run(4));
  expect(run(4)).not.toEqual(run(5));
});

test("existing encounters keep their seeded streams: seed and shard counts after 600 steps are recorded values", () => {
  // Recorded on the commit before Patience data was added; Patience's catalog entries change none of them.
  const recorded: Record<string, readonly [number, number]> = {
    "crystal-worm": [2654435768, 133],
    "killer-bee-queen": [7, 151],
    loom: [3746424101, 167],
    miasma: [3580059745, 909],
  };
  for (const [id, [seed, shards]] of Object.entries(recorded)) {
    const config = encounterConfigOf(id as never);
    const state = start(7, true, config);
    tick(state, 600);
    expect([id, state.randomSeed, state.nextShardId]).toEqual([id, seed, shards]);
  }
});
