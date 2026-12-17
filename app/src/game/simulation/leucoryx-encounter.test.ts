import { expect, test } from "vitest";
import {
  encounterConfigOf,
  projectileOf,
  type BulletSpec,
  type EncounterConfig,
} from "../config/encounter";
import { cloneSimulation } from "../bot/bot";
import { calculateDamageHp, PALADIN_STATS } from "../config/stats";
import type { EnemyState, ShardState } from "../models";
import { hasCondition } from "./conditions";
import { createShard } from "./projectiles";
import { advanceSimulation, createSimulation } from "./simulation";
import {
  IDLE_INPUT as idle,
  LEUCORYX_PORTAL_PATTERNS,
  LEUCORYX_RAW_GUNS,
  LEUCORYX_TANK_TEMPLATES,
  advanceIdle,
  leucoryxTiles,
  startGodMode,
} from "./test-support";

// The real shipped Leucoryx counter data through the fixed-step simulation.
// Expected values come from docs/leucoryx-encounter.md v7; "step n" is the n-th
// fixed update, at elapsed n/60 s. Headings: 0 east, 90 south, y points south.

const CONFIG = encounterConfigOf("leucoryx");
const STEP = CONFIG.simulation.fixedStepSeconds;
const DEFENSE = PALADIN_STATS.defense;
const CYLINDER_HOME = { x: 0, y: -10.5 };

type Sim = ReturnType<typeof createSimulation>;
type Vec = { x: number; y: number };

const start = (seed = 1, godMode = true, config: EncounterConfig = CONFIG): Sim =>
  startGodMode(config, seed, godMode);
const tick = (state: Sim, count = 1) => advanceIdle(state, STEP, count);
const of = (state: Sim, archetypeId: string) =>
  state.enemies.filter((e) => e.archetypeId === archetypeId);
const norm = (degrees: number) => ((degrees % 360) + 360) % 360;
const bearing = (v: Vec) => norm((Math.atan2(v.y, v.x) * 180) / Math.PI);
const angleGap = (a: number, b: number) => {
  const delta = Math.abs(norm(a - b));
  return Math.min(delta, 360 - delta);
};
const speedOf = (s: ShardState) =>
  Math.hypot(s.velocityTilesPerSecond.x, s.velocityTilesPerSecond.y);
const bulletOf = (id: string): BulletSpec => {
  const projectile = projectileOf(CONFIG, id);
  if (projectile.type === "bomb") throw new Error("bullet expected");
  return projectile;
};

/** Every emitter switched off, so only what a test places can hurt; spawn waves and phases stay. */
const WAVES_ONLY: EncounterConfig = {
  ...CONFIG,
  archetypes: Object.fromEntries(
    Object.entries(CONFIG.archetypes).map(([id, archetype]) => [
      id,
      { ...archetype, phases: archetype.phases.map((phase) => ({ ...phase, attacks: [] })) },
    ]),
  ),
};
const SILENT: EncounterConfig = WAVES_ONLY;
/** The fight without the 60 s clear, so gun bullets can be followed past step 3600. */
const NO_CLEAR: EncounterConfig = { ...CONFIG, surviveSeconds: undefined };

// Up to 408 live portals cost about six times the rest of the fight per step, enough for the
// full-length tests to time out under mutation instrumentation. Tests that never look at portals
// drop the wave; tests that only check when and where waves spawn let each portal vanish one step
// after it spawns, so only the newest wave is ever alive.
const withArchetype = (config: EncounterConfig, id: string, change: object): EncounterConfig => ({
  ...config,
  archetypes: { ...config.archetypes, [id]: { ...config.archetypes[id], ...change } },
});
const NO_PORTALS = (config: EncounterConfig) =>
  withArchetype(config, "leucoryx-cylinder", { spawnWaves: undefined });
const FLEETING_PORTALS = (config: EncounterConfig) =>
  withArchetype(config, "leucoryx-portal", { despawnAfterSeconds: STEP });

const GUNS = LEUCORYX_RAW_GUNS.map(([rawX, rawY, heading]) => ({
  position: leucoryxTiles(rawX, rawY),
  heading,
}));
const TANK_TEMPLATES = LEUCORYX_TANK_TEMPLATES;
const TANK_COLUMNS = (template: readonly number[]) =>
  template.flatMap((bit, index) => (bit === 1 ? [{ x: index - 12, y: CYLINDER_HOME.y }] : []));
const PORTAL_PATTERNS = LEUCORYX_PORTAL_PATTERNS;

type Fresh = { step: number; shard: ShardState };
/** Runs `count` steps and returns the shards that first appeared in each, with the step that made them. */
function newShards(
  state: Sim,
  count: number,
  each?: (step: number, fresh: Fresh[]) => void,
): Fresh[] {
  const seen = new Set(state.shards.map((s) => s.id));
  const found: Fresh[] = [];
  for (let i = 0; i < count; i++) {
    tick(state);
    const fresh: Fresh[] = [];
    for (const shard of state.shards)
      if (!seen.has(shard.id)) {
        seen.add(shard.id);
        const entry = { step: state.ticksElapsed, shard: structuredClone(shard) };
        found.push(entry);
        fresh.push(entry);
      }
    each?.(state.ticksElapsed, fresh);
  }
  return found;
}
const byStep = (fresh: Fresh[]) => {
  const groups = new Map<number, ShardState[]>();
  for (const { step, shard } of fresh)
    groups.set(step, [...(groups.get(step) ?? []), shard]);
  return [...groups.entries()].sort((a, b) => a[0] - b[0]);
};

test("the opening at time zero is the cylinder, 16 guns and 25 tank columns in the rectangular arena", () => {
  expect(CONFIG.arena.shape).toMatchObject({
    kind: "rectangle",
    centerTiles: { x: 0, y: 0 },
    halfWidthTiles: 12.5,
    halfHeightTiles: 18,
  });
  expect(CONFIG.maxConcurrentMinions).toBe(449);
  const state = start(1);
  expect(state.player.positionTiles).toEqual({ x: -3, y: -0.4375 });
  expect(state.enemies.map((e) => e.archetypeId)).toEqual([
    "leucoryx-cylinder",
    ...Array.from({ length: 16 }, () => "leucoryx-gun"),
    ...Array.from({ length: 25 }, () => "leucoryx-tank-column"),
  ]);
  expect(state.enemies).toHaveLength(42);
  expect(state.enemies.filter((e) => e.spawnedByEnemyId !== null)).toHaveLength(41);
  const [cylinder] = of(state, "leucoryx-cylinder");
  expect(cylinder.positionTiles).toEqual(CYLINDER_HOME);
  for (const enemy of state.enemies) {
    expect(enemy.healthHp).toBeNull();
    expect(enemy.maxHealthHp).toBeNull();
    if (enemy.spawnedByEnemyId !== null) expect(enemy.spawnedByEnemyId).toBe(cylinder.id);
  }
  const guns = of(state, "leucoryx-gun");
  expect(guns.map((gun) => gun.positionTiles)).toEqual(GUNS.map((gun) => gun.position));
  guns.forEach((gun, index) => {
    expect(angleGap(bearing({ x: Math.cos(gun.headingRadians), y: Math.sin(gun.headingRadians) }), GUNS[index].heading)).toBeLessThan(1e-6);
    expect(gun.spawnHomeTiles).toEqual(gun.positionTiles);
  });
  const columns = of(state, "leucoryx-tank-column");
  expect(columns.map((column) => column.positionTiles)).toEqual(
    Array.from({ length: 25 }, (_, index) => ({ x: index - 12, y: CYLINDER_HOME.y })),
  );
  for (const column of columns) expect(column.spawnHomeTiles).toEqual(column.positionTiles);

  tick(state);
  expect(of(state, "leucoryx-cylinder")).toHaveLength(1);
  expect(of(state, "leucoryx-gun")).toHaveLength(16);
  expect(of(state, "leucoryx-tank-column")).toHaveLength(25);
  expect(state.player.positionTiles).toEqual({ x: -3, y: -0.4375 });
  expect(state.enemies.every((enemy) => enemy.healthHp === null)).toBe(true);
});

test("the phase-2 portal wave reaches the source player spawn from the (-2.94, -0.75) circle", () => {
  const state = start(3, false, WAVES_ONLY);
  tick(state, 180);
  const portal = of(state, "leucoryx-portal").find(
    (candidate) => candidate.positionTiles.x === -2.94 && candidate.positionTiles.y === -0.75,
  );
  expect(portal).toBeDefined();
  expect(state.player.positionTiles).toEqual({ x: -3, y: -0.4375 });
  const hits: number[] = [];
  for (let age = 1; age <= 140; age++) {
    const result = advanceSimulation(state, STEP, idle);
    for (const hit of result.acceptedHits) hits.push(hit.shardId === -portal!.id ? age : -age);
  }
  // Only that circle touches the spawn: its neighbours and the other phases' rows clear it.
  expect(hits).toEqual([85]);
}, 60_000);

test("no standing spot in the arena escapes the portals (v5 left a lane between rows, v6 the bottom band)", () => {
  // One full three-wave sweep strikes every row between t = 2.4 s and 4.6 s.
  const spots: Vec[] = [
    { x: -3, y: -1.5 },
    { x: 5, y: -1.5 },
    { x: 0, y: 4.5 },
    { x: 12.2, y: 0 },
    { x: -12.2, y: -1.5 },
    // Bottom band, corners, and the hole between four circles (two columns, two rows).
    { x: 0, y: 15 },
    { x: 12.2, y: 17.6 },
    { x: -12.2, y: -17.6 },
    { x: 0.735, y: 0 },
    { x: 12.2, y: 0.75 },
    ...Array.from({ length: 35 }, (_, index) => ({ x: 0.5, y: -17 + index })),
  ];
  // No portal strikes before step 145 and nothing else can hurt, so the opening is run once and
  // cloned per spot (this test timed out under mutation instrumentation when each spot replayed it).
  const opening = start(1, false, WAVES_ONLY);
  tick(opening, 140);
  for (const spot of spots) {
    const state = cloneSimulation(opening);
    let portalHit = false;
    for (let step = 140; step < 280 && !portalHit; step++) {
      state.player.positionTiles = { ...spot };
      portalHit = advanceSimulation(state, STEP, idle).acceptedHits.some((hit) => hit.shardId < 0);
    }
    expect(portalHit, JSON.stringify(spot)).toBe(true);
  }
  // About 3 s unmutated; past 60 s in the mutation dry run on PR #171, which instruments geometry.ts and spawning.ts.
}, 120_000);

test("portal waves arrive at steps 60..3600, cycle the three exact patterns, cap at 408, and clear the idle player at step 3600", () => {
  // Three overlapping waves fill the portal cap and the minion cap by step 180.
  const full = start(7);
  let peakPortals = 0;
  let peakMinions = 0;
  for (let step = 1; step <= 200; step++) {
    tick(full);
    peakPortals = Math.max(peakPortals, of(full, "leucoryx-portal").length);
    peakMinions = Math.max(
      peakMinions,
      full.enemies.filter((enemy) => enemy.spawnedByEnemyId !== null).length,
    );
  }
  expect(peakPortals).toBe(408);
  expect(peakMinions).toBe(CONFIG.maxConcurrentMinions);

  const state = start(7, true, FLEETING_PORTALS(CONFIG));
  const initialSeed = state.randomSeed;
  const cylinderId = of(state, "leucoryx-cylinder")[0].id;
  const seen = new Set<number>();
  const waves: { step: number; portals: EnemyState[] }[] = [];
  for (let step = 1; step <= 3600; step++) {
    tick(state);
    const portals = of(state, "leucoryx-portal");
    const fresh = portals.filter((portal) => !seen.has(portal.id));
    for (const portal of fresh) seen.add(portal.id);
    if (fresh.length > 0)
      waves.push({ step, portals: fresh.map((portal) => structuredClone(portal)) });
    expect(state.randomSeed, `step ${step}`).toBe(initialSeed);
    if (step === 3599) expect(state.phase).toBe("playing");
  }
  expect(waves.map((wave) => wave.step)).toEqual(
    Array.from({ length: 60 }, (_, index) => 60 * (index + 1)),
  );
  waves.forEach((wave, index) => {
    expect(wave.portals, `wave ${index + 1}`).toHaveLength(136);
    expect(wave.portals.map((portal) => portal.positionTiles), `wave ${index + 1}`).toEqual(
      PORTAL_PATTERNS[index % 3],
    );
    for (const portal of wave.portals) expect(portal.spawnedByEnemyId).toBe(cylinderId);
  });
  expect(state.phase).toBe("cleared");
  expect(state.ticksElapsed).toBe(3600);
  expect(state.player.healthHp).toBeGreaterThan(0);
  expect(state.randomSeed).toBe(initialSeed);
}, 60_000);

// Issue #177: the phase-0 drill (Practice > Phase 1, and the phase preview) entered the opening
// phase twice, so 32 guns and 50 tanks filled the minion cap and every third wave lost its
// bottom rows (95 of 136 portals). The drill must lay every row of every wave.
test("a looped phase-0 drill starts like the full fight and lays all 136 portals of every wave", () => {
  const state = createSimulation(CONFIG, 7, { drill: { phaseIndices: [0], loop: true } });
  state.debugSettings = { ...state.debugSettings, godMode: true };
  expect(of(state, "leucoryx-gun")).toHaveLength(16);
  expect(of(state, "leucoryx-tank-column")).toHaveLength(25);
  const seen = new Set<number>();
  const waveSizes: number[] = [];
  for (let step = 1; step <= 360; step++) {
    tick(state);
    const fresh = of(state, "leucoryx-portal").filter((portal) => !seen.has(portal.id));
    for (const portal of fresh) seen.add(portal.id);
    if (fresh.length > 0) waveSizes.push(fresh.length);
  }
  expect(waveSizes).toEqual(Array.from({ length: 6 }, () => 136));
}, 60_000);

test("portals stay harmless for 85 steps, damage for 10 at 232.5 HP at most once, fade and vanish at 132 steps", () => {
  const portalArchetype = CONFIG.archetypes["leucoryx-portal"];
  const state = start(3, false, WAVES_ONLY);
  // The third wave (step 180, phase 2) has a portal at (0, -5.25) clear of the walls and other portals.
  tick(state, 180);
  const portals = of(state, "leucoryx-portal");
  const portal = portals.find(
    (candidate) => candidate.positionTiles.x === 0 && candidate.positionTiles.y === -5.25,
  );
  if (portal === undefined) throw new Error("wave 3 portal at (0, -5.25) expected");
  const spot = { ...portal.positionTiles };
  state.player.positionTiles = spot;
  const loss = calculateDamageHp(232.5, DEFENSE);
  const hits: { age: number; damageHp: number }[] = [];
  const phaseAt: string[] = [];
  let goneAt = -1;
  for (let age = 1; age <= 140; age++) {
    const before = state.player.healthHp;
    const result = advanceSimulation(state, STEP, idle);
    state.player.positionTiles = { ...spot };
    const hit = result.acceptedHits.find((accepted) => accepted.shardId === -portal.id);
    if (hit !== undefined) {
      hits.push({ age, damageHp: hit.damageHp });
      // Regeneration adds a fraction of an HP within the same step.
      expect(before - state.player.healthHp).toBeCloseTo(loss, 0);
    }
    const live = state.enemies.find((enemy) => enemy.id === portal.id);
    if (live === undefined) {
      if (goneAt < 0) goneAt = age;
      phaseAt.push("gone");
    } else phaseAt.push(portalArchetype.phases[live.phaseIndex].id);
  }
  expect(hits).toEqual([{ age: 85, damageHp: loss }]);
  expect(state.hitsTaken).toBe(1);
  // Idle through age 84, damaging from age 85, fading after about 10 steps, gone at 132.
  expect(phaseAt.slice(0, 84)).toEqual(Array.from({ length: 84 }, () => "idle"));
  expect(phaseAt[84]).toBe("damaging");
  expect(hits[0].age).toBe(phaseAt.indexOf("damaging") + 1);
  const fadingStart = phaseAt.indexOf("fading");
  expect(fadingStart).toBeGreaterThanOrEqual(94);
  expect(fadingStart).toBeLessThanOrEqual(95);
  expect(phaseAt.slice(fadingStart, 131).every((phase) => phase === "fading")).toBe(true);
  expect(goneAt).toBe(132);
  expect(phaseAt[131]).toBe("gone");
  expect(CONFIG.archetypes["leucoryx-portal"].contactCooldownSeconds).toBe(0.5);
}, 60_000);

test("tank rows fire at steps 60..3600 matching the three templates, then the fight clears", () => {
  const state = start(5, true, NO_PORTALS(CONFIG));
  const fresh = newShards(state, 3600).filter(
    ({ shard }) => shard.projectileId === "leucoryx-tank",
  );
  const groups = byStep(fresh);
  expect(groups.map(([step]) => step)).toEqual(
    Array.from({ length: 60 }, (_, index) => 60 * (index + 1)),
  );
  for (const [step, shards] of groups) {
    const waveIndex = step / 60 - 1;
    const template = TANK_TEMPLATES[waveIndex % 3];
    const expected = TANK_COLUMNS(template);
    expect(shards, `step ${step}`).toHaveLength(expected.length);
    const got = shards
      .map((shard) => ({ x: shard.spawnPositionTiles.x, y: shard.spawnPositionTiles.y }))
      .sort((a, b) => a.x - b.x || a.y - b.y);
    expect(got, `step ${step}`).toEqual(
      [...expected].sort((a, b) => a.x - b.x || a.y - b.y),
    );
    for (const shard of shards) {
      expect(speedOf(shard)).toBeCloseTo(5.5, 9);
      expect(angleGap(bearing(shard.velocityTilesPerSecond), 90)).toBeLessThan(1e-6);
      expect(shard.damageHp).toBe(193.75);
      expect(shard.lifetimeSeconds).toBeCloseTo(5, 9);
      expect(speedOf(shard) * shard.lifetimeSeconds).toBeCloseTo(27.5, 9);
    }
  }
  expect(fresh.filter(({ step }) => step > 3600)).toEqual([]);
  expect(of(state, "leucoryx-tank-column")).toHaveLength(25);
}, 60_000);

test("each gun fires at step 1 and every 38 steps along its heading for the whole fight, and its bullets persist for 5 s", () => {
  const state = start(11, true, NO_PORTALS(NO_CLEAR));
  const gunAt = new Map(GUNS.map((gun) => [`${gun.position.x},${gun.position.y}`, gun]));
  const aliveAt = new Map<number, boolean>();
  let trackedId: number | undefined;
  const fresh = newShards(state, 4101, (step, stepFresh) => {
    if (step === 3801) {
      const volley = stepFresh.filter(
        (entry) => entry.shard.projectileId === "leucoryx-gun-bullet",
      );
      expect(volley).toHaveLength(16);
      trackedId = volley[0].shard.id;
    }
    if (trackedId !== undefined)
      aliveAt.set(step, state.shards.some((shard) => shard.id === trackedId));
  }).filter(({ shard }) => shard.projectileId === "leucoryx-gun-bullet");
  const groups = byStep(fresh);
  expect(groups.map(([step]) => step)).toEqual(
    Array.from({ length: 108 }, (_, index) => 1 + 38 * index),
  );
  expect(groups.at(-1)?.[0]).toBe(4067);
  for (const [step, shards] of groups) {
    expect(shards, `step ${step}`).toHaveLength(16);
    const origins = new Set<string>();
    for (const shard of shards) {
      const origin = shard.spawnPositionTiles;
      const gun = gunAt.get(`${origin.x},${origin.y}`);
      if (gun === undefined) throw new Error(`unexpected gun origin ${origin.x},${origin.y}`);
      origins.add(`${origin.x},${origin.y}`);
      expect(angleGap(bearing(shard.velocityTilesPerSecond), gun.heading)).toBeLessThan(1e-6);
      expect(speedOf(shard)).toBeCloseTo(8, 9);
      expect(shard.lifetimeSeconds).toBeCloseTo(5, 9);
      expect(speedOf(shard) * shard.lifetimeSeconds).toBeCloseTo(40, 9);
      expect(shard.damageHp).toBe(77.5);
    }
    expect(origins.size).toBe(16);
  }
  expect(of(state, "leucoryx-gun")).toHaveLength(16);
  expect(of(state, "leucoryx-tank-column")).toHaveLength(25);
  // A bullet fired at step 3801 expires at 3801 + 300 steps.
  expect(aliveAt.get(4100)).toBe(true);
  expect(aliveAt.get(4101)).toBe(false);
}, 60_000);

test("waves, tanks and guns persist and cycle seamlessly past the 60-second clear", () => {
  const state = start(13, true, FLEETING_PORTALS({ ...WAVES_ONLY, surviveSeconds: undefined }));
  const initialSeed = state.randomSeed;
  for (let step = 1; step <= 5400; step++) {
    tick(state);
    if (step % 60 !== 0) continue;
    const second = step / 60;
    const fresh = of(state, "leucoryx-portal").filter(
      (portal) => portal.spawnedAtSeconds === state.elapsedSeconds,
    );
    expect(fresh, `second ${second}`).toHaveLength(136);
    expect(
      fresh.map((portal) => portal.positionTiles),
      `second ${second}`,
    ).toEqual(PORTAL_PATTERNS[(second - 1) % 3]);
    expect(of(state, "leucoryx-gun"), `second ${second}`).toHaveLength(16);
    expect(of(state, "leucoryx-tank-column"), `second ${second}`).toHaveLength(25);
  }
  expect(state.phase).toBe("playing");
  expect(state.ticksElapsed).toBe(5400);
  expect(state.randomSeed).toBe(initialSeed);
  expect(state.enemies.length).toBeLessThanOrEqual(1 + CONFIG.maxConcurrentMinions);
});

test.each([
  ["leucoryx-tank", 193.75, "paralyzed", 0.4],
  ["leucoryx-gun-bullet", 77.5, null, null],
] as const)(
  "%s deals its defence-reduced damage once and stays in flight; paralyzed applies only to the tank",
  (id, damage, condition, seconds) => {
    const state = start(1, false, SILENT);
    const spec = bulletOf(id);
    expect(spec.damageHp).toBe(damage);
    expect(spec.armorPiercing).toBe(false);
    const shard = createShard(spec, state.nextShardId++, state.player.positionTiles, 0);
    state.shards.push(shard);
    const hits: { damageHp: number }[] = [];
    for (let i = 0; i < 40 && hits.length === 0; i++) {
      hits.push(
        ...advanceSimulation(state, STEP, idle).acceptedHits.filter(
          (hit) => hit.shardId === shard.id,
        ),
      );
    }
    expect(hits).toHaveLength(1);
    const loss = calculateDamageHp(damage, DEFENSE);
    expect(loss).toBeLessThan(damage);
    expect(hits[0].damageHp).toBe(loss);
    expect(state.hitsTaken).toBe(1);
    expect(state.shards.find((live) => live.id === shard.id)?.hasHitPlayer).toBe(true);
    if (condition === null) {
      expect(
        Object.values(state.player.conditionSeconds).every((value) => value === 0),
      ).toBe(true);
    } else {
      expect(hasCondition(state.player, condition)).toBe(true);
      expect(state.player.conditionSeconds[condition]).toBeCloseTo(seconds!, 12);
    }
  },
);

test("the same seed and input reproduce the run and Leucoryx never advances the seeded generator", () => {
  const a = start(4);
  const initial = a.randomSeed;
  tick(a, 300);
  expect(a.randomSeed).toBe(initial);
  const b = start(4);
  tick(b, 300);
  expect(b.randomSeed).toBe(initial);
  expect(a.enemies).toEqual(b.enemies);
  expect(a.shards).toEqual(b.shards);
  expect(a.player).toEqual(b.player);
  expect(a.ticksElapsed).toBe(300);
  // A different starting seed changes only the untouched generator value, never the fight.
  const c = start(5);
  tick(c, 300);
  expect(c.randomSeed).toBe(5);
  expect(c.enemies).toEqual(a.enemies);
  expect(c.shards).toEqual(a.shards);
}, 60_000);
