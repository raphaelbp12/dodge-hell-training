import { expect, test } from "vitest";
import { encounterConfigOf } from "../config/encounter";
import type { EnemyState, SimulationInput, Vector2 } from "../models";
import { advanceSimulation, createSimulation } from "./simulation";
import { IDLE_INPUT as idle } from "./test-support";

// Plan V60 Value Sheet. Headings: 0 east, 90 south, y points south. The player sweeps with the sword through
// `advanceSimulation` and its aim input, as the game does; no test edits `state.enemies`.
const CONFIG = encounterConfigOf("foundry");
const STEP = CONFIG.simulation.fixedStepSeconds;
const SEED = 20261218;
const REACH_TILES = 2.5; // inside the 3.778-tile sword, so a body 0.8 to 1.2 tiles wide is overlapped
const SECONDS_TO_BURN_CRUCIBLE = { phase1: 33.6, phase2: 28.8, phase4: 33.6 }; // 12,600 / 10,080 / 12,600 HP at 375 per second

type State = ReturnType<typeof createSimulation>;
const crucible = (state: State) => state.enemies.find((enemy) => enemy.archetypeId === "foundry-crucible")!;
const furnaces = (state: State) => state.enemies.filter((enemy) => enemy.archetypeId === "foundry-furnace");
const fraction = (state: State) => crucible(state).healthHp! / crucible(state).maxHealthHp!;
const distance = (a: Vector2, b: Vector2) => Math.hypot(a.x - b.x, a.y - b.y);

/** One tick with the player's health topped up, so a run measures the fight, not the death. */
function tick(state: State, input: SimulationInput = idle) {
  state.player.healthHp = 1e9;
  advanceSimulation(state, STEP, input);
}

/** Walk until the target is inside the sword's reach, then hold the sword on it. */
function swordAt(state: State, target: Vector2): SimulationInput {
  const dx = target.x - state.player.positionTiles.x;
  const dy = target.y - state.player.positionTiles.y;
  return { ...idle, aimRadians: Math.atan2(dy, dx), ...(Math.hypot(dx, dy) > REACH_TILES ? { moveVector: { x: dx, y: dy } } : {}) };
}

/** The sword on the nearest furnace among those `wanted`, else on the Crucible. */
function sweep(state: State, wanted: (furnace: EnemyState) => boolean = () => true): SimulationInput {
  const player = state.player.positionTiles;
  const next = furnaces(state)
    .filter(wanted)
    .sort((a, b) => distance(a.positionTiles, player) - distance(b.positionTiles, player))[0];
  return swordAt(state, (next ?? crucible(state)).positionTiles);
}

/** Steps `input(state)` until `done` holds or `maxSeconds` pass; returns the seconds it took. */
function until(state: State, input: (state: State) => SimulationInput, done: (state: State) => boolean, maxSeconds: number): number {
  const start = state.elapsedSeconds;
  while (!done(state) && state.elapsedSeconds - start < maxSeconds) tick(state, input(state));
  return state.elapsedSeconds - start;
}

/** The Crucible and furnaces from phase 3: the choice in full (DC-V60-11). */
const chooser = (): State => createSimulation(CONFIG, SEED, { drill: { phaseIndices: [2, 3], loop: false } });

test("Foundry starts with the sheet's player position, arena, rules version and one Crucible", () => {
  expect(CONFIG.rulesVersion).toBe("foundry-paladin-v1");
  expect(CONFIG.maxConcurrentMinions).toBe(3);
  const state = createSimulation(CONFIG, SEED);
  expect(state.player.positionTiles).toEqual({ x: 0, y: 9 });
  tick(state);
  expect(state.enemies.map((enemy) => enemy.archetypeId)).toEqual(["foundry-crucible"]);
  expect(crucible(state).positionTiles).toEqual({ x: 0, y: 0 });
  expect(crucible(state).maxHealthHp).toBe(36000);
});

test("the four phases are entered in order at 65 and 35 percent, and the fight clears with a furnace still burning", () => {
  const state = createSimulation(CONFIG, SEED);
  const entries: { phase: number; fraction: number; seconds: number; furnaces: number }[] = [];
  let seen = 0;
  let furnacesBeforeClear = 0;
  while (state.phase === "playing" && state.elapsedSeconds < 200) {
    furnacesBeforeClear = furnaces(state).length;
    tick(state, swordAt(state, crucible(state).positionTiles));
    const phase = crucible(state).phaseIndex;
    if (phase !== seen) entries.push({ phase, fraction: fraction(state), seconds: state.elapsedSeconds, furnaces: furnaces(state).length });
    seen = phase;
  }
  expect(entries.map((entry) => entry.phase)).toEqual([1, 2, 3]);
  // One step of the sword removes 6.25 of 36,000 HP, so a threshold is crossed by less than 0.0002.
  expect(entries[0].fraction).toBeLessThanOrEqual(0.65);
  expect(entries[0].fraction).toBeGreaterThan(0.65 - 0.0002);
  expect(entries[1].fraction).toBeLessThanOrEqual(0.35);
  expect(entries[1].fraction).toBeGreaterThan(0.35 - 0.0002);
  // The sword lands on the step that ends the 36 s window, before the phase changes: at most one step's damage.
  expect(entries[2].fraction).toBeLessThanOrEqual(entries[1].fraction);
  expect(entries[2].fraction).toBeGreaterThan(entries[1].fraction - 0.0002);
  expect(entries[2].furnaces).toBe(3);
  // 2 s of invulnerability in phase 1, the sword time of each phase, and the 36 s of the furnaces.
  expect(entries[0].seconds).toBeCloseTo(2 + SECONDS_TO_BURN_CRUCIBLE.phase1, 1);
  expect(entries[1].seconds - entries[0].seconds).toBeCloseTo(SECONDS_TO_BURN_CRUCIBLE.phase2, 1);
  expect(state.phase).toBe("cleared");
  expect(crucible(state).healthHp).toBe(0);
  expect(furnacesBeforeClear).toBeGreaterThan(0);
  // Phase 3 timed out at 36 s with all three alive, then 2 s of invulnerability and the sword time of the last phase.
  expect(state.elapsedSeconds).toBeCloseTo(entries[1].seconds + 36 + 2 + SECONDS_TO_BURN_CRUCIBLE.phase4, 1);
});

/** Bearing of each volley of `projectileId` from the Crucible, in degrees, taken from one new shot of each. */
function volleyBearings(state: State, seconds: number): number[] {
  const seen = new Set<number>();
  const bearings: number[] = [];
  const end = state.elapsedSeconds + seconds;
  while (state.elapsedSeconds < end) {
    tick(state);
    const fresh = state.shards.filter((shard) => shard.projectileId === "foundry-cog" && !seen.has(shard.id));
    for (const shard of fresh) seen.add(shard.id);
    // A shot flies straight out from the centre, so its position gives its arm's bearing at any age.
    if (fresh.length > 0) bearings.push((Math.atan2(fresh[0].positionTiles.y, fresh[0].positionTiles.x) * 180) / Math.PI);
  }
  return bearings;
}

test("the Pendulum wheel swings out and back with no jump larger than one volley's turn over two full cycles", () => {
  const state = createSimulation(CONFIG, SEED, { startPhaseIndex: 1 });
  const bearings = volleyBearings(state, 21);
  const ARMS_APART = 360 / 5;
  const ONE_VOLLEY = 32 * 0.25; // degrees per second times seconds between volleys
  const turns = bearings.slice(1).map((bearing, i) => {
    const raw = (((bearing - bearings[i]) % ARMS_APART) + ARMS_APART) % ARMS_APART;
    return raw > ARMS_APART / 2 ? raw - ARMS_APART : raw;
  });
  expect(turns.length).toBeGreaterThan(60);
  for (const turn of turns) expect(Math.abs(turn)).toBeLessThanOrEqual(ONE_VOLLEY + 1e-6);
  const angle = turns.reduce<number[]>((all, turn) => [...all, all[all.length - 1] + turn], [0]);
  expect(Math.max(...angle)).toBeGreaterThanOrEqual(128 - ONE_VOLLEY);
  expect(Math.max(...angle)).toBeLessThanOrEqual(128 + 1e-6);
  expect(Math.min(...angle)).toBeGreaterThanOrEqual(-1e-6);
  // Clockwise out, counter-clockwise back, twice: a run of rising turns and a run of falling ones, each seen twice.
  const signs = turns.filter((turn) => Math.abs(turn) > 1e-6).map((turn) => Math.sign(turn));
  const runs = signs.filter((sign, i) => i === 0 || sign !== signs[i - 1]);
  expect(runs.slice(0, 4)).toEqual([1, -1, 1, -1]);
});

test("pendulum-slag keeps its 2.5 s rhythm across every sub-phase change", () => {
  const state = createSimulation(CONFIG, SEED, { startPhaseIndex: 1 });
  const seen = new Set<number>();
  const times: number[] = [];
  const subPhases = new Set<number>();
  while (state.elapsedSeconds < 21) {
    tick(state);
    subPhases.add(crucible(state).subPhaseIndex);
    for (const bomb of state.bombs.filter((candidate) => candidate.projectileId === "foundry-slag" && !seen.has(candidate.id))) {
      seen.add(bomb.id);
      times.push(state.elapsedSeconds);
    }
  }
  expect(subPhases).toEqual(new Set([0, 1]));
  // The first is 2 s after the phase's entry, then every 2.5 s, whichever sub-phase is running.
  expect(times).toHaveLength(8);
  times.forEach((time, i) => expect(Math.abs(time - (2 + 2.5 * i))).toBeLessThanOrEqual(STEP * 1.01));
});

test("the Crucible takes no damage in phase 3, however long the sword is on it", () => {
  const state = createSimulation(CONFIG, SEED, { startPhaseIndex: 2 });
  const before = fraction(state);
  until(state, (s) => swordAt(s, crucible(s).positionTiles), (s) => crucible(s).phaseIndex !== 2, 30);
  expect(crucible(state).phaseIndex).toBe(2);
  expect(state.elapsedSeconds).toBeGreaterThan(29.9);
  expect(fraction(state)).toBe(before);
  expect(furnaces(state)).toHaveLength(3);
});

test("the three furnaces stand where the sheet puts them, and the sword puts out the first", () => {
  const state = chooser();
  tick(state);
  const placed = furnaces(state).map((furnace) => furnace.positionTiles);
  expect(placed).toEqual([
    { x: 0, y: 7.5 },
    { x: -6.4952, y: -3.75 },
    { x: 6.4952, y: -3.75 },
  ]);
  expect(furnaces(state).every((furnace) => furnace.maxHealthHp === 3000 && furnace.phaseIndex === 0)).toBe(true);
  const first = furnaces(state)[0];
  const seconds = until(state, (s) => sweep(s, (f) => f.id === first.id), () => !state.enemies.includes(first), 20);
  // 2 s of invulnerability on entry, then 3,000 HP at 375 per second; the player starts 1.5 tiles away.
  expect(seconds).toBeGreaterThan(2 + 8 - 0.1);
  expect(seconds).toBeLessThan(2 + 8 + 0.5);
  expect(furnaces(state)).toHaveLength(2);
  expect(crucible(state).phaseIndex).toBe(2);
});

test("destroying all three furnaces starts Last Heat at once, and the Crucible can be hurt 2 s later", () => {
  const state = chooser();
  const entryHealth = fraction(state);
  until(state, (s) => sweep(s), (s) => furnaces(s).length === 0 || crucible(s).phaseIndex !== 2, 36);
  expect(furnaces(state)).toHaveLength(0);
  // The step that removed the last furnace is the step that entered phase 4.
  expect(crucible(state).phaseIndex).toBe(3);
  expect(crucible(state).phaseEnteredAtSeconds).toBeCloseTo(state.elapsedSeconds, 9);
  expect(state.elapsedSeconds).toBeLessThan(34);
  expect(fraction(state)).toBe(entryHealth);
  const entered = state.elapsedSeconds;
  until(state, (s) => sweep(s), (s) => s.elapsedSeconds >= entered + 1.9, 3);
  expect(fraction(state)).toBe(entryHealth);
  until(state, (s) => sweep(s), (s) => s.elapsedSeconds >= entered + 2.3, 3);
  expect(fraction(state)).toBeLessThan(entryHealth);
});

test("with one furnace left at 36 s it roars on the step the Crucible enters Last Heat, and stops once destroyed", () => {
  const state = chooser();
  const [first, second, last] = furnaces(state);
  expect(last).toBeDefined();
  // Put out two furnaces and leave the third alone until the phase runs out.
  while (crucible(state).phaseIndex === 2) {
    expect(last.phaseIndex).toBe(0);
    tick(state, sweep(state, (f) => f === first || f === second));
  }
  expect(state.elapsedSeconds).toBeCloseTo(36, 1);
  expect(state.enemies).toContain(last);
  expect(crucible(state).phaseIndex).toBe(3);
  expect(last.phaseIndex).toBe(1);
  expect(last.phaseEnteredAtSeconds).toBe(crucible(state).phaseEnteredAtSeconds);
  const entered = state.elapsedSeconds;

  // furnace-roar: 2 s telegraph and a 1 s delay, then a fan of three rivets; the Crucible fires none in Last Heat.
  const seen = new Set(state.shards.map((shard) => shard.id));
  const fresh = () => state.shards.filter((shard) => shard.projectileId === "foundry-rivet" && !seen.has(shard.id));
  until(state, (s) => sweep(s, () => false), () => fresh().length > 0, 5);
  expect(fresh()).toHaveLength(3);
  expect(state.elapsedSeconds - entered).toBeCloseTo(3, 1);
  for (const shard of fresh()) expect(distance(shard.positionTiles, last.positionTiles)).toBeLessThan(0.8 + 0.2);

  // Walk over and put it out with the sword; it never fires again.
  until(state, (s) => sweep(s), () => !state.enemies.includes(last), 20);
  expect(state.enemies).not.toContain(last);
  const afterDeath = new Set(state.shards.map((shard) => shard.id));
  const flown = until(state, () => idle, () => false, 6);
  expect(flown).toBeGreaterThanOrEqual(6);
  expect(state.shards.filter((shard) => shard.projectileId === "foundry-rivet" && !afterDeath.has(shard.id))).toHaveLength(0);
});

test("the attempt clears when the Crucible reaches zero health with every furnace put out", () => {
  const state = chooser();
  const crucibleId = crucible(state).id;
  until(state, (s) => sweep(s), () => state.phase !== "playing", 80);
  expect(state.phase).toBe("cleared");
  expect(furnaces(state)).toHaveLength(0);
  expect(state.enemies.find((enemy) => enemy.id === crucibleId)?.healthHp ?? 0).toBe(0);
});
