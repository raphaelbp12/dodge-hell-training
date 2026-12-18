import { expect, test } from "vitest";
import {
  primaryArchetype,
  type AttackSpec,
  type EncounterConfig,
  type EnemyArchetype,
  type MovementSpec,
  type PhaseSpec,
  type PhaseSpawnSpec,
} from "../config/encounter";
import { SWARM_CONFIG } from "../../test/swarm-config";
import { advanceSimulation, createSimulation } from "./simulation";
import { activeAttacks } from "./phases";
import { nextSeed, unitFromSeed } from "./random";
import { degreesToRadians } from "../config/encounter/build";
import { pointOnRing } from "./geometry";
import { IDLE_INPUT as idle, STEP_SECONDS as STEP } from "./test-support";

const PRIMARY = primaryArchetype(SWARM_CONFIG);
const CENTRE = SWARM_CONFIG.arena.shape.centerTiles;
const PROJECTILE_ID = Object.keys(SWARM_CONFIG.projectiles)[0]!;

type State = ReturnType<typeof createSimulation>;

const basePhase = (): PhaseSpec => ({
  ...PRIMARY.phases[0],
  id: "phase",
  enterAtHpFraction: 1,
  exitAfterSeconds: null,
  attacks: [],
  subPhases: null,
  spawns: null,
  movement: { kind: "stationary" },
});

const hazardWith = (overrides: Partial<EnemyArchetype> = {}): EnemyArchetype => ({
  ...PRIMARY,
  id: "hazard",
  spawnTiles: { ...CENTRE },
  selfHeal: undefined,
  spawnWaves: undefined,
  health: { maxHealthHp: 1000, progression: { kind: "none" } },
  phases: [
    {
      ...PRIMARY.phases[0],
      id: "hazard-phase",
      movement: { kind: "stationary" },
      attacks: [],
      spawns: null,
      exitAfterSeconds: null,
    },
  ],
  ...overrides,
});

function makeConfig(
  phases: readonly PhaseSpec[],
  extra: Readonly<{
    archetypes?: Record<string, EnemyArchetype>;
    maxConcurrentMinions?: number;
  }> = {},
): EncounterConfig {
  return {
    ...SWARM_CONFIG,
    maxConcurrentMinions: extra.maxConcurrentMinions ?? 12,
    spawns: {
      ...SWARM_CONFIG.spawns,
      firstSpawnSeconds: 0,
      everySeconds: null,
      maxConcurrent: 1,
      placement: { rule: "arena-center" },
    },
    archetypes: {
      ...SWARM_CONFIG.archetypes,
      [PRIMARY.id]: {
        ...PRIMARY,
        selfHeal: undefined,
        spawnWaves: undefined,
        phases,
      },
      hazard: hazardWith(),
      ...extra.archetypes,
    },
  };
}

function start(config: EncounterConfig, seed = 7): State {
  const state = createSimulation(config, seed);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  state.player.positionTiles = { x: -12, y: -12 };
  return state;
}

function step(state: State, count = 1): void {
  for (let i = 0; i < count; i++) advanceSimulation(state, STEP, idle);
}

const minions = (state: State, archetypeId = "hazard") =>
  state.enemies.filter((enemy) => enemy.archetypeId === archetypeId);
const primaryOf = (state: State) =>
  state.enemies.find((enemy) => enemy.archetypeId === PRIMARY.id);

const spawn = (extra: Partial<PhaseSpawnSpec> = {}): PhaseSpawnSpec => ({
  archetypeId: "hazard",
  count: 1,
  despawnOnExit: true,
  startPhaseIndex: 0,
  placement: { kind: "ring-around-owner", radiusTiles: 3 },
  ...extra,
});

const offsetSpawn = (x: number, extra: Partial<PhaseSpawnSpec> = {}): PhaseSpawnSpec => ({
  archetypeId: "hazard",
  count: 1,
  despawnOnExit: true,
  startPhaseIndex: 0,
  placement: {
    kind: "offsets-from-owner",
    instances: [{ offsetTiles: { x, y: 0 } }],
  },
  ...extra,
});

const attack = (id: string): AttackSpec => ({
  id,
  projectileId: PROJECTILE_ID,
  tuningSource: "test",
  pattern: {
    kind: "spread",
    shots: 1,
    arcDegrees: 0,
    aim: "fixed",
    fixedBearingDegrees: 0,
    emitterRadiusTiles: 0,
  },
  cadence: {
    shotsPerBurst: 1,
    shotIntervalSeconds: 0.1,
    cooldownAfterLastShotSeconds: 10,
    initialDelaySeconds: 0,
  },
});

test("chase stopWithinTiles stops pursuing inside the centre-distance threshold; absence is unchanged", () => {
  const make = (movement: MovementSpec) => {
    const state = start(makeConfig([{ ...basePhase(), movement }], {}), 7);
    state.player.positionTiles = { x: 6, y: 0 };
    const enemy = state.enemies[0]!;
    enemy.positionTiles = { x: 0, y: 0 };
    return { state, enemy };
  };
  const withStop = make({
    kind: "chase",
    speedTilesPerSecond: 10,
    stopWithinTiles: 4,
  });
  step(withStop.state);
  expect(withStop.enemy.positionTiles.x).toBeCloseTo(10 * STEP, 9);
  for (let i = 0; i < Math.round(2 / STEP); i++) step(withStop.state);
  const stoppedAt = { ...withStop.enemy.positionTiles };
  expect(Math.hypot(stoppedAt.x - 6, stoppedAt.y)).toBeLessThanOrEqual(4);
  expect(Math.hypot(stoppedAt.x - 6, stoppedAt.y)).toBeGreaterThan(3.4);
  step(withStop.state);
  expect(withStop.enemy.positionTiles).toEqual(stoppedAt);

  const withoutStop = make({ kind: "chase", speedTilesPerSecond: 10 });
  step(withoutStop.state);
  expect(withoutStop.enemy.positionTiles.x).toBeCloseTo(10 * STEP, 9);
});

test("orbit center owner follows the owner and leaves an ownerless enemy in place", () => {
  const orbit: MovementSpec = {
    kind: "orbit",
    radiusTiles: 2,
    degreesPerSecond: 90,
    direction: "cw",
    approachSpeedTilesPerSecond: 5,
    center: "owner",
  };
  const owner = start(
    makeConfig(
      [{ ...basePhase(), spawns: [{ ...offsetSpawn(2), count: 1 }] }],
      { archetypes: { hazard: hazardWith({ phases: [{ ...hazardWith().phases[0], movement: orbit }] }) } },
    ),
    7,
  );
  step(owner);
  const child = minions(owner)[0]!;
  const expected = pointOnRing(CENTRE, 2, degreesToRadians(90 * STEP));
  expect(child.positionTiles.x).toBeCloseTo(expected.x, 9);
  expect(child.positionTiles.y).toBeCloseTo(expected.y, 9);

  const ownerless = start(makeConfig([{ ...basePhase(), movement: orbit }]), 7);
  const lone = ownerless.enemies[0]!;
  const startPosition = { ...lone.positionTiles };
  step(ownerless, 5);
  expect(lone.positionTiles).toEqual(startPosition);
});

function variantConfig(): EncounterConfig {
  const variants = [
    {
      id: "blue",
      weight: 1,
      invulnerableOnEnterSeconds: 1,
      attacks: [attack("blue-attack")],
      spawns: [offsetSpawn(5)],
    },
    {
      id: "red",
      weight: 3,
      invulnerableOnEnterSeconds: 2,
      attacks: [attack("red-attack")],
      spawns: [offsetSpawn(-5)],
    },
  ];
  return makeConfig([
    { ...basePhase(), id: "phase-0", exitAfterSeconds: STEP },
    {
      ...basePhase(),
      id: "phase-1",
      enterAtHpFraction: 0.75,
      exitAfterSeconds: STEP,
      attacks: [attack("base-attack")],
      spawns: [offsetSpawn(10)],
      variants,
    },
    { ...basePhase(), id: "phase-2", enterAtHpFraction: 0.5, exitAfterSeconds: null },
  ]);
}

test("phase entry chooses a variant with one seeded weighted draw, uses its attacks/spawns/window and clears it on the next phase", () => {
  const config = variantConfig();
  const archetype = config.archetypes[PRIMARY.id]!;
  const chosenIndices = new Set<number>();
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const expectedSeed = nextSeed(seed);
    const unit = unitFromSeed(expectedSeed);
    const expectedIndex = unit < 0.25 ? 0 : 1;
    const state = start(config, seed);
    step(state);
    const boss = primaryOf(state)!;
    expect(boss.phaseIndex).toBe(1);
    expect(boss.variantIndex).toBe(expectedIndex);
    expect(state.randomSeed).toBe(expectedSeed);
    chosenIndices.add(expectedIndex);
    const variant = archetype.phases[1]!.variants![expectedIndex]!;
    expect(activeAttacks(archetype, boss).map((entry) => entry.id)).toEqual([
      variant.attacks[0]!.id,
    ]);
    expect(boss.invulnerableUntilSeconds).toBeCloseTo(
      state.elapsedSeconds + variant.invulnerableOnEnterSeconds,
      10,
    );
    const spawned = minions(state);
    expect(spawned).toHaveLength(1);
    const expectedOffset = expectedIndex === 0 ? 5 : -5;
    expect(spawned[0]!.positionTiles.x).toBeCloseTo(CENTRE.x + expectedOffset, 9);
    expect(spawned[0]!.spawnedByEnemyId).toBe(boss.id);
    step(state);
    expect(boss.phaseIndex).toBe(2);
    expect(boss.variantIndex).toBeUndefined();
    expect("variantIndex" in boss).toBe(false);
  }
  expect(chosenIndices).toEqual(new Set([0, 1]));
});

test("drill entry picks a variant with the seeded generator", () => {
  const config = variantConfig();
  for (const seed of [1, 2, 3]) {
    const state = createSimulation(config, seed, { startPhaseIndex: 1 });
    const boss = primaryOf(state)!;
    const expectedSeed = nextSeed(seed);
    const expectedIndex = unitFromSeed(expectedSeed) < 0.25 ? 0 : 1;
    expect(boss.variantIndex).toBe(expectedIndex);
    expect(state.randomSeed).toBe(expectedSeed);
    expect(minions(state)).toHaveLength(1);
  }
});

test("phase entry spawns immediately when neither a positive firstSpawnSeconds nor everySeconds is authored", () => {
  const state = start(
    makeConfig([
      {
        ...basePhase(),
        spawns: [spawn({ count: 2 })],
      },
    ]),
  );
  expect(minions(state)).toHaveLength(2);
  expect(primaryOf(state)!.phaseSpawnSpawned).toEqual({ hazard: 2 });
  step(state, 4);
  expect(minions(state)).toHaveLength(2);
});

test("scheduled phase spawns fire once or repeat at entry plus first plus k*every", () => {
  const once = start(
    makeConfig([
      {
        ...basePhase(),
        spawns: [spawn({ firstSpawnSeconds: 3 * STEP })],
      },
    ]),
  );
  expect(minions(once)).toHaveLength(0);
  step(once, 2);
  expect(minions(once)).toHaveLength(0);
  step(once);
  expect(minions(once)).toHaveLength(1);
  step(once, 6);
  expect(minions(once)).toHaveLength(1);

  const repeat = start(
    makeConfig([
      {
        ...basePhase(),
        spawns: [spawn({ firstSpawnSeconds: 2 * STEP, everySeconds: 4 * STEP })],
      },
    ]),
  );
  const counts: number[] = [];
  const times: number[] = [];
  let seen = 0;
  for (let i = 0; i < 12; i++) {
    step(repeat);
    const now = minions(repeat).length;
    if (now > seen) times.push(repeat.elapsedSeconds);
    seen = now;
    counts.push(now);
  }
  expect(times).toHaveLength(3);
  expect(times[0]).toBeCloseTo(2 * STEP, 9);
  expect(times[1]).toBeCloseTo(6 * STEP, 9);
  expect(times[2]).toBeCloseTo(10 * STEP, 9);
  expect(counts[11]).toBe(3);
});

test("scheduled phase spawns respect maxConcurrent and the global cap, skip suppressed spawns and count actual arrivals", () => {
  const state = start(
    makeConfig([
      {
        ...basePhase(),
        spawns: [
          spawn({
            count: 2,
            firstSpawnSeconds: STEP,
            everySeconds: 2 * STEP,
            maxConcurrent: 2,
          }),
        ],
      },
    ]),
  );
  step(state);
  expect(minions(state)).toHaveLength(2);
  expect(primaryOf(state)!.phaseSpawnSpawned).toEqual({ hazard: 2 });
  step(state, 2); // next due at 3 steps while two are live: suppressed, not queued
  expect(minions(state)).toHaveLength(2);
  expect(primaryOf(state)!.phaseSpawnSpawned).toEqual({ hazard: 2 });
  const victim = minions(state)[0]!;
  state.enemies = state.enemies.filter((enemy) => enemy !== victim);
  step(state, 2); // due at 5 steps spawns one up to the cap
  expect(minions(state)).toHaveLength(2);
  expect(primaryOf(state)!.phaseSpawnSpawned).toEqual({ hazard: 3 });
});

test("random-cross-around-owner places four minions west, north, south, east with one seeded radius draw each", () => {
  const seed = 123;
  const state = start(
    makeConfig([
      {
        ...basePhase(),
        spawns: [
          spawn({
            count: 4,
            placement: {
              kind: "random-cross-around-owner",
              minRadiusTiles: 2,
              maxRadiusTiles: 4,
            },
          }),
        ],
      },
    ]),
    seed,
  );
  let cursor = seed;
  const radii = Array.from({ length: 4 }, () => {
    cursor = nextSeed(cursor);
    return 2 + 2 * unitFromSeed(cursor);
  });
  expect(state.randomSeed).toBe(cursor);
  const hazards = minions(state);
  expect(hazards).toHaveLength(4);
  const expected = [
    { x: CENTRE.x - radii[0]!, y: CENTRE.y },
    { x: CENTRE.x, y: CENTRE.y - radii[1]! },
    { x: CENTRE.x, y: CENTRE.y + radii[2]! },
    { x: CENTRE.x + radii[3]!, y: CENTRE.y },
  ];
  hazards.forEach((hazard, index) => {
    expect(hazard.positionTiles.x).toBeCloseTo(expected[index]!.x, 9);
    expect(hazard.positionTiles.y).toBeCloseTo(expected[index]!.y, 9);
  });
});

test("retireOnEnter resolves entry spawns, removes the enemy at the end of transitions and keeps other enemies", () => {
  const config = makeConfig([
    {
      ...basePhase(),
      id: "phase-0",
      exitAfterSeconds: STEP,
      spawns: [offsetSpawn(2, { despawnOnExit: false })],
    },
    {
      ...basePhase(),
      id: "phase-1",
      enterAtHpFraction: 0.75,
      retireOnEnter: true,
      spawns: [offsetSpawn(4)],
    },
    { ...basePhase(), id: "phase-2", enterAtHpFraction: 0.5 },
  ]);
  const state = start(config, 7);
  const boss = primaryOf(state)!;
  expect(minions(state)).toHaveLength(1);
  step(state);
  expect(primaryOf(state)).toBeUndefined();
  expect(state.enemies.some((enemy) => enemy.id === boss.id)).toBe(false);
  const hazards = minions(state);
  expect(hazards).toHaveLength(2);
  expect(hazards.some((enemy) => enemy.positionTiles.x === CENTRE.x + 4)).toBe(true);
});

test("exitWhenSpawnsDestroyed object form waits for the lost count plus delay and falls back to exitAfterSeconds", () => {
  const delaySeconds = 15 * STEP;
  const delaySteps = 15;
  const config = makeConfig([
    {
      ...basePhase(),
      id: "phase-0",
      exitAfterSeconds: 5,
      spawns: [spawn({ count: 2 })],
      exitWhenSpawnsDestroyed: { count: 2, delaySeconds },
    },
    { ...basePhase(), id: "phase-1", enterAtHpFraction: 0.5 },
  ]);
  const state = start(config, 7);
  const boss = primaryOf(state)!;
  const destroy = (count: number) => {
    const victims = minions(state).slice(0, count);
    state.enemies = state.enemies.filter((enemy) => !victims.includes(enemy));
  };
  destroy(1);
  step(state, 4);
  expect(state.enemies.find((enemy) => enemy.id === boss.id)?.phaseIndex).toBe(0);
  destroy(1);
  step(state); // arms the timer
  expect(state.enemies.find((enemy) => enemy.id === boss.id)?.phaseIndex).toBe(0);
  const armedAt = state.elapsedSeconds;
  step(state, delaySteps - 1);
  expect(state.enemies.find((enemy) => enemy.id === boss.id)?.phaseIndex).toBe(0);
  step(state);
  expect(state.enemies.find((enemy) => enemy.id === boss.id)?.phaseIndex).toBe(1);
  expect(state.elapsedSeconds - armedAt).toBeGreaterThanOrEqual(delaySeconds - 1e-9);

  const timeout = start(config, 7);
  step(timeout, Math.round(5 / STEP) - 1);
  expect(primaryOf(timeout)!.phaseIndex).toBe(0);
  step(timeout);
  expect(primaryOf(timeout)!.phaseIndex).toBe(1);
});

test("selfHeal triggers one threshold per fixed step, once each, emits enemy-healed and clamps at max HP", () => {
  const config = makeConfig([basePhase()]);
  const archetype = config.archetypes[PRIMARY.id]!;
  const healedConfig: EncounterConfig = {
    ...config,
    archetypes: {
      ...config.archetypes,
      [PRIMARY.id]: {
        ...archetype,
        health: { maxHealthHp: 100, progression: { kind: "none" } },
        selfHeal: { amountHp: 30, atHpFractions: [0.75, 0.5, 0.25] },
      },
    },
  };
  const state = start(healedConfig, 7);
  const enemy = state.enemies[0]!;
  enemy.healthHp = 5;
  let result = advanceSimulation(state, STEP, idle);
  expect(enemy.healthHp).toBe(35);
  expect(enemy.selfHealIndex).toBe(1);
  expect(result.events.filter((event) => event.kind === "enemy-healed")).toMatchObject([
    { kind: "enemy-healed", enemyId: enemy.id, amountHp: 30 },
  ]);
  result = advanceSimulation(state, STEP, idle);
  expect(enemy.healthHp).toBe(65);
  expect(enemy.selfHealIndex).toBe(2);
  expect(result.events.filter((event) => event.kind === "enemy-healed")).toMatchObject([
    { kind: "enemy-healed", enemyId: enemy.id, amountHp: 30 },
  ]);
  enemy.healthHp = 100;
  result = advanceSimulation(state, STEP, idle);
  expect(enemy.healthHp).toBe(100);
  expect(enemy.selfHealIndex).toBe(2);
  expect(result.events.filter((event) => event.kind === "enemy-healed")).toHaveLength(0);
  enemy.healthHp = 5;
  result = advanceSimulation(state, STEP, idle);
  expect(enemy.healthHp).toBe(35);
  expect(enemy.selfHealIndex).toBe(3);
  expect(result.events.filter((event) => event.kind === "enemy-healed")).toMatchObject([
    { amountHp: 30 },
  ]);
  enemy.healthHp = 5;
  result = advanceSimulation(state, STEP, idle);
  expect(enemy.healthHp).toBe(5);
  expect(enemy.selfHealIndex).toBe(3);
  expect(result.events).toHaveLength(0);

  const clampConfig: EncounterConfig = {
    ...healedConfig,
    archetypes: {
      ...healedConfig.archetypes,
      [PRIMARY.id]: {
        ...healedConfig.archetypes[PRIMARY.id]!,
        selfHeal: { amountHp: 60, atHpFractions: [0.75] },
      },
    },
  };
  const clamped = start(clampConfig, 7);
  clamped.enemies[0]!.healthHp = 70;
  const clampResult = advanceSimulation(clamped, STEP, idle);
  expect(clamped.enemies[0]!.healthHp).toBe(100);
  expect(
    clampResult.events.find((event) => event.kind === "enemy-healed"),
  ).toMatchObject({ amountHp: 30 });
});

test("phase healPerLivingMinion heals per live owner-spawned matching minion on its schedule, reset on phase entry", () => {
  const config = makeConfig(
    [
      {
        ...basePhase(),
        id: "phase-0",
        spawns: [spawn({ count: 2 })],
        healPerLivingMinion: {
          archetypeIds: ["hazard"],
          amountHp: 100,
          firstAfterSeconds: 0.5,
          everySeconds: 0.5,
        },
      },
    ],
    {},
  );
  const healthConfig: EncounterConfig = {
    ...config,
    archetypes: {
      ...config.archetypes,
      [PRIMARY.id]: {
        ...config.archetypes[PRIMARY.id]!,
        health: { maxHealthHp: 1000, progression: { kind: "none" } },
      },
    },
  };
  const dueSteps = Math.round(0.5 / STEP);
  const state = start(healthConfig, 7);
  const boss = primaryOf(state)!;
  boss.healthHp = 500;
  step(state, dueSteps - 1);
  expect(boss.healthHp).toBe(500);
  let result = advanceSimulation(state, STEP, idle);
  expect(boss.healthHp).toBe(700);
  expect(result.events.filter((event) => event.kind === "enemy-healed")).toMatchObject([
    { kind: "enemy-healed", enemyId: boss.id, amountHp: 200 },
  ]);
  step(state, dueSteps - 1);
  result = advanceSimulation(state, STEP, idle);
  expect(boss.healthHp).toBe(900);
  expect(result.events.filter((event) => event.kind === "enemy-healed")).toMatchObject([
    { amountHp: 200 },
  ]);
  step(state, dueSteps - 1);
  result = advanceSimulation(state, STEP, idle);
  expect(boss.healthHp).toBe(1000);
  expect(result.events.filter((event) => event.kind === "enemy-healed")).toMatchObject([
    { amountHp: 100 },
  ]);

  const partial = start(healthConfig, 7);
  const partialBoss = primaryOf(partial)!;
  partialBoss.healthHp = 500;
  const oneVictim = minions(partial)[0]!;
  partial.enemies = partial.enemies.filter((enemy) => enemy !== oneVictim);
  step(partial, dueSteps);
  expect(partialBoss.healthHp).toBe(600);
  for (const enemy of minions(partial))
    partial.enemies = partial.enemies.filter((candidate) => candidate !== enemy);
  step(partial, dueSteps);
  expect(partialBoss.healthHp).toBe(600);

  const resetConfig: EncounterConfig = {
    ...healthConfig,
    archetypes: {
      ...healthConfig.archetypes,
      [PRIMARY.id]: {
        ...healthConfig.archetypes[PRIMARY.id]!,
        phases: [
          {
            ...healthConfig.archetypes[PRIMARY.id]!.phases[0]!,
            id: "phase-0",
            exitAfterSeconds: STEP,
            spawns: [spawn({ count: 1 })],
            healPerLivingMinion: undefined,
          },
          {
            ...healthConfig.archetypes[PRIMARY.id]!.phases[0]!,
            id: "phase-1",
            enterAtHpFraction: 0.5,
            exitAfterSeconds: null,
            spawns: [spawn({ count: 1 })],
            healPerLivingMinion: {
              archetypeIds: ["hazard"],
              amountHp: 100,
              firstAfterSeconds: 0.3,
              everySeconds: 1,
            },
          },
        ],
      },
    },
  };
  const reset = start(resetConfig, 7);
  const resetBoss = primaryOf(reset)!;
  resetBoss.healthHp = 500;
  step(reset); // enters phase 1 at STEP
  expect(resetBoss.phaseIndex).toBe(1);
  const resetDueSteps = Math.round(0.3 / STEP);
  step(reset, resetDueSteps - 1);
  expect(resetBoss.healthHp).toBe(500);
  step(reset);
  expect(resetBoss.healthHp).toBe(600);
});
