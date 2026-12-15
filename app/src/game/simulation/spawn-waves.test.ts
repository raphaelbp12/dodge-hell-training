import { expect, test } from "vitest";
import {
  primaryArchetype,
  type EncounterConfig,
  type SpawnWaveSpec,
} from "../config/encounter";
import { SWARM_CONFIG } from "../../test/swarm-config";
import { advanceSimulation, createSimulation } from "./simulation";
import { nextSeed, unitFromSeed } from "./random";
import { IDLE_INPUT as idle, STEP_SECONDS as STEP } from "./test-support";

// Plan V51 phase 149, step 149.1: repeating spawn waves (DC-V51-5).

const PRIMARY = primaryArchetype(SWARM_CONFIG);
const CENTRE = SWARM_CONFIG.arena.shape.centerTiles;
const PATTERNS = [
  [{ x: -3, y: -2 }, { x: 4, y: 1 }],
  [{ x: 0, y: 5 }, { x: 1, y: 5 }, { x: 2, y: 5 }],
  [{ x: 6, y: 6 }],
];

function configWith(wave?: Partial<SpawnWaveSpec>, minionCap = 12): EncounterConfig {
  const hazard = {
    ...PRIMARY,
    id: "hazard",
    phases: [{ ...PRIMARY.phases[0], movement: { kind: "stationary" as const }, attacks: [], spawns: null }],
  };
  const owner = {
    ...PRIMARY,
    ...(wave === undefined
      ? {}
      : {
          spawnWaves: [
            {
              archetypeId: "hazard",
              firstSpawnSeconds: 0.5,
              everySeconds: 0.25,
              patterns: PATTERNS,
              maxConcurrent: 100,
              ...wave,
            },
          ],
        }),
    phases: [{ ...PRIMARY.phases[0], movement: { kind: "stationary" as const }, attacks: [], spawns: null }],
  };
  return {
    ...SWARM_CONFIG,
    maxConcurrentMinions: minionCap,
    spawns: { ...SWARM_CONFIG.spawns, firstSpawnSeconds: 0, everySeconds: null, maxConcurrent: 1 },
    archetypes: { [PRIMARY.id]: owner, hazard },
  };
}

function configWithWaves(
  waves: Partial<SpawnWaveSpec>[],
  minionCap = 12,
): EncounterConfig {
  const base = configWith(undefined, minionCap);
  const owner = base.archetypes[PRIMARY.id];
  return {
    ...base,
    archetypes: {
      ...base.archetypes,
      [PRIMARY.id]: {
        ...owner,
        spawnWaves: waves.map((wave) => ({
          archetypeId: "hazard",
          firstSpawnSeconds: 0.5,
          everySeconds: 0.25,
          patterns: PATTERNS,
          maxConcurrent: 100,
          ...wave,
        })),
      },
    },
  };
}

/** Runs the fight and records, per tick, the hazards that appeared. */
function run(config: EncounterConfig, seconds: number, seed = 7) {
  const state = createSimulation(config, seed);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  state.player.positionTiles = { x: -12, y: -12 };
  const seen = new Set<number>();
  const waves: { at: number; positions: { x: number; y: number }[] }[] = [];
  for (let tick = 0; tick < Math.round(seconds / STEP); tick++) {
    advanceSimulation(state, STEP, idle);
    const fresh = state.enemies.filter((e) => e.archetypeId === "hazard" && !seen.has(e.id));
    fresh.forEach((e) => seen.add(e.id));
    if (fresh.length > 0)
      waves.push({ at: state.elapsedSeconds, positions: fresh.map((e) => ({ ...e.positionTiles })) });
  }
  return { state, waves };
}

test("the first wave appears at firstSpawnSeconds after the spawner and repeats at the exact interval", () => {
  const { waves } = run(configWith({}, 100), 1.6);
  expect(waves).toHaveLength(5);
  waves.forEach((wave, index) => {
    const due = 0.5 + index * 0.25;
    expect(wave.at).toBeGreaterThanOrEqual(due - 1e-9);
    expect(wave.at).toBeLessThan(due + STEP + 1e-9);
  });
});

test("one minion spawns per position of a pattern at arena-relative coordinates", () => {
  const { waves } = run(configWith({ patterns: [PATTERNS[1]] }), 0.6);
  expect(waves[0].positions).toEqual(PATTERNS[1].map((p) => ({ x: CENTRE.x + p.x, y: CENTRE.y + p.y })));
});

test("each wave draws one seeded equal-chance pattern and nothing else", () => {
  const config = configWith({}, 100);
  let seed = createSimulation(config, 7).randomSeed;
  const { state, waves } = run(config, 1.6);
  expect(waves.length).toBeGreaterThan(2);
  for (const wave of waves) {
    seed = nextSeed(seed);
    const chosen = PATTERNS[Math.floor(unitFromSeed(seed) * PATTERNS.length)];
    expect(wave.positions).toEqual(chosen.map((p) => ({ x: CENTRE.x + p.x, y: CENTRE.y + p.y })));
  }
  expect(state.randomSeed).toBe(seed);
  expect(run(config, 1.6).waves).toEqual(waves);
});

test("live wave minions never exceed maxConcurrent and excess positions are skipped, not queued", () => {
  const { state, waves } = run(configWith({ patterns: [PATTERNS[1]], maxConcurrent: 4 }), 1.6);
  expect(waves.map((w) => w.positions.length)).toEqual([3, 1]);
  expect(state.enemies.filter((e) => e.archetypeId === "hazard")).toHaveLength(4);
});

test("a wave's live cap counts only its own archetype from its own spawner, and entry spawns run", () => {
  const config = configWith({ patterns: [PATTERNS[2]], everySeconds: 100, maxConcurrent: 1 });
  const { hazard } = config.archetypes;
  const child = (archetypeId: string, x: number) => ({
    archetypeId,
    count: 1,
    despawnOnExit: false,
    startPhaseIndex: 0,
    placement: { kind: "offsets-from-owner" as const, instances: [{ offsetTiles: { x, y: 0 } }] },
  });
  const withSpawns = (id: string, spawns: ReturnType<typeof child>[]) => ({
    ...config.archetypes[id],
    phases: [{ ...config.archetypes[id].phases[0], spawns }],
  });
  const { state } = run(
    {
      ...config,
      archetypes: {
        // The owner's other minion (nurse) and the nurse's own hazard must not use up the wave's cap of one.
        [PRIMARY.id]: withSpawns(PRIMARY.id, [child("nurse", 1)]),
        nurse: { ...hazard, id: "nurse", phases: [{ ...hazard.phases[0], spawns: [child("hazard", 2)] }] },
        hazard: withSpawns("hazard", [child("leaf", 1)]),
        leaf: { ...hazard, id: "leaf" },
      },
    },
    0.6,
  );
  const owner = state.enemies.find((e) => e.archetypeId === PRIMARY.id)!;
  const waveHazards = state.enemies.filter((e) => e.archetypeId === "hazard" && e.spawnedByEnemyId === owner.id);
  expect(waveHazards).toHaveLength(1);
  expect(state.enemies.filter((e) => e.archetypeId === "leaf" && e.spawnedByEnemyId === waveHazards[0].id)).toHaveLength(1);
});

test("a wave minion counts against the shared minion cap", () => {
  const { state } = run(configWith({ patterns: [PATTERNS[1]], maxConcurrent: 100 }, 5), 1.6);
  expect(state.enemies.filter((e) => e.spawnedByEnemyId !== null)).toHaveLength(5);
});

test("the timer follows the authored interval and does not drift over many waves", () => {
  const every = 0.1;
  const { waves } = run(configWith({ firstSpawnSeconds: 0.3, everySeconds: every, patterns: [PATTERNS[2]], maxConcurrent: 100000 }, 5000), 40);
  expect(waves).toHaveLength(Math.floor((40 - 0.3) / every + 1e-6) + 1);
  const last = waves.length - 1;
  expect(Math.abs(waves[last].at - (0.3 + last * every))).toBeLessThan(STEP + 1e-6);
});

test("a sub-step interval cannot stall the wave catch-up: at most one wave per simulation step", () => {
  const { waves } = run(configWith({ firstSpawnSeconds: 0.3, everySeconds: 1e-300, patterns: [PATTERNS[2]], maxConcurrent: 100000 }, 5000), 0.5);
  expect(waves.length).toBeLessThanOrEqual(Math.ceil(0.5 / STEP) + 1);
});

test("an archetype without spawnWaves spawns exactly as before", () => {
  const { state, waves } = run(configWith(), 2);
  expect(waves).toEqual([]);
  expect(state.randomSeed).toBe(createSimulation(configWith(), 7).randomSeed);
  expect(state.enemies.map((e) => e.archetypeId)).toEqual([PRIMARY.id]);
});

test("cycle selection takes patterns in order and draws no RNG across waves", () => {
  const config = configWith(
    { patternSelection: "cycle", maxConcurrent: 100 },
    100,
  );
  const initialSeed = createSimulation(config, 7).randomSeed;
  const { state, waves } = run(config, 1.4);
  expect(waves).toHaveLength(4);
  waves.forEach((wave, waveIndex) => {
    const pattern = PATTERNS[waveIndex % PATTERNS.length];
    expect(wave.positions).toEqual(
      pattern.map((p) => ({ x: CENTRE.x + p.x, y: CENTRE.y + p.y })),
    );
  });
  expect(state.randomSeed).toBe(initialSeed);
  expect(run(config, 1.4).waves).toEqual(waves);
});

test("maxWaves stops a wave after the exact count and never fires it again", () => {
  const config = configWith(
    { patternSelection: "cycle", maxWaves: 3, patterns: [PATTERNS[2]] },
    100,
  );
  const { state, waves } = run(config, 2);
  expect(waves).toHaveLength(3);
  waves.forEach((wave, index) => {
    const due = 0.5 + index * 0.25;
    expect(wave.at).toBeGreaterThanOrEqual(due - 1e-9);
    expect(wave.at).toBeLessThan(due + STEP + 1e-9);
  });
  expect(state.enemies.filter((e) => e.archetypeId === "hazard")).toHaveLength(3);
  // State remains capped on later updates too.
  const fromState = state.enemies.filter((e) => e.archetypeId === "hazard").length;
  for (let tick = 0; tick < Math.round(1 / STEP); tick++)
    advanceSimulation(state, STEP, idle);
  expect(state.enemies.filter((e) => e.archetypeId === "hazard")).toHaveLength(fromState);
});

test("explicit random patternSelection keeps one RNG draw per wave like the default", () => {
  const implicit = run(configWith({}, 100), 1.2);
  const explicit = run(configWith({ patternSelection: "random" }, 100), 1.2);
  expect(explicit.waves).toEqual(implicit.waves);
  expect(explicit.state.randomSeed).toBe(implicit.state.randomSeed);
  let seed = createSimulation(configWith({}, 100), 7).randomSeed;
  const seeds: number[] = [];
  for (let i = 0; i < implicit.waves.length; i++) {
    seed = nextSeed(seed);
    seeds.push(seed);
  }
  expect(implicit.state.randomSeed).toBe(seeds[seeds.length - 1]);
});

test("staggered waves on one owner keep firing independently", () => {
  const config = configWithWaves(
    [
      {
        firstSpawnSeconds: 0.25,
        everySeconds: 10,
        patterns: [PATTERNS[2]],
        maxConcurrent: 100,
      },
      {
        firstSpawnSeconds: 0.75,
        everySeconds: 10,
        patterns: [PATTERNS[1]],
        maxConcurrent: 100,
      },
    ],
    100,
  );
  const { waves } = run(config, 1);
  expect(waves).toHaveLength(2);
  expect(waves[0].at).toBeGreaterThanOrEqual(0.25 - 1e-9);
  expect(waves[0].at).toBeLessThan(0.25 + STEP + 1e-9);
  expect(waves[0].positions).toEqual([
    { x: CENTRE.x + PATTERNS[2][0].x, y: CENTRE.y + PATTERNS[2][0].y },
  ]);
  expect(waves[1].at).toBeGreaterThanOrEqual(0.75 - 1e-9);
  expect(waves[1].at).toBeLessThan(0.75 + STEP + 1e-9);
  expect(waves[1].positions).toEqual(
    PATTERNS[1].map((p) => ({ x: CENTRE.x + p.x, y: CENTRE.y + p.y })),
  );
});
