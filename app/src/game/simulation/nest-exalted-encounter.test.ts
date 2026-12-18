import { expect, test } from "vitest";
import { bombOf, encounterConfigOf, projectileOf } from "../config/encounter";
import type { SimulationInput, Vector2 } from "../models";
import { nextSeed, unitFromSeed } from "./random";
import { advanceSimulation, createSimulation, setDebugSettings } from "./simulation";
import { IDLE_INPUT as idle } from "./test-support";
// Plan V61 Value Sheet: The Nest - the original Exalted Sanctum King Bee fight. Headings: 0 east, 90 south, y points south.
const CONFIG = encounterConfigOf("killer-bee-queen");
const STEP = CONFIG.simulation.fixedStepSeconds;
const SEED = 20261218;
const MAX_HP = CONFIG.archetypes["killer-bee-queen"]!.health!.maxHealthHp;
const CENTER = CONFIG.arena.shape.centerTiles;
const PLAYER = CONFIG.player.spawnTiles;
type State = ReturnType<typeof createSimulation>;
const queen = (s: State) => s.enemies.find((e) => e.archetypeId === "killer-bee-queen")!;
const of = (s: State, id: string) => s.enemies.filter((e) => e.archetypeId === id);
const ownedByQueen = (s: State, id: string) => s.enemies.filter((e) => e.archetypeId === id && e.spawnedByEnemyId === queen(s).id);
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
const aimCenter = (shot: Shot, target: Vector2) => toDegrees(Math.atan2(target.y - shot.positionTiles.y, target.x - shot.positionTiles.x));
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
const around = (radius: number, angles: readonly number[]) => angles.map((d) => ({ x: radius * Math.cos((d * Math.PI) / 180), y: radius * Math.sin((d * Math.PI) / 180) }));
const CARDINAL = (r: number) => around(r, [0, 90, 180, 270]);
const DIAGONAL = (r: number) => around(r, [45, 135, 225, 315]);
const CROSS: readonly Vector2[] = [{ x: 0, y: -2 }, { x: 0, y: 2 }, { x: -2, y: 0 }, { x: 2, y: 0 }];
function expectBomb(shot: Shot, v: { id: string; damageHp: number; radiusTiles: number; key: string; seconds: number }) {
  expect(shot.projectileId).toBe(v.id); expect(shot.damageHp).toBe(v.damageHp); expect(shot.lifetimeSeconds).toBeCloseTo(1.6, 12);
  const p = bombOf(CONFIG, v.id);
  expect(p.damageHp).toBe(v.damageHp); expect(p.detonationRadiusTiles).toBe(v.radiusTiles); expect(p.travelSeconds).toBeCloseTo(1.6, 12);
  expect(p.conditions).toEqual([{ key: v.key, seconds: v.seconds }]);
}
test("Phase 1 enters with the folded 4.0 s telegraph and 8.2 s invulnerability, and orbits the centre at 5.5 tiles ccw", () => {
  const state = start(), boss = queen(state);
  expect(boss.phaseIndex).toBe(0); expect(boss.phaseEnteredAtSeconds).toBe(0);
  expect(boss.invulnerableUntilSeconds).toBeCloseTo(8.2, 9);
  expect(boss.attackClocks[0]!.epochSeconds).toBeCloseTo(4.0, 9);
  expect(boss.positionTiles).toEqual(CENTER);
  runTo(state, 4.0);
  expect(boss.positionTiles).toEqual(CENTER);
  runTo(state, 5.0);
  const atFive = { ...boss.positionTiles }, bearingFive = toDegrees(Math.atan2(atFive.y - CENTER.y, atFive.x - CENTER.x));
  expect(Math.hypot(atFive.x - CENTER.x, atFive.y - CENTER.y)).toBeCloseTo(5.5, 6);
  runTo(state, 6.0);
  const atSix = { ...boss.positionTiles }, bearingSix = toDegrees(Math.atan2(atSix.y - CENTER.y, atSix.x - CENTER.x));
  expect(Math.hypot(atSix.x - CENTER.x, atSix.y - CENTER.y)).toBeCloseTo(5.5, 6);
  let delta = bearingSix - bearingFive;
  while (delta > 180) delta -= 360;
  while (delta < -180) delta += 360;
  expect(delta).toBeLessThan(0);
  expect(delta).toBeCloseTo(-87.486, 2);
});
test("the eight phases enter in order at exact thresholds with folded windows, and the fight clears at zero health", () => {
  const state = start();
  const boss = queen(state);
  const fractions = [1, 0.9, 0.75, 0.6, 0.45, 0.25, 0.25, 0.125] as const;
  const telegraphs = [4, 4.6, 2.6, 2.8, 5, 0, 0, 2] as const;
  const invulns = [8.2, null, 4.8, 2.8, 5, 31.4, 5, 2] as const;
  const entries: { index: number; invuln: number; telegraph: number; variant: number | undefined }[] = [];
  const record = (index: number) => {
    const current = queen(state);
    expect(current.phaseIndex).toBe(index);
    expect(current.phaseEnteredAtSeconds).toBeCloseTo(state.elapsedSeconds, 9);
    const expectedInvuln = index === 1 ? (current.variantIndex === 0 ? 6.6 : 6.2) : invulns[index]!;
    const invuln = current.invulnerableUntilSeconds - current.phaseEnteredAtSeconds;
    const telegraph = current.attackClocks[0]!.epochSeconds - current.phaseEnteredAtSeconds;
    expect(invuln).toBeCloseTo(expectedInvuln, 9);
    expect(telegraph).toBeCloseTo(telegraphs[index]!, 9);
    entries.push({ index, invuln, telegraph, variant: current.variantIndex });
  };
  record(0);
  expect(boss.healthHp).toBeCloseTo(MAX_HP * fractions[0]!, 6);
  for (let target = 1; target <= 5; target++) {
    const fraction = fractions[target]!;
    boss.healthHp = MAX_HP * fraction + 0.5;
    tick(state);
    expect(queen(state).phaseIndex).toBe(target - 1);
    boss.healthHp = MAX_HP * fraction;
    tick(state);
    expect(queen(state).phaseIndex).toBe(target);
    record(target);
  }
  expect([0, 1]).toContain(entries[1]!.variant);
  const phaseSixEntry = state.elapsedSeconds;
  runTo(state, phaseSixEntry + 57 / 60);
  expect(queen(state).phaseIndex).toBe(5);
  while (of(state, "killer-bee-nest-blue").length === 0) tick(state);
  expectTime(state.elapsedSeconds, phaseSixEntry + 2.4);
  const hives = [...of(state, "killer-bee-nest-blue"), ...of(state, "killer-bee-nest-red"), ...of(state, "killer-bee-nest-yellow")];
  expect(hives).toHaveLength(3);
  for (const hive of hives) hive.healthHp = hive.maxHealthHp! * 0.9 - 1;
  tick(state);
  expect(of(state, "killer-bee-nest-blue")).toHaveLength(0);
  expect(of(state, "killer-bee-nest-red")).toHaveLength(0);
  const limit = state.elapsedSeconds + 4;
  while (queen(state).phaseIndex === 5 && state.elapsedSeconds < limit) tick(state);
  expect(queen(state).phaseIndex).toBe(6);
  expect(queen(state).healthHp! / MAX_HP).toBeCloseTo(0.25, 9);
  record(6);
  boss.healthHp = MAX_HP * 0.125 + 0.5;
  tick(state);
  expect(queen(state).phaseIndex).toBe(6);
  boss.healthHp = MAX_HP * 0.125;
  tick(state);
  expect(queen(state).phaseIndex).toBe(7);
  record(7);
  expect(entries.map((e) => e.index)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  while (state.elapsedSeconds < queen(state).invulnerableUntilSeconds + 0.05) tick(state);
  const bossNow = queen(state);
  bossNow.healthHp = 1;
  state.player.positionTiles = { x: bossNow.positionTiles.x - 1, y: bossNow.positionTiles.y };
  const finalBlow = tick(state, { ...idle, aimRadians: 0 });
  expect(queen(state).healthHp).toBe(0);
  expect(state.phase).toBe("cleared");
  expect(finalBlow.events).toContainEqual(
    expect.objectContaining({ kind: "enemy-damaged", archetypeId: "killer-bee-queen", killed: true }),
  );
});
test("Phase 6 without falls exits on its 31.4 s timeout into the repeating-0.25 Phase 7 and despawns the hives", () => {
  const state = start(5);
  expect(queen(state).phaseIndex).toBe(5);
  expect(queen(state).healthHp! / MAX_HP).toBeCloseTo(0.25, 9);
  runTo(state, 31.4 - 2 * STEP);
  expect(queen(state).phaseIndex).toBe(5);
  let changedAt = state.elapsedSeconds;
  while (queen(state).phaseIndex === 5 && state.elapsedSeconds < 33) {
    tick(state);
    changedAt = state.elapsedSeconds;
  }
  expect(queen(state).phaseIndex).toBe(6);
  expectTime(changedAt, 31.4);
  const boss = queen(state);
  expect(boss.healthHp! / MAX_HP).toBeCloseTo(0.25, 9);
  expect(boss.invulnerableUntilSeconds - boss.phaseEnteredAtSeconds).toBeCloseTo(5, 9);
  for (const id of ["killer-bee-nest-blue", "killer-bee-nest-red", "killer-bee-nest-yellow"]) {
    expect(of(state, id)).toHaveLength(0);
  }
  for (const id of [
    "adolescent-blue-beehemoth",
    "adolescent-red-beehemoth",
    "adolescent-yellow-beehemoth",
    "killer-bee-nest-corpse-blue",
    "killer-bee-nest-corpse-red",
    "killer-bee-nest-corpse-yellow",
  ]) {
    expect(of(state, id)).toHaveLength(1);
  }
});
test("Phase 1 fires its first volley at 4.0 s: RedBig 6 gap236, YellowSmall 4 gap232, BlueBig 3 gap9 aimed at the player, BlueCross every 0.8 s and WhiteAt every 3.0 s", () => {
  const state = start();
  const rec = createRecorder(state);
  recordFor(state, rec, 10.2);
  for (const shot of [...rec.shards, ...rec.bombs]) expect(shot.time).toBeGreaterThanOrEqual(4.0 - 1e-9);
  const times = [4.0, 6.004, 8.008, 10.012];
  const red = groupsOf(rec.shards.filter((s) => s.projectileId === "red-stinger-large-v1"));
  expect(red).toHaveLength(4);
  red.forEach((group, index) => {
    expectTime(group.time, times[index]!);
    expect(group.shots).toHaveLength(6);
    for (const s of group.shots) expect(s.damageHp).toBe(130);
    expectBearings(bearingsOf(group.shots), spread(aimCenter(group.shots[0]!, PLAYER), 6, 1180));
  });
  const yellow = groupsOf(rec.shards.filter((s) => s.projectileId === "yellow-stinger-small-v1"));
  expect(yellow).toHaveLength(4);
  yellow.forEach((group, index) => {
    expectTime(group.time, times[index]!);
    expect(group.shots).toHaveLength(4);
    for (const s of group.shots) expect(s.damageHp).toBe(100);
    expectBearings(bearingsOf(group.shots), spread(aimCenter(group.shots[0]!, PLAYER), 4, 696));
  });
  const blue = groupsOf(rec.shards.filter((s) => s.projectileId === "blue-stinger-large"));
  expect(blue).toHaveLength(4);
  blue.forEach((group, index) => {
    expectTime(group.time, times[index]!);
    expect(group.shots).toHaveLength(3);
    for (const s of group.shots) expect(s.damageHp).toBe(120);
    expectBearings(bearingsOf(group.shots), spread(aimCenter(group.shots[0]!, PLAYER), 3, 18));
  });
  const blueBombs = groupsOf(rec.bombs.filter((b) => b.projectileId === "blue-bomb"));
  expect(blueBombs).toHaveLength(8);
  blueBombs.forEach((group, index) => {
    expectTime(group.time, 4.0 + index * 0.8);
    expect(group.shots).toHaveLength(4);
    expectOffsets(group.shots, group.shots[0]!.primaryPositionTiles, CROSS);
    for (const bomb of group.shots) {
      expectBomb(bomb, { id: "blue-bomb", damageHp: 80, radiusTiles: 2, key: "quiet", seconds: 1 });
      expect(bomb.velocityTilesPerSecond).toEqual({ x: 0, y: 0 });
      expect(bomb.detonationTargetTiles).toEqual(bomb.positionTiles);
    }
  });
  const white = groupsOf(rec.bombs.filter((b) => b.projectileId === "white-bomb-targeted-v61"));
  expect(white).toHaveLength(3);
  white.forEach((group, index) => {
    expectTime(group.time, 4.0 + index * 3.0);
    expect(group.shots).toHaveLength(1);
    const bomb = group.shots[0]!;
    expectBomb(bomb, { id: "white-bomb-targeted-v61", damageHp: 120, radiusTiles: 3, key: "dazed", seconds: 2 });
    expectPositions([bomb.positionTiles], [bomb.primaryPositionTiles]);
    expectPositions([bomb.detonationTargetTiles!], [PLAYER]);
  });
  expect(projectileOf(CONFIG, "white-bomb-targeted-v61").type).toBe("bomb");
});
test("the sword cannot hurt the Queen until the folded 8.2 s Phase 1 invulnerability ends", () => {
  const state = start();
  const startHealth = queen(state).healthHp!;
  let firstDamageAt: number | null = null;
  while (state.elapsedSeconds + 1e-9 < 8.5) {
    const boss = queen(state);
    state.player.positionTiles = { x: boss.positionTiles.x - 1, y: boss.positionTiles.y };
    const before = boss.healthHp!;
    tick(state, { ...idle, aimRadians: 0 });
    if (state.elapsedSeconds < 8.2 - 1e-9) expect(queen(state).healthHp).toBe(startHealth);
    if (firstDamageAt === null && queen(state).healthHp! < before) firstDamageAt = state.elapsedSeconds;
  }
  expect(firstDamageAt).not.toBeNull();
  expect(firstDamageAt!).toBeGreaterThanOrEqual(8.2 - 1e-9);
  expect(firstDamageAt!).toBeLessThanOrEqual(8.2 + STEP + 1e-9);
  expect(queen(state).healthHp!).toBeLessThan(startHealth);
});
test("Phase 2 selects blue or red 50/50 from one seeded draw and applies the variant's 6.6 or 6.2 s invulnerability", () => {
  const chosen = new Set<number>();
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const state = start(1, seed);
    const boss = queen(state);
    const expectedSeed = nextSeed(seed);
    const expectedVariant = unitFromSeed(expectedSeed) < 0.5 ? 0 : 1;
    expect(boss.phaseIndex).toBe(1);
    expect(boss.variantIndex).toBe(expectedVariant);
    expect(state.randomSeed).toBe(expectedSeed);
    chosen.add(boss.variantIndex!);
    expect(boss.invulnerableUntilSeconds - boss.phaseEnteredAtSeconds).toBeCloseTo(expectedVariant === 0 ? 6.6 : 6.2, 9);
  }
  expect(chosen).toEqual(new Set([0, 1]));
});
test("Phase 2 blue spawns 4 blue fat bees and 3 capped small bees at 4.6 s, breeds small bees every 2 s, replaces a lost fat bee at 9.6 s, and keeps small bees on exit", () => {
  const state = start(1, 1);
  expect(queen(state).variantIndex).toBe(0);
  const bossId = queen(state).id;
  const spawned: { time: number; archetypeId: string; positionTiles: Vector2; primaryPositionTiles: Vector2; owner: number | null }[] = [];
  const seen = new Set(state.enemies.map((e) => e.id));
  let removed = false;
  let sawBefore46 = false;
  while (state.elapsedSeconds + 1e-9 < 9.7) {
    tick(state);
    const primary = queen(state);
    for (const enemy of state.enemies) {
      if (seen.has(enemy.id)) continue;
      seen.add(enemy.id);
      spawned.push({
        time: state.elapsedSeconds,
        archetypeId: enemy.archetypeId,
        positionTiles: { ...enemy.positionTiles },
        primaryPositionTiles: { ...primary.positionTiles },
        owner: enemy.spawnedByEnemyId,
      });
    }
    if (state.elapsedSeconds < 4.6 - 1e-9 && (of(state, "blue-killer-bee").length > 0 || of(state, "small-worker-bee").length > 0)) {
      sawBefore46 = true;
    }
    if (!removed && state.elapsedSeconds >= 4.6 - 1e-9) {
      const firstSmall = state.enemies.find((e) => e.archetypeId === "small-worker-bee" && e.spawnedByEnemyId === bossId)!;
      const firstBlue = state.enemies.find((e) => e.archetypeId === "blue-killer-bee" && e.spawnedByEnemyId === bossId)!;
      state.enemies = state.enemies.filter((e) => e !== firstSmall && e !== firstBlue);
      removed = true;
    }
  }
  expect(sawBefore46).toBe(false);
  expect(spawned.every((e) => e.archetypeId !== "red-killer-bee" && e.owner === bossId)).toBe(true);
  const blue = spawned.filter((e) => e.archetypeId === "blue-killer-bee");
  const small = spawned.filter((e) => e.archetypeId === "small-worker-bee");
  expect(blue).toHaveLength(5);
  expect(small).toHaveLength(4);
  for (const entry of [...blue.slice(0, 4), ...small.slice(0, 3)]) {
    expectTime(entry.time, 4.6);
    expectPositions([entry.positionTiles], [entry.primaryPositionTiles]);
  }
  expectTime(small[3]!.time, 6.6);
  expectPositions([small[3]!.positionTiles], [small[3]!.primaryPositionTiles]);
  expectTime(blue[4]!.time, 9.6);
  expectPositions([blue[4]!.positionTiles], [blue[4]!.primaryPositionTiles]);
  expect(ownedByQueen(state, "blue-killer-bee")).toHaveLength(4);
  expect(ownedByQueen(state, "small-worker-bee")).toHaveLength(3);
  expect(of(state, "red-killer-bee")).toHaveLength(0);
  const smallIds = ownedByQueen(state, "small-worker-bee").map((e) => e.id);
  queen(state).healthHp = MAX_HP * 0.75;
  tick(state);
  expect(queen(state).phaseIndex).toBe(2);
  expect(ownedByQueen(state, "blue-killer-bee")).toHaveLength(0);
  expect(ownedByQueen(state, "small-worker-bee").map((e) => e.id)).toEqual(smallIds);
});
test("Phase 2 blue fires the 9-shot aimed fan every 1 s, the 8 fixed small fans every 0.2 s slot, the stasis fan every 0.8 s and BlueCross every 0.8 s", () => {
  const state = start(1, 1);
  const rec = createRecorder(state);
  recordFor(state, rec, 8.15);
  expect(queen(state).variantIndex).toBe(0);
  for (const shot of [...rec.shards, ...rec.bombs]) expect(shot.time).toBeGreaterThanOrEqual(4.6 - 1e-9);
  const aimed = groupsOf(rec.shards.filter((s) => s.projectileId === "blue-stinger-large"));
  expect(aimed).toHaveLength(4);
  aimed.forEach((group, index) => {
    expectTime(group.time, 4.6 + index);
    expect(group.shots).toHaveLength(9);
    expectBearings(bearingsOf(group.shots), spread(aimCenter(group.shots[0]!, PLAYER), 9, 1024));
  });
  const small = groupsOf(rec.shards.filter((s) => s.projectileId === "blue-stinger-small-v1"));
  expect(small).toHaveLength(9);
  small.forEach((group, index) => {
    expectTime(group.time, 6.4 + index * 0.2);
    expect(group.shots).toHaveLength(3);
    expectBearings(bearingsOf(group.shots), spread(360 - 15 * (index % 8), 3, 240));
  });
  const stasis = groupsOf(rec.shards.filter((s) => s.projectileId === "blue-ball-v1"));
  expect(stasis).toHaveLength(3);
  stasis.forEach((group, index) => {
    expectTime(group.time, 6.4 + index * 0.8);
    expect(group.shots).toHaveLength(12);
    expectBearings(bearingsOf(group.shots), spread(435, 12, 330));
  });
  const bombs = groupsOf(rec.bombs.filter((b) => b.projectileId === "blue-bomb"));
  expect(bombs).toHaveLength(5);
  bombs.forEach((group, index) => {
    expectTime(group.time, 4.6 + index * 0.8);
    expect(group.shots).toHaveLength(4);
    expectOffsets(group.shots, group.shots[0]!.primaryPositionTiles, CROSS);
    for (const bomb of group.shots) {
      expectBomb(bomb, { id: "blue-bomb", damageHp: 80, radiusTiles: 2, key: "quiet", seconds: 1 });
      expect(bomb.detonationTargetTiles).toEqual(bomb.positionTiles);
    }
  });
});
test("Phase 2 red spawns 4 red fat bees at 4.6 s and fires aimed 12-shot small and 5-shot large fans with RedCross every 0.8 s", () => {
  const state = start(1, 4);
  expect(queen(state).variantIndex).toBe(1);
  expect(queen(state).invulnerableUntilSeconds - queen(state).phaseEnteredAtSeconds).toBeCloseTo(6.2, 9);
  const rec = createRecorder(state);
  let redFatTime: number | null = null;
  while (state.elapsedSeconds + 1e-9 < 6.3) {
    advanceSimulation(state, STEP, idle);
    rec.observe();
    if (redFatTime === null && of(state, "red-killer-bee").length > 0) {
      redFatTime = state.elapsedSeconds;
      expect(of(state, "red-killer-bee")).toHaveLength(4);
      expect(of(state, "blue-killer-bee")).toHaveLength(0);
    }
  }
  expect(redFatTime).not.toBeNull();
  expectTime(redFatTime!, 4.6);
  const small = groupsOf(rec.shards.filter((s) => s.projectileId === "red-stinger-small"));
  expect(small).toHaveLength(1);
  expectTime(small[0]!.time, 5.6);
  expect(small[0]!.shots).toHaveLength(12);
  expectBearings(bearingsOf(small[0]!.shots), spread(aimCenter(small[0]!.shots[0]!, PLAYER), 12, 2618));
  const large = groupsOf(rec.shards.filter((s) => s.projectileId === "red-stinger-large-v1"));
  expect(large).toHaveLength(1);
  expectTime(large[0]!.time, 5.6);
  expect(large[0]!.shots).toHaveLength(5);
  expectBearings(bearingsOf(large[0]!.shots), spread(aimCenter(large[0]!.shots[0]!, PLAYER), 5, 496));
  const bombs = groupsOf(rec.bombs.filter((b) => b.projectileId === "red-bomb-unstable-v61"));
  expect(bombs).toHaveLength(3);
  bombs.forEach((group, index) => {
    expectTime(group.time, 4.6 + index * 0.8);
    expect(group.shots).toHaveLength(4);
    expectOffsets(group.shots, group.shots[0]!.primaryPositionTiles, CROSS);
    for (const bomb of group.shots) {
      expectBomb(bomb, { id: "red-bomb-unstable-v61", damageHp: 80, radiusTiles: 2, key: "unstable", seconds: 1 });
      expect(bomb.detonationTargetTiles).toEqual(bomb.positionTiles);
    }
  });
});
test("Phase 3 fires the 0.4 s blue-ball double fans (skipping the second fan when n mod 4 == 2), the red spinning fan, aimed yellow/bee volleys and the RedGlaive wave", () => {
  const state = start(2);
  const rec = createRecorder(state);
  recordFor(state, rec, 6.85);
  for (const shot of [...rec.shards, ...rec.bombs]) expect(shot.time).toBeGreaterThanOrEqual(2.6 - 1e-9);
  const glaive = groupsOf(rec.shards.filter((s) => s.projectileId === "red-glaive-v1"));
  expect(glaive).toHaveLength(1);
  expectTime(glaive[0]!.time, 2.6);
  expect(glaive[0]!.shots).toHaveLength(60);
  expectBearings(bearingsOf(glaive[0]!.shots), spread(447, 60, 354));
  const blueFans = groupsOf(rec.shards.filter((s) => s.projectileId === "blue-ball-v2"));
  expect(blueFans).toHaveLength(9);
  blueFans.forEach((group, n) => {
    expectTime(group.time, 3.6 + n * 0.4);
    const expected = spread(360 + 15 * n, 3, 240);
    if (n % 4 !== 2) expected.push(...spread(420 - 15 * n, 3, 240));
    expect(group.shots, `n=${n}`).toHaveLength(n % 4 === 2 ? 3 : 6);
    expectBearings(bearingsOf(group.shots), expected);
  });
  const redBalls = groupsOf(rec.shards.filter((s) => s.projectileId === "red-ball"));
  expect(redBalls).toHaveLength(9);
  redBalls.forEach((group, n) => {
    expectTime(group.time, 3.6 + n * 0.4);
    expect(group.shots).toHaveLength(2);
    expectBearings(bearingsOf(group.shots), spread(360 + 11 * n, 2, 180));
  });
  const yellowBalls = groupsOf(rec.shards.filter((s) => s.projectileId === "yellow-ball-v1"));
  expect(yellowBalls).toHaveLength(2);
  yellowBalls.forEach((group, index) => {
    expectTime(group.time, 3.6 + index * 2.5);
    expect(group.shots).toHaveLength(9);
    expectBearings(bearingsOf(group.shots), spread(aimCenter(group.shots[0]!, PLAYER), 9, 320));
  });
  const beeShots = groupsOf(rec.shards.filter((s) => s.projectileId === "bee-shot"));
  expect(beeShots).toHaveLength(2);
  beeShots.forEach((group, index) => {
    expectTime(group.time, 3.6 + index * 3.0);
    expect(group.shots).toHaveLength(11);
    for (const s of group.shots) expect(s.damageHp).toBe(80);
    expectBearings(bearingsOf(group.shots), spread(aimCenter(group.shots[0]!, PLAYER), 11, 920));
  });
});
test("Phase 3 WhiteCompass fires cardinal at 3.6 s then diagonal at 6.8 s with four 5.5-tile bombs that detonate 1.6 s later", () => {
  const state = start(2);
  const rec = createRecorder(state);
  const detonations: { time: number; projectileId: string; positionTiles: Vector2; radiusTiles: number }[] = [];
  while (state.elapsedSeconds + 1e-9 < 8.45) {
    const result = advanceSimulation(state, STEP, idle);
    rec.observe();
    for (const d of result.detonations) detonations.push({ time: state.elapsedSeconds, projectileId: d.projectileId, positionTiles: { ...d.positionTiles }, radiusTiles: d.radiusTiles });
  }
  const groups = groupsOf(rec.bombs.filter((b) => b.projectileId === "white-bomb-v3"));
  expect(groups).toHaveLength(2);
  const offsets = [CARDINAL(5.5), DIAGONAL(5.5)];
  groups.forEach((group, index) => {
    expectTime(group.time, index === 0 ? 3.6 : 6.8);
    expect(group.shots).toHaveLength(4);
    expectPositions(group.shots.map((b) => b.primaryPositionTiles), group.shots.map(() => CENTER));
    expectOffsets(group.shots, CENTER, offsets[index]!);
    for (const bomb of group.shots) {
      expectBomb(bomb, { id: "white-bomb-v3", damageHp: 100, radiusTiles: 2.5, key: "dazed", seconds: 2 });
      expect(bomb.velocityTilesPerSecond).toEqual({ x: 0, y: 0 });
    }
  });
  const white = detonations.filter((d) => d.projectileId === "white-bomb-v3");
  const byTime = new Map<number, typeof white>();
  for (const d of white) {
    const key = Math.round(d.time * 1e6);
    byTime.set(key, [...(byTime.get(key) ?? []), d]);
  }
  expect(byTime.size).toBe(2);
  [...byTime.values()].forEach((group, index) => {
    expectTime(group[0]!.time, index === 0 ? 5.2 : 8.4);
    expect(group).toHaveLength(4);
    for (const d of group) expect(d.radiusTiles).toBe(2.5);
    expectPositions(group.map((d) => d.positionTiles), offsets[index]!.map((o) => ({ x: CENTER.x + o.x, y: CENTER.y + o.y })));
  });
});
test("Phase 4 fires three 20-shot glaive fans every 1.4 s with -45 degree bursts and WhiteCompass cardinal at 2.8 s then diagonal at 6.0 s", () => {
  const state = start(3);
  const rec = createRecorder(state);
  recordFor(state, rec, 6.1);
  for (const fan of [
    { id: "yellow-glaive-v1", initial: 271, damage: 70 },
    { id: "red-glaive-v2", initial: 294, damage: 90 },
    { id: "blue-glaive-v1", initial: 316, damage: 80 },
  ]) {
    const groups = groupsOf(rec.shards.filter((s) => s.projectileId === fan.id));
    expect(groups).toHaveLength(3);
    groups.forEach((group, burst) => {
      expectTime(group.time, 2.8 + burst * 1.4);
      expect(group.shots).toHaveLength(20);
      for (const s of group.shots) expect(s.damageHp).toBe(fan.damage);
      expectBearings(bearingsOf(group.shots), spread(fan.initial - 45 * burst, 20, 1672));
    });
  }
  const groups = groupsOf(rec.bombs.filter((b) => b.projectileId === "white-bomb-v3"));
  expect(groups).toHaveLength(2);
  expectTime(groups[0]!.time, 2.8);
  expectTime(groups[1]!.time, 6.0);
  expect(groups[0]!.shots).toHaveLength(4);
  expect(groups[1]!.shots).toHaveLength(4);
  expectPositions(groups[0]!.shots.map((b) => b.primaryPositionTiles), groups[0]!.shots.map(() => CENTER));
  expectOffsets(groups[0]!.shots, CENTER, CARDINAL(5.5));
  expect(
    Math.hypot(groups[1]!.shots[0]!.primaryPositionTiles.x - CENTER.x, groups[1]!.shots[0]!.primaryPositionTiles.y - CENTER.y),
  ).toBeGreaterThan(0.1);
  expectOffsets(groups[1]!.shots, CENTER, DIAGONAL(5.5));
  for (const group of groups) {
    for (const bomb of group.shots) expectBomb(bomb, { id: "white-bomb-v3", damageHp: 100, radiusTiles: 2.5, key: "dazed", seconds: 2 });
  }
});
test("entering Phase 4 from Phase 3 around 139 s holds the King in place for the 2.8 s ToFour shift and then orbits", () => {
  const state = start(2);
  const boss = queen(state);
  runTo(state, 139);
  boss.healthHp = MAX_HP * 0.6;
  tick(state);
  expect(queen(state).phaseIndex).toBe(3);
  const enteredAt = queen(state).phaseEnteredAtSeconds;
  expect(enteredAt).toBeCloseTo(139, 1);
  expect(queen(state).positionTiles).toEqual(CENTER);
  runTo(state, enteredAt + 2.8);
  expect(queen(state).positionTiles).toEqual(CENTER);
  tick(state);
  expect(queen(state).positionTiles).not.toEqual(CENTER);
  runTo(state, enteredAt + 4.0);
  const atFour = queen(state).positionTiles;
  expect(Math.hypot(atFour.x - CENTER.x, atFour.y - CENTER.y)).toBeCloseTo(0.8, 6);
});

test("entering Phase 5 from Phase 4 homes the King to the arena centre and tosses the seeded cross around Home", () => {
  const state = start(3);
  runTo(state, 4.2);
  const boss = queen(state);
  expect(Math.hypot(boss.positionTiles.x - CENTER.x, boss.positionTiles.y - CENTER.y)).toBeGreaterThan(0.5);
  boss.healthHp = MAX_HP * 0.45;
  tick(state);
  expect(queen(state).phaseIndex).toBe(4);
  const enteredAt = queen(state).phaseEnteredAtSeconds;
  expect(Math.hypot(queen(state).positionTiles.x - CENTER.x, queen(state).positionTiles.y - CENTER.y)).toBeGreaterThan(0.5);
  let cursor = state.randomSeed;
  const radii: Record<string, number[]> = {};
  for (const id of ["yellow-killer-bee", "red-killer-bee", "blue-killer-bee"]) {
    radii[id] = Array.from({ length: 4 }, () => {
      cursor = nextSeed(cursor);
      return 0.7 + 2 * unitFromSeed(cursor);
    });
    for (const radius of radii[id]!) {
      expect(radius).toBeGreaterThanOrEqual(0.7);
      expect(radius).toBeLessThan(2.7);
    }
  }
  const directions: readonly Vector2[] = [{ x: -1, y: 0 }, { x: 0, y: -1 }, { x: 0, y: 1 }, { x: 1, y: 0 }];
  const spawns: { time: number; archetypeId: string; positionTiles: Vector2; queenPositionTiles: Vector2 }[] = [];
  const seen = new Set(state.enemies.map((e) => e.id));
  let reachedCentreAt: number | null = null;
  while (state.elapsedSeconds + 1e-9 < enteredAt + 6.3) {
    tick(state);
    const primary = queen(state);
    if (reachedCentreAt === null && Math.hypot(primary.positionTiles.x - CENTER.x, primary.positionTiles.y - CENTER.y) < 1e-9) {
      reachedCentreAt = state.elapsedSeconds;
    }
    for (const enemy of state.enemies) {
      if (seen.has(enemy.id)) continue;
      seen.add(enemy.id);
      spawns.push({
        time: state.elapsedSeconds,
        archetypeId: enemy.archetypeId,
        positionTiles: { ...enemy.positionTiles },
        queenPositionTiles: { ...primary.positionTiles },
      });
    }
  }
  expect(cursor).toBe(state.randomSeed);
  expect(reachedCentreAt).not.toBeNull();
  expect(reachedCentreAt!).toBeLessThan(enteredAt + 1);
  expect(Math.hypot(queen(state).positionTiles.x - CENTER.x, queen(state).positionTiles.y - CENTER.y)).toBeLessThan(1e-9);
  expect(spawns).toHaveLength(12);
  const times: Record<string, number> = { "yellow-killer-bee": 5.0, "red-killer-bee": 5.6, "blue-killer-bee": 6.2 };
  for (const colour of ["yellow", "red", "blue"] as const) {
    const id = `${colour}-killer-bee`;
    const entries = spawns.filter((e) => e.archetypeId === id);
    expect(entries).toHaveLength(4);
    entries.forEach((entry, index) => {
      expectTime(entry.time, enteredAt + times[id]!);
      expect(Math.hypot(entry.queenPositionTiles.x - CENTER.x, entry.queenPositionTiles.y - CENTER.y)).toBeLessThan(1e-9);
      const direction = directions[index]!;
      const radius = radii[id]![index]!;
      expectPositions([entry.positionTiles], [{ x: CENTER.x + direction.x * radius, y: CENTER.y + direction.y * radius }]);
      // Exact cardinal offsets from Home: one axis is unchanged and the other is +/- the radius.
      if (direction.x === 0) expect(entry.positionTiles.x).toBeCloseTo(CENTER.x, 9);
      else expect(entry.positionTiles.y).toBeCloseTo(CENTER.y, 9);
      expect(Math.abs(entry.positionTiles.x - CENTER.x) + Math.abs(entry.positionTiles.y - CENTER.y)).toBeCloseTo(radius, 9);
    });
  }
});

test("Phase 5 fires its one-shot 15-shot RedGlaive fan at 5.0 s, the 16-step red-ball triangle sweep, aimed hive spiral and red big volleys", () => {
  const state = start(4);
  const rec = createRecorder(state);
  recordFor(state, rec, 9.35);
  for (const shot of rec.shards) expect(shot.time).toBeGreaterThanOrEqual(5.0 - 1e-9);
  const entry = groupsOf(rec.shards.filter((s) => s.projectileId === "red-glaive-v2"));
  expect(entry).toHaveLength(1);
  expectTime(entry[0]!.time, 5.0);
  expect(entry[0]!.shots).toHaveLength(15);
  expectBearings(bearingsOf(entry[0]!.shots), spread(360, 15, 336));
  const offsets = [0, 1, 2, 3, 4, 5, 6, 7, 8, 7, 6, 5, 4, 3, 2, 1];
  const triangles = groupsOf(rec.shards.filter((s) => s.projectileId === "red-ball"));
  expect(triangles).toHaveLength(16);
  triangles.forEach((group, index) => {
    expectTime(group.time, 6.26 + index * 0.2);
    expect(group.shots).toHaveLength(4);
    expectBearings(bearingsOf(group.shots), spread(315 + 8 * offsets[index]!, 4, 270));
  });
  const spirals = groupsOf(rec.shards.filter((s) => s.projectileId === "hive-spiral-shot-v1"));
  expect(spirals).toHaveLength(2);
  spirals.forEach((group, index) => {
    expectTime(group.time, 6.26 + index * 3.0);
    expect(group.shots).toHaveLength(7);
    expectBearings(bearingsOf(group.shots), spread(aimCenter(group.shots[0]!, PLAYER), 7, 732));
  });
  const big = groupsOf(rec.shards.filter((s) => s.projectileId === "red-stinger-large-v1"));
  expect(big).toHaveLength(1);
  expectTime(big[0]!.time, 6.26);
  expect(big[0]!.shots).toHaveLength(6);
  expectBearings(bearingsOf(big[0]!.shots), spread(aimCenter(big[0]!.shots[0]!, PLAYER), 6, 1150));
});
test("Phase 5 ToFive tosses four yellow, red and blue fat bees at 5.0, 5.6 and 6.2 s on the seeded cross, and they persist into Phase 6", () => {
  const state = start(4);
  let cursor = state.randomSeed;
  const radii: Record<string, number[]> = {};
  for (const id of ["yellow-killer-bee", "red-killer-bee", "blue-killer-bee"]) {
    radii[id] = Array.from({ length: 4 }, () => {
      cursor = nextSeed(cursor);
      return 0.7 + 2 * unitFromSeed(cursor);
    });
    for (const radius of radii[id]!) {
      expect(radius).toBeGreaterThanOrEqual(0.7);
      expect(radius).toBeLessThan(2.7);
    }
  }
  const directions: readonly Vector2[] = [{ x: -1, y: 0 }, { x: 0, y: -1 }, { x: 0, y: 1 }, { x: 1, y: 0 }];
  const spawns: { time: number; archetypeId: string; positionTiles: Vector2; primary: Vector2; owner: number | null }[] = [];
  const seen = new Set(state.enemies.map((e) => e.id));
  while (state.elapsedSeconds + 1e-9 < 6.3) {
    tick(state);
    const primary = queen(state);
    for (const enemy of state.enemies) {
      if (seen.has(enemy.id)) continue;
      seen.add(enemy.id);
      spawns.push({ time: state.elapsedSeconds, archetypeId: enemy.archetypeId, positionTiles: { ...enemy.positionTiles }, primary: { ...primary.positionTiles }, owner: enemy.spawnedByEnemyId });
    }
  }
  expect(cursor).toBe(state.randomSeed);
  expect(spawns).toHaveLength(12);
  const times: Record<string, number> = { "yellow-killer-bee": 5.0, "red-killer-bee": 5.6, "blue-killer-bee": 6.2 };
  for (const colour of ["yellow", "red", "blue"] as const) {
    const id = `${colour}-killer-bee`;
    const entries = spawns.filter((e) => e.archetypeId === id);
    expect(entries).toHaveLength(4);
    entries.forEach((entry, index) => {
      expectTime(entry.time, times[id]!);
      expect(entry.owner).toBe(queen(state).id);
      const direction = directions[index]!;
      const radius = radii[id]![index]!;
      expectPositions([entry.positionTiles], [{ x: entry.primary.x + direction.x * radius, y: entry.primary.y + direction.y * radius }]);
    });
  }
  const ids = state.enemies.filter((e) => e.archetypeId.endsWith("-killer-bee")).map((e) => e.id);
  queen(state).healthHp = MAX_HP * 0.25;
  tick(state);
  expect(queen(state).phaseIndex).toBe(5);
  for (const colour of ["yellow", "red", "blue"] as const) expect(of(state, `${colour}-killer-bee`)).toHaveLength(4);
  expect(state.enemies.filter((e) => e.archetypeId.endsWith("-killer-bee")).map((e) => e.id)).toEqual(ids);
});
test("Phase 6 hives spawn at 2.4 s on the three offsets, shoot six 300-degree fans from 3.0 s every 0.4 s, and breed one capped worker every 2 s", () => {
  const state = start(5);
  const rec = createRecorder(state);
  const offsets: Record<string, Vector2> = { blue: { x: 7.492, y: 0.353 }, red: { x: -3.6, y: 6.58 }, yellow: { x: -4.14, y: -6.264 } };
  const hiveIds: Record<string, number> = {};
  const hivePos: Record<string, Vector2> = {};
  const workers: { time: number; hiveId: number; positionTiles: Vector2 }[] = [];
  const seen = new Set(state.enemies.map((e) => e.id));
  let hiveSpawnTime: number | null = null;
  let removedBlue = false;
  while (state.elapsedSeconds + 1e-9 < 7.9) {
    advanceSimulation(state, STEP, idle);
    rec.observe();
    for (const colour of ["blue", "red", "yellow"] as const) {
      if (hiveIds[colour] !== undefined) continue;
      const hive = of(state, `killer-bee-nest-${colour}`)[0];
      if (hive === undefined) continue;
      hiveIds[colour] = hive.id;
      hivePos[colour] = { ...hive.positionTiles };
      hiveSpawnTime ??= state.elapsedSeconds;
    }
    for (const enemy of state.enemies) {
      if (seen.has(enemy.id)) continue;
      seen.add(enemy.id);
      if (enemy.archetypeId === "small-worker-bee" && enemy.spawnedByEnemyId !== null) {
        workers.push({ time: state.elapsedSeconds, hiveId: enemy.spawnedByEnemyId, positionTiles: { ...enemy.positionTiles } });
      }
    }
    if (!removedBlue && hiveIds.blue !== undefined) {
      const w = state.enemies.find((e) => e.archetypeId === "small-worker-bee" && e.spawnedByEnemyId === hiveIds.blue);
      if (w !== undefined) {
        state.enemies = state.enemies.filter((e) => e !== w);
        removedBlue = true;
      }
    }
  }
  expect(hiveSpawnTime).not.toBeNull();
  expectTime(hiveSpawnTime!, 2.4);
  for (const colour of ["blue", "red", "yellow"] as const) {
    const hives = of(state, `killer-bee-nest-${colour}`);
    expect(hives).toHaveLength(1);
    const hive = hives[0]!;
    expect(hive.maxHealthHp).toBe(400000);
    expect(hive.healthHp).toBe(400000);
    expect(hive.spawnedByEnemyId).toBe(queen(state).id);
    expect(hive.positionTiles.x).toBeCloseTo(CENTER.x + offsets[colour]!.x, 9);
    expect(hive.positionTiles.y).toBeCloseTo(CENTER.y + offsets[colour]!.y, 9);
    expect(hive.invulnerableUntilSeconds - hive.phaseEnteredAtSeconds).toBeCloseTo(5.2, 9);
  }
  const shots = [
    { id: "nest-hive-range-shot-blue", damage: 120 },
    { id: "nest-hive-spiral-shot-red", damage: 100 },
    { id: "nest-hive-shot-yellow", damage: 120 },
  ] as const;
  const centres = [390, 380, 370, 360, 350, 340, 390];
  for (const spec of shots) {
    const groups = groupsOf(rec.shards.filter((s) => s.projectileId === spec.id));
    expect(groups).toHaveLength(7);
    groups.forEach((group, index) => {
      expectTime(group.time, 5.4 + index * 0.4);
      expect(group.shots).toHaveLength(6);
      for (const s of group.shots) expect(s.damageHp).toBe(spec.damage);
      expectBearings(bearingsOf(group.shots), spread(centres[index]!, 6, 300));
    });
  }
  for (const colour of ["red", "yellow"] as const) {
    const entries = workers.filter((w) => w.hiveId === hiveIds[colour]);
    expect(entries).toHaveLength(1);
    expectTime(entries[0]!.time, 2.4 + STEP);
    expectPositions([entries[0]!.positionTiles], [hivePos[colour]!]);
  }
  const blueWorkers = workers.filter((w) => w.hiveId === hiveIds.blue);
  expect(blueWorkers).toHaveLength(2);
  expectTime(blueWorkers[0]!.time, 2.4 + STEP);
  expectPositions([blueWorkers[0]!.positionTiles], [hivePos.blue!]);
  expectTime(blueWorkers[1]!.time, 4.4);
  expectPositions([blueWorkers[1]!.positionTiles], [hivePos.blue!]);
  for (const colour of ["blue", "red", "yellow"] as const) {
    expect(state.enemies.filter((e) => e.archetypeId === "small-worker-bee" && e.spawnedByEnemyId === hiveIds[colour])).toHaveLength(1);
  }
});
test("a hive takes no sword damage during its 5.2 s invulnerability and is hurt after", () => {
  const state = start(5);
  const blue = { x: CENTER.x + 7.492, y: CENTER.y + 0.353 };
  state.player.positionTiles = { x: blue.x - 1, y: blue.y };
  let firstDamageAt: number | null = null;
  while (state.elapsedSeconds + 1e-9 < 7.8) {
    advanceSimulation(state, STEP, { ...idle, aimRadians: 0 });
    const hive = of(state, "killer-bee-nest-blue")[0];
    if (hive === undefined) continue;
    if (state.elapsedSeconds < 7.6 - 1e-9) expect(hive.healthHp).toBe(400000);
    if (firstDamageAt === null && hive.healthHp! < 400000) firstDamageAt = state.elapsedSeconds;
  }
  expect(firstDamageAt).not.toBeNull();
  expect(firstDamageAt!).toBeGreaterThanOrEqual(7.6 - 1e-9);
  expect(firstDamageAt!).toBeLessThanOrEqual(7.6 + STEP + 1e-9);
  expect(of(state, "killer-bee-nest-blue")[0]!.healthHp!).toBeLessThan(400000);
});
test("a hive falls and retires at 90% HP; the second fall arms the 2.4 s exit into Phase 7", () => {
  const state = start(5);
  runTo(state, 2.5);
  const blue = of(state, "killer-bee-nest-blue")[0]!;
  const red = of(state, "killer-bee-nest-red")[0]!;
  blue.healthHp = blue.maxHealthHp! * 0.9 + 1;
  tick(state);
  expect(of(state, "killer-bee-nest-blue")).toHaveLength(1);
  blue.healthHp = blue.maxHealthHp! * 0.9 - 1;
  tick(state);
  expect(of(state, "killer-bee-nest-blue")).toHaveLength(0);
  expect(of(state, "killer-bee-nest-corpse-blue")).toHaveLength(0);
  expect(queen(state).phaseIndex).toBe(5);
  const firstFall = state.elapsedSeconds;
  runTo(state, firstFall + 2.6);
  expect(queen(state).phaseIndex).toBe(5);
  expect(of(state, "killer-bee-nest-red")).toHaveLength(1);
  expect(of(state, "killer-bee-nest-yellow")).toHaveLength(1);
  red.healthHp = red.maxHealthHp! * 0.9 - 1;
  tick(state);
  const secondFall = state.elapsedSeconds;
  expect(of(state, "killer-bee-nest-red")).toHaveLength(0);
  expect(queen(state).phaseIndex).toBe(5);
  const limit = secondFall + 4;
  while (queen(state).phaseIndex === 5 && state.elapsedSeconds < limit) tick(state);
  expect(queen(state).phaseIndex).toBe(6);
  expect(state.elapsedSeconds - secondFall).toBeGreaterThanOrEqual(2.4 - 1e-9);
  expect(state.elapsedSeconds - secondFall).toBeLessThanOrEqual(2.4 + STEP + 1e-6);
  for (const id of ["killer-bee-nest-blue", "killer-bee-nest-red", "killer-bee-nest-yellow"]) expect(of(state, id)).toHaveLength(0);
});
test("Phase 6 early cadences fire 1..9-shot two-arm fans at 3.8..5.6 s once, and only the 10-shot late ring repeats from 5.8 s every 0.2 s past 12 s", () => {
  const state = start(5);
  const rec = createRecorder(state);
  recordFor(state, rec, 12.05);
  const groups = groupsOf(rec.shards.filter((s) => s.projectileId === "red-stinger-small"));
  expect(groups).toHaveLength(10 + 32);
  const earlyTimes = [3.8, 4.0, 4.2, 4.4, 4.6, 4.8, 5.0, 5.2, 5.4, 5.6];
  const earlyCounts = [1, 1, 3, 3, 5, 5, 7, 7, 9, 9];
  const earlyCentres = [270, 270, 280, 280, 290, 290, 300, 300, 310, 310];
  groups.slice(0, 10).forEach((group, index) => {
    expectTime(group.time, earlyTimes[index]!);
    const count = earlyCounts[index]!;
    const centre = earlyCentres[index]!;
    expect(group.shots).toHaveLength(2 * count);
    expectBearings(bearingsOf(group.shots), [...spread(centre, count, 10 * (count - 1)), ...spread(centre + 180, count, 10 * (count - 1))]);
  });
  groups.slice(10).forEach((group, index) => {
    expectTime(group.time, 5.8 + index * 0.2);
    expect(group.shots).toHaveLength(20);
    expectBearings(bearingsOf(group.shots), [...spread(323 + 8 * index, 10, 90), ...spread(323 + 8 * index + 180, 10, 90)]);
  });
  // The would-be 5.8 s repeat times of the early bursts add no 22/38-shot volleys.
  for (const time of [9.6, 9.8, 11.2]) {
    const group = groups.find((entry) => Math.abs(entry.time - time) < STEP / 2)!;
    expect(group.shots).toHaveLength(20);
  }
});
test("Phase 7 spawns the nominal three Beehemoths and three corpses at the hive offsets; they hold for 3.4 s hatching and orbit the King at radius 4", () => {
  const state = start(6);
  const boss = queen(state);
  const offsets: Record<string, Vector2> = { blue: { x: 7.492, y: 0.353 }, red: { x: -3.6, y: 6.58 }, yellow: { x: -4.14, y: -6.264 } };
  expect(boss.phaseIndex).toBe(6);
  for (const colour of ["blue", "red", "yellow"] as const) {
    const bee = of(state, `adolescent-${colour}-beehemoth`)[0]!;
    const corpse = of(state, `killer-bee-nest-corpse-${colour}`)[0]!;
    expect(bee.spawnedByEnemyId).toBe(boss.id);
    expect(corpse.spawnedByEnemyId).toBe(boss.id);
    expect(bee.despawnOnExit).toBe(false);
    expect(corpse.despawnOnExit).toBe(false);
    expect(bee.healthHp).toBe(20000);
    expect(bee.maxHealthHp).toBe(20000);
    expect(corpse.healthHp).toBeNull();
    expect(corpse.maxHealthHp).toBeNull();
    for (const enemy of [bee, corpse]) {
      expect(enemy.positionTiles.x).toBeCloseTo(CENTER.x + offsets[colour]!.x, 9);
      expect(enemy.positionTiles.y).toBeCloseTo(CENTER.y + offsets[colour]!.y, 9);
    }
    expect(bee.invulnerableUntilSeconds - bee.phaseEnteredAtSeconds).toBeCloseTo(3.4, 9);
  }
  const blue = of(state, "adolescent-blue-beehemoth")[0]!;
  const spawnPoint = { ...blue.positionTiles };
  state.player.positionTiles = { x: spawnPoint.x - 2.5, y: spawnPoint.y };
  let firstDamageAt: number | null = null;
  let firstMoveAt: number | null = null;
  let previous = { ...spawnPoint };
  let maxStep = 0;
  for (let i = 0; i < Math.round(9 / STEP); i++) {
    advanceSimulation(state, STEP, { ...idle, aimRadians: 0 });
    if (state.elapsedSeconds < 3.4 - 1e-9) {
      expect(blue.healthHp).toBe(20000);
      expect(blue.positionTiles).toEqual(spawnPoint);
    }
    if (firstDamageAt === null && blue.healthHp! < 20000) firstDamageAt = state.elapsedSeconds;
    if (firstMoveAt === null && (blue.positionTiles.x !== spawnPoint.x || blue.positionTiles.y !== spawnPoint.y)) firstMoveAt = state.elapsedSeconds;
    const step = Math.hypot(blue.positionTiles.x - previous.x, blue.positionTiles.y - previous.y);
    expect(step).toBeLessThanOrEqual(3.4 * STEP + 1e-9);
    maxStep = Math.max(maxStep, step);
    previous = { ...blue.positionTiles };
  }
  expect(firstDamageAt!).toBeGreaterThanOrEqual(3.4 - 1e-9);
  expect(firstDamageAt!).toBeLessThanOrEqual(3.4 + STEP + 1e-9);
  expect(firstMoveAt!).toBeGreaterThan(3.4 - 1e-9);
  expect(firstMoveAt!).toBeLessThanOrEqual(3.4 + STEP + 1e-9);
  expect(maxStep).toBeCloseTo(3.4 * STEP, 9);
  const bossPos = queen(state).positionTiles;
  for (const colour of ["blue", "red", "yellow"] as const) {
    const bee = of(state, `adolescent-${colour}-beehemoth`)[0]!;
    const distance = Math.hypot(bee.positionTiles.x - bossPos.x, bee.positionTiles.y - bossPos.y);
    expect(Math.abs(distance - 4), `${colour} orbit distance ${distance}`).toBeLessThan(0.05);
  }
});
test("each Beehemoth fires its 2-shot slot-0 fan every 2.2 s from 3.6 s and its 3-shot slot-1 fan every 2.0 s from 4.4 s", () => {
  const state = start(6);
  const rec = createRecorder(state);
  recordFor(state, rec, 6.5);
  for (const spec of [
    { slot0: "beehemoth-yellow-stinger-large", slot1: "beehemoth-yellow-glaive" },
    { slot0: "beehemoth-red-stinger-large", slot1: "beehemoth-red-ball" },
    { slot0: "beehemoth-blue-stinger-large", slot1: "beehemoth-blue-glaive" },
  ]) {
    const g0 = groupsOf(rec.shards.filter((s) => s.projectileId === spec.slot0));
    expect(g0).toHaveLength(2);
    g0.forEach((group, index) => {
      expectTime(group.time, 3.6 + index * 2.2);
      expect(group.shots).toHaveLength(2);
      expectBearings(bearingsOf(group.shots), spread(aimCenter(group.shots[0]!, PLAYER), 2, 15));
    });
    const g1 = groupsOf(rec.shards.filter((s) => s.projectileId === spec.slot1));
    expect(g1).toHaveLength(2);
    g1.forEach((group, index) => {
      expectTime(group.time, 4.4 + index * 2.0);
      expect(group.shots).toHaveLength(3);
      expectBearings(bearingsOf(group.shots), spread(aimCenter(group.shots[0]!, PLAYER), 3, 20));
    });
  }
});

