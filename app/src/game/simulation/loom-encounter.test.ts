import { expect, test } from "vitest";
import { encounterConfigOf } from "../config/encounter";
import { advanceSimulation, createSimulation } from "./simulation";

// Plan V40 Loom Value Sheet (DC-V40-4). Headings: 0 east, 90 south, y points south.
const idle = { north: false, south: false, east: false, west: false };
const CONFIG = encounterConfigOf("loom");
const STEP = CONFIG.simulation.fixedStepSeconds;
const SEED = 4242;

const INNER = [[5, 0], [0, 5], [-5, 0], [0, -5]];
const OUTER = [[10, 0], [10, 10], [0, 10], [-10, 10], [-10, 0], [-10, -10], [0, -10], [10, -10]];
const POSTS = [[-4, -11.5], [4, -11.5], [-4, 11.5], [4, 11.5], [-11.5, -4], [-11.5, 4], [11.5, -4], [11.5, 4]];

/** A player who cannot be hit, so a run measures the emitters, not the death. */
function run(seconds: number, seed = SEED, onTick?: (s: ReturnType<typeof createSimulation>) => void) {
  const state = createSimulation(CONFIG, seed);
  state.player.healthHp = 1e9;
  const ticks = Math.round(seconds / STEP);
  for (let i = 0; i < ticks; i++) {
    tick(state);
    onTick?.(state);
  }
  return state;
}
/** One tick with the player's health topped up, so a run measures the emitters, not the death. */
function tick(state: ReturnType<typeof createSimulation>, input: Parameters<typeof advanceSimulation>[2] = idle) {
  state.player.healthHp = 1e9;
  advanceSimulation(state, STEP, input);
}
const of = (state: ReturnType<typeof createSimulation>, id: string) =>
  state.enemies.filter((e) => e.archetypeId === id);
const key = (p: { x: number; y: number }) => `${Math.round(p.x * 100) / 100},${Math.round(p.y * 100) / 100}`;

test("Loom starts with the sheet's player position, arena and rules version", () => {
  expect(CONFIG.rulesVersion).toBe("loom-paladin-v1");
  const state = createSimulation(CONFIG, SEED);
  expect(state.player.positionTiles).toEqual({ x: 0, y: 7.5 });
});

test("after the first step: 1 core, 12 shuttles, 8 posts at the sheet's positions", () => {
  const state = createSimulation(CONFIG, SEED);
  advanceSimulation(state, STEP, idle);
  expect(of(state, "loom-core")).toHaveLength(1);
  expect(of(state, "loom-shuttle")).toHaveLength(12);
  expect(of(state, "loom-post")).toHaveLength(8);
  expect(of(state, "loom-core")[0].positionTiles).toEqual({ x: 0, y: 0 });
  const shuttles = of(state, "loom-shuttle").map((e) => key(e.positionTiles)).sort();
  const wanted = [...INNER, ...OUTER].map(([x, y]) => key({ x, y })).sort();
  // One tick of travel at 2.5 tiles/s is 0.04 tiles; compare to the nearest 0.1.
  const near = (p: string) => p.split(",").map((n) => Math.round(Number(n) * 10) / 10).join(",");
  expect(shuttles.map(near).sort()).toEqual(wanted.map(near).sort());
  expect(of(state, "loom-post").map((e) => key(e.positionTiles)).sort()).toEqual(
    POSTS.map(([x, y]) => key({ x, y })).sort(),
  );
});

test("after 2 s inner shuttles went clockwise, outer ones counter-clockwise, each on its own square", () => {
  const state = createSimulation(CONFIG, SEED);
  tick(state);
  const start = new Map(of(state, "loom-shuttle").map((e) => [e.id, { ...e.positionTiles }]));
  for (let i = 0; i < Math.round(2 / STEP) - 1; i++) tick(state);
  const shuttles = of(state, "loom-shuttle");
  const order = (e: { positionTiles: { x: number; y: number } }) => Math.max(Math.abs(e.positionTiles.x), Math.abs(e.positionTiles.y));
  const inner = shuttles.filter((e) => Math.abs(order(e) - 5) < 0.01);
  const outer = shuttles.filter((e) => Math.abs(order(e) - 10) < 0.01);
  expect(inner).toHaveLength(4);
  expect(outer).toHaveLength(8);
  // Angle on screen (y down): clockwise means the angle grows.
  const angle = (p: { x: number; y: number }) => Math.atan2(p.y, p.x);
  const turned = (e: { id: number; positionTiles: { x: number; y: number } }) => {
    const from = start.get(e.id)!;
    let delta = angle(e.positionTiles) - Math.atan2(from.y, from.x);
    while (delta > Math.PI) delta -= 2 * Math.PI;
    while (delta < -Math.PI) delta += 2 * Math.PI;
    return delta;
  };
  // 5 tiles of travel from a start point: each inner shuttle has left it.
  for (const e of inner) expect(turned(e)).toBeGreaterThan(0.2);
  for (const e of outer) expect(turned(e)).toBeLessThan(-0.1);
});

test("each post's first bolt flies toward the opposite wall", () => {
  const state = createSimulation(CONFIG, SEED);
  state.player.healthHp = 1e9;
  const seen = new Set<number>();
  const bolts: { x: number; y: number; vx: number; vy: number }[] = [];
  for (let i = 0; i < Math.round(2.2 / STEP); i++) {
    tick(state);
    for (const s of state.shards)
      if (s.projectileId === "loom-bolt" && !seen.has(s.id)) {
        seen.add(s.id);
        bolts.push({ x: s.positionTiles.x, y: s.positionTiles.y, vx: s.velocityTilesPerSecond.x, vy: s.velocityTilesPerSecond.y });
      }
  }
  expect(bolts).toHaveLength(8);
  for (const b of bolts) {
    const towardCentre = -(b.x * b.vx + b.y * b.vy);
    expect(towardCentre).toBeGreaterThan(0);
    // Straight along one axis: the other velocity component is zero.
    expect(Math.min(Math.abs(b.vx), Math.abs(b.vy))).toBeLessThan(1e-9);
    expect(Math.hypot(b.vx, b.vy)).toBeCloseTo(12, 6);
  }
});

test("a shuttle's darts fly toward the player or toward the centre", () => {
  const state = createSimulation(CONFIG, SEED);
  state.player.healthHp = 1e9;
  const darts = new Map<number, { x: number; y: number; vx: number; vy: number }>();
  for (let i = 0; i < Math.round(8 / STEP); i++) {
    tick(state);
    for (const s of state.shards)
      if (s.projectileId === "loom-dart" && !darts.has(s.id))
        darts.set(s.id, { x: s.positionTiles.x, y: s.positionTiles.y, vx: s.velocityTilesPerSecond.x, vy: s.velocityTilesPerSecond.y });
  }
  expect(darts.size).toBeGreaterThanOrEqual(12);
  const player = { x: 0, y: 7.5 };
  const bearing = (vx: number, vy: number) => Math.atan2(vy, vx);
  const diff = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  let toCentre = 0;
  let toPlayer = 0;
  for (const d of darts.values()) {
    const b = bearing(d.vx, d.vy);
    const centreOk = diff(b, Math.atan2(-d.y, -d.x)) <= (2.5 * Math.PI) / 180;
    const playerOk = diff(b, Math.atan2(player.y - d.y, player.x - d.x)) <= 0.2;
    expect(centreOk || playerOk).toBe(true);
    if (centreOk) toCentre++;
    if (playerOk) toPlayer++;
  }
  expect(toCentre).toBeGreaterThan(0);
  expect(toPlayer).toBeGreaterThan(0);
});

test("the sword removes no health and the encounter never reaches cleared", () => {
  const state = createSimulation(CONFIG, SEED);
  state.player.healthHp = 1e9;
  state.player.positionTiles = { x: 0, y: 1.5 };
  for (let i = 0; i < Math.round(10 / STEP); i++) {
    state.player.positionTiles = { x: 0, y: 1.5 };
    tick(state, { ...idle, aimRadians: -Math.PI / 2 });
  }
  for (const e of state.enemies) expect(e.healthHp).toBeNull();
  expect(state.phase).toBe("playing");
});

test("the same seed gives the same 60 s run", () => {
  const a = run(60);
  const b = run(60);
  expect(a.randomSeed).toBe(b.randomSeed);
  expect(a.shards).toEqual(b.shards);
  expect(a.enemies.map((e) => e.positionTiles)).toEqual(b.enemies.map((e) => e.positionTiles));
});

test("the live bullet count stays under 200 over 120 s", () => {
  let peak = 0;
  run(120, SEED, (s) => {
    peak = Math.max(peak, s.shards.length);
  });
  expect(peak).toBeLessThan(200);
  expect(peak).toBeGreaterThan(20);
});
