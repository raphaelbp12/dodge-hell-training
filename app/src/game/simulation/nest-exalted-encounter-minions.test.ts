import { expect, test } from "vitest";
import { bombOf, encounterConfigOf } from "../config/encounter";
import type { SimulationInput, Vector2 } from "../models";
import { advanceSimulation, createSimulation, setDebugSettings } from "./simulation";
import { IDLE_INPUT as idle } from "./test-support";
// Plan V61 Value Sheet: The Nest - the original Exalted Sanctum King Bee fight. Headings: 0 east, 90 south, y points south.
const CONFIG = encounterConfigOf("killer-bee-queen");
const STEP = CONFIG.simulation.fixedStepSeconds;
const SEED = 20261218;
const MAX_HP = CONFIG.archetypes["killer-bee-queen"]!.health!.maxHealthHp;
const CENTER = CONFIG.arena.shape.centerTiles;
type State = ReturnType<typeof createSimulation>;
const queen = (s: State) => s.enemies.find((e) => e.archetypeId === "killer-bee-queen")!;
const of = (s: State, id: string) => s.enemies.filter((e) => e.archetypeId === id);
function start(phaseIndex?: number, seed = SEED): State {
  const state = createSimulation(CONFIG, seed, phaseIndex === undefined ? {} : { startPhaseIndex: phaseIndex });
  setDebugSettings(state, { ...state.debugSettings, godMode: true });
  return state;
}
const tick = (state: State, input: SimulationInput = idle) => advanceSimulation(state, STEP, input);
const runTo = (state: State, seconds: number, input: SimulationInput = idle) => { while (state.elapsedSeconds + 1e-9 < seconds) advanceSimulation(state, STEP, input); };
type Shot = Readonly<{ id: number; time: number; projectileId: string; positionTiles: Vector2; velocityTilesPerSecond: Vector2; damageHp: number; lifetimeSeconds: number; detonationTargetTiles?: Vector2; primaryPositionTiles: Vector2 }>;
function createRecorder(state: State) {
  const seenShards = new Set(state.shards.map((s) => s.id));
  const seenBombs = new Set(state.bombs.map((b) => b.id));
  const shards: Shot[] = [];
  const bombs: Shot[] = [];
  const observe = () => {
    const primary = state.enemies.find((e) => e.archetypeId === "killer-bee-queen");
    const primaryPositionTiles = primary ? { ...primary.positionTiles } : { x: 0, y: 0 };
    for (const shard of state.shards) {
      if (seenShards.has(shard.id)) continue;
      seenShards.add(shard.id);
      shards.push({ id: shard.id, time: state.elapsedSeconds, projectileId: shard.projectileId, positionTiles: { ...shard.positionTiles }, velocityTilesPerSecond: { ...shard.velocityTilesPerSecond }, damageHp: shard.damageHp, lifetimeSeconds: shard.lifetimeSeconds, primaryPositionTiles });
    }
    for (const bomb of state.bombs) {
      if (seenBombs.has(bomb.id)) continue;
      seenBombs.add(bomb.id);
      bombs.push({ id: bomb.id, time: state.elapsedSeconds, projectileId: bomb.projectileId, positionTiles: { ...bomb.positionTiles }, velocityTilesPerSecond: { ...bomb.velocityTilesPerSecond }, damageHp: bomb.damageHp, lifetimeSeconds: bomb.lifetimeSeconds, detonationTargetTiles: { ...bomb.detonationTargetTiles }, primaryPositionTiles });
    }
  };
  return { shards, bombs, observe };
}
const recordFor = (state: State, rec: ReturnType<typeof createRecorder>, seconds: number) => { while (state.elapsedSeconds + 1e-9 < seconds) { advanceSimulation(state, STEP, idle); rec.observe(); } };
function groupsOf(shots: readonly Shot[]) {
  const groups: { time: number; shots: Shot[] }[] = [];
  for (const shot of shots) { const last = groups[groups.length - 1]; if (last !== undefined && last.time === shot.time) last.shots.push(shot); else groups.push({ time: shot.time, shots: [shot] }); }
  return groups;
}
const toDegrees = (radians: number) => (radians * 180) / Math.PI;
const normalizeDegrees = (degrees: number) => { const value = ((degrees % 360) + 360) % 360; return Math.abs(value) < 1e-6 || Math.abs(value - 360) < 1e-6 ? 0 : value; };
const bearingsOf = (shots: readonly Shot[]) => shots.map((s) => normalizeDegrees(toDegrees(Math.atan2(s.velocityTilesPerSecond.y, s.velocityTilesPerSecond.x))));
function spread(center: number, shots: number, arc: number): number[] {
  if (shots === 1) return [center];
  const step = arc / (shots - 1);
  return Array.from({ length: shots }, (_, i) => center - arc / 2 + i * step);
}
function expectBearings(actual: readonly number[], expected: readonly number[], tolerance = 1e-4) {
  expect(actual.length, "bearing count").toBe(expected.length);
  const left = [...actual].map(normalizeDegrees).sort((a, b) => a - b), right = [...expected].map(normalizeDegrees).sort((a, b) => a - b);
  let best = Infinity;
  for (let shift = 0; shift < left.length; shift++) {
    let worst = 0;
    for (let i = 0; i < left.length; i++) { const raw = Math.abs(left[(i + shift) % left.length]! - right[i]!); worst = Math.max(worst, Math.min(raw, 360 - raw)); }
    best = Math.min(best, worst);
  }
  expect(best, `bearings ${left.map((v) => v.toFixed(4))} vs ${right.map((v) => v.toFixed(4))}`).toBeLessThanOrEqual(tolerance);
}
const expectTime = (actual: number, expected: number, tolerance = STEP * 1.01) => expect(Math.abs(actual - expected), `time ${actual} vs ${expected}`).toBeLessThanOrEqual(tolerance);
function expectPositions(actual: readonly Vector2[], expected: readonly Vector2[], tolerance = 1e-6) {
  expect(actual.length, "position count").toBe(expected.length);
  const remaining = expected.map((p) => ({ ...p }));
  for (const point of actual) {
    const index = remaining.findIndex((c) => Math.hypot(c.x - point.x, c.y - point.y) <= tolerance);
    expect(index, `unexpected (${point.x}, ${point.y}), remaining ${JSON.stringify(remaining)}`).toBeGreaterThanOrEqual(0);
    remaining.splice(index, 1);
  }
}
const expectOffsets = (shots: readonly Shot[], origin: Vector2, offsets: readonly Vector2[]) => expectPositions(shots.map((s) => s.positionTiles), offsets.map((o) => ({ x: origin.x + o.x, y: origin.y + o.y })));
function expectBomb(shot: Shot, v: { id: string; damageHp: number; radiusTiles: number; key: string; seconds: number }) {
  expect(shot.projectileId).toBe(v.id); expect(shot.damageHp).toBe(v.damageHp); expect(shot.lifetimeSeconds).toBeCloseTo(1.6, 12);
  const p = bombOf(CONFIG, v.id);
  expect(p.damageHp).toBe(v.damageHp); expect(p.detonationRadiusTiles).toBe(v.radiusTiles); expect(p.travelSeconds).toBeCloseTo(1.6, 12);
  expect(p.conditions).toEqual([{ key: v.key, seconds: v.seconds }]);
}
test("Beehemoths self-heal 7500 HP once at 75, 50 and 25 percent health, clamped at maximum HP", () => {
  const state = start(6);
  const bees = ["blue", "red", "yellow"].map((c) => of(state, `adolescent-${c}-beehemoth`)[0]!);
  const ids = new Set(bees.map((b) => b.id));
  const heals = (events: ReturnType<typeof tick>["events"]) => events.filter((e) => e.kind === "enemy-healed" && ids.has(e.enemyId));
  const stages = [
    { above: 15001, healTo: 12000, after: 19500, index: 1 },
    { above: 10001, healTo: 9000, after: 16500, index: 2 },
    { above: 5001, healTo: 4000, after: 11500, index: 3 },
  ];
  for (const stage of stages) {
    for (const bee of bees) bee.healthHp = stage.above;
    let result = tick(state);
    for (const bee of bees) expect(bee.healthHp).toBe(stage.above);
    expect(heals(result.events)).toHaveLength(0);
    for (const bee of bees) bee.healthHp = stage.healTo;
    result = tick(state);
    for (const bee of bees) {
      expect(bee.healthHp).toBe(stage.after);
      expect(bee.selfHealIndex).toBe(stage.index);
    }
    expect(heals(result.events)).toHaveLength(3);
    for (const event of heals(result.events)) expect(event).toMatchObject({ kind: "enemy-healed", amountHp: 7500 });
  }
  for (const bee of bees) bee.healthHp = 4000;
  const spent = tick(state);
  for (const bee of bees) expect(bee.healthHp).toBe(4000);
  expect(heals(spent.events)).toHaveLength(0);
  const clampState = start(6);
  const clampBee = of(clampState, "adolescent-blue-beehemoth")[0]!;
  clampBee.healthHp = 14999;
  const clampResult = tick(clampState);
  expect(clampBee.healthHp).toBe(20000);
  expect(clampResult.events.filter((e) => e.kind === "enemy-healed" && e.enemyId === clampBee.id)).toMatchObject([
    { kind: "enemy-healed", amountHp: 5001 },
  ]);
});
test("the King is invulnerable for 5.0 s in Phase 7", () => {
  const state = start(6);
  const boss = queen(state);
  boss.healthHp = MAX_HP;
  let firstDamageAt: number | null = null;
  for (let i = 0; i < Math.round(5.2 / STEP); i++) {
    state.player.positionTiles = { x: boss.positionTiles.x - 1, y: boss.positionTiles.y };
    tick(state, { ...idle, aimRadians: 0 });
    if (state.elapsedSeconds < 5.0 - 1e-9) expect(boss.healthHp).toBe(MAX_HP);
    if (firstDamageAt === null && boss.healthHp! < MAX_HP) firstDamageAt = state.elapsedSeconds;
  }
  expect(firstDamageAt!).toBeGreaterThanOrEqual(5.0 - 1e-9);
  expect(firstDamageAt!).toBeLessThanOrEqual(5.0 + STEP + 1e-9);
  expect(boss.phaseIndex).toBe(6);
});
test("Phase 7 heals the King 600 per living Beehemoth at 1.0 s and 11.0 s, clamped at max HP, and not when none live", () => {
  const state = start(6);
  const boss = queen(state);
  boss.healthHp = MAX_HP - 1000;
  const heals: { time: number; amountHp: number }[] = [];
  const advance = () => {
    const result = tick(state);
    for (const e of result.events) if (e.kind === "enemy-healed" && e.enemyId === boss.id) heals.push({ time: state.elapsedSeconds, amountHp: e.amountHp });
  };
  while (state.elapsedSeconds + 1e-9 < 1.0) advance();
  expect(boss.healthHp).toBe(MAX_HP);
  expect(heals.map((h) => h.amountHp)).toEqual([1000]);
  expectTime(heals[0]!.time, 1.0);
  boss.healthHp = 50000;
  while (state.elapsedSeconds + 1e-9 < 11.0) advance();
  expect(boss.healthHp).toBe(51800);
  expect(heals.map((h) => h.amountHp)).toEqual([1000, 1800]);
  expectTime(heals[1]!.time, 11.0);
  const empty = start(6);
  const emptyBoss = queen(empty);
  emptyBoss.healthHp = 50000;
  empty.enemies = empty.enemies.filter((e) => !e.archetypeId.startsWith("adolescent-"));
  let emptyHeals = 0;
  while (empty.elapsedSeconds + 1e-9 < 1.1) {
    const result = tick(empty);
    for (const e of result.events) if (e.kind === "enemy-healed" && e.enemyId === emptyBoss.id) emptyHeals++;
  }
  expect(emptyBoss.healthHp).toBe(50000);
  expect(emptyHeals).toBe(0);
});
test("corpses fire their fixed-90-degree 15-shot fans first at 1.2 s and every 0.6 s", () => {
  const state = start(6);
  const rec = createRecorder(state);
  recordFor(state, rec, 2.5);
  for (const [id, colour] of [["nest-blue-ball", "blue"], ["nest-red-ball", "red"], ["nest-yellow-ball", "yellow"]] as const) {
    const corpse = of(state, `killer-bee-nest-corpse-${colour}`)[0]!;
    const groups = groupsOf(rec.shards.filter((s) => s.projectileId === id));
    expect(groups, colour).toHaveLength(3);
    groups.forEach((group, index) => {
      expectTime(group.time, 1.2 + index * 0.6);
      expect(group.shots).toHaveLength(15);
      for (const s of group.shots) expect(s.damageHp).toBe(45);
      expectBearings(bearingsOf(group.shots), spread(90, 15, 336));
      expectPositions(group.shots.map((s) => s.positionTiles), group.shots.map(() => corpse.positionTiles));
    });
  }
});
test("Phase 7's Beehemoth and corpse spawns persist into Phase 8 without being respawned", () => {
  const state = start(6);
  const ids = (s: State) =>
    s.enemies
      .filter((e) => e.archetypeId.startsWith("adolescent-") || e.archetypeId.startsWith("killer-bee-nest-corpse-"))
      .map((e) => e.id)
      .sort((a, b) => a - b);
  const before = ids(state);
  expect(before).toHaveLength(6);
  queen(state).healthHp = MAX_HP * 0.125 - 1;
  tick(state);
  expect(queen(state).phaseIndex).toBe(7);
  expect(ids(state)).toEqual(before);
  runTo(state, 2.0);
  expect(queen(state).phaseIndex).toBe(7);
  expect(ids(state)).toEqual(before);
});
test("Phase 8 fires its yellow slow fan at 2.8 s and 5.2 s and its three then single red bombs on their cadences; zero health clears", () => {
  const state = start(7);
  const rec = createRecorder(state);
  recordFor(state, rec, 5.9);
  const fans = groupsOf(rec.shards.filter((s) => s.projectileId === "yellow-stinger-small-v2"));
  expect(fans).toHaveLength(2);
  fans.forEach((group, index) => {
    expectTime(group.time, 2.8 + index * 2.4);
    expect(group.shots).toHaveLength(10);
    for (const s of group.shots) expect(s.damageHp).toBe(100);
    expectBearings(bearingsOf(group.shots), spread(432, 10, 324));
  });
  const groups = groupsOf(rec.bombs.filter((b) => b.projectileId === "red-bomb-v2"));
  const tripleTimes = [2.0, 2.8, 3.6, 4.4, 5.2];
  const singleTimes = [2.6, 3.4, 4.2, 5.0, 5.8];
  const expectedTimes = [...tripleTimes, ...singleTimes].sort((a, b) => a - b);
  expect(groups).toHaveLength(expectedTimes.length);
  groups.forEach((group, index) => {
    expectTime(group.time, expectedTimes[index]!);
    const triple = tripleTimes.some((t) => Math.abs(t - expectedTimes[index]!) < 1e-9);
    expect(group.shots).toHaveLength(triple ? 3 : 1);
    expectOffsets(group.shots, CENTER, triple ? [{ x: -2, y: 0 }, { x: 0, y: -2 }, { x: 2, y: 0 }] : [{ x: 0, y: 2 }]);
    for (const bomb of group.shots) {
      expectBomb(bomb, { id: "red-bomb-v2", damageHp: 80, radiusTiles: 2, key: "armorBroken", seconds: 3 });
      expect(bomb.detonationTargetTiles).toEqual(bomb.positionTiles);
    }
  });
  const boss = queen(state);
  boss.healthHp = 1;
  state.player.positionTiles = { x: boss.positionTiles.x - 1, y: boss.positionTiles.y };
  tick(state, { ...idle, aimRadians: 0 });
  expect(queen(state).healthHp).toBe(0);
  expect(state.phase).toBe("cleared");
});
