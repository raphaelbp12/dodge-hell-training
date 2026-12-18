import { expect, test } from "vitest";
import { AUTHORED_MONSTER_FILES, AUTHORED_PROJECTILES } from "../config/data";
import { ENCOUNTER_CONFIG, ENCOUNTER_CONFIGS, validateEncounterConfig, type EncounterConfig, type PhaseSpawnSpec, type PhaseSpec } from "../config/encounter";
import { archetypeFromAuthored } from "../config/encounter/authored";
import { validateArchetypes } from "../config/validate/monster";
import { advanceSimulation, createSimulation } from "./simulation";
import { IDLE_INPUT as idle, STEP_SECONDS as STEP } from "./test-support";

// Plan V60 DC-V60-2, DC-V60-7 to DC-V60-9: a phase with `exitWhenSpawnsDestroyed` also ends on the step the last
// of its own `spawns` is destroyed, before its `exitAfterSeconds` and without waiting out the minimum dwell time.
const QUEEN = ENCOUNTER_CONFIGS["killer-bee-queen"];
const BOSS = QUEEN.archetypes[QUEEN.primaryArchetypeId];
const SEED = 20261218;
const EXIT_SECONDS = 5;
const NEXT_WINDOW_SECONDS = 1;
const WORKERS = 2;

const workers = (despawnOnExit = true): PhaseSpawnSpec => ({
  archetypeId: "small-worker-bee",
  count: WORKERS,
  despawnOnExit,
  startPhaseIndex: 0,
  placement: { kind: "ring-around-owner", radiusTiles: 3 },
});

/** A silent two-phase boss. The second phase repeats the entry fraction 1, so only the dwell gate holds the first. */
function phases(first: Partial<PhaseSpec>, boss = BOSS, second: Partial<PhaseSpec> = {}): readonly PhaseSpec[] {
  const base = { ...boss.phases[0], attacks: [], subPhases: null, movement: { kind: "stationary" as const } };
  return [
    { ...base, id: "furnace", exitAfterSeconds: EXIT_SECONDS, spawns: [workers()], exitWhenSpawnsDestroyed: true, ...first },
    { ...base, id: "next", exitAfterSeconds: null, spawns: null, invulnerableOnEnterSeconds: NEXT_WINDOW_SECONDS, ...second },
  ];
}

function configWith(first: Partial<PhaseSpec> = {}): EncounterConfig {
  return { ...QUEEN, archetypes: { ...QUEEN.archetypes, [BOSS.id]: { ...BOSS, spawnWaves: undefined, phases: phases(first) } } };
}

type State = ReturnType<typeof createSimulation>;
const boss = (state: State) => state.enemies.find((enemy) => enemy.archetypeId === BOSS.id)!;
const minions = (state: State) => state.enemies.filter((enemy) => enemy.archetypeId === "small-worker-bee");
const start = (config: EncounterConfig, options?: Parameters<typeof createSimulation>[2]) => {
  const state = createSimulation(config, SEED, options);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  state.player.positionTiles = { x: 0, y: 14 };
  return state;
};
const step = (state: State, count = 1) => {
  for (let i = 0; i < count; i++) advanceSimulation(state, STEP, idle);
};
/** A weapon kill removes the minion from play before the phase transitions; the test does the same. */
const destroy = (state: State, victims: State["enemies"]) => {
  state.enemies = state.enemies.filter((enemy) => !victims.includes(enemy));
};

test("the phase does not end on its entry step nor while one spawn lives, and ends on the step the last one dies", () => {
  const state = start(configWith());
  expect(minions(state)).toHaveLength(WORKERS);
  step(state);
  expect(boss(state).phaseIndex).toBe(0);
  destroy(state, [minions(state)[0]]);
  step(state, 3);
  expect(boss(state).phaseIndex).toBe(0);
  destroy(state, minions(state));
  step(state);
  expect(boss(state).phaseIndex).toBe(1);
  expect(state.elapsedSeconds).toBeLessThan(EXIT_SECONDS);
  // The next phase's own invulnerability window starts at the exit.
  expect(boss(state).invulnerableUntilSeconds).toBeCloseTo(state.elapsedSeconds + NEXT_WINDOW_SECONDS, 10);
});

test("with a spawn alive the phase ends at exitAfterSeconds, and a spawn kept on exit is still alive in the next phase", () => {
  const state = start(configWith({ spawns: [workers(false)] }));
  const lastStep = Math.round(EXIT_SECONDS / STEP);
  step(state, lastStep - 1);
  expect(boss(state).phaseIndex).toBe(0);
  step(state);
  expect(boss(state).phaseIndex).toBe(1);
  expect(minions(state)).toHaveLength(WORKERS);
});

test("without the field, destroying every spawn changes nothing", () => {
  const state = start(configWith({ exitWhenSpawnsDestroyed: undefined }));
  destroy(state, minions(state));
  step(state, 10);
  expect(boss(state).phaseIndex).toBe(0);
});

test("a live minion of the same archetype owned by another enemy does not hold the phase", () => {
  const state = start(configWith());
  const other = { ...minions(state)[0], id: 9999, spawnedByEnemyId: 9998 };
  destroy(state, minions(state));
  state.enemies.push(other);
  step(state);
  expect(boss(state).phaseIndex).toBe(1);
});

test("a spawn of another archetype owned by the boss does not hold the phase", () => {
  const state = start(configWith());
  const stray = { ...minions(state)[0], id: 9999, archetypeId: "orrery-lamp" };
  destroy(state, minions(state));
  state.enemies.push(stray);
  step(state);
  expect(boss(state).phaseIndex).toBe(1);
});

test("a looped drill of the phase leaves it through the early exit and re-enters it with fresh spawns", () => {
  const state = start(configWith(), { drill: { phaseIndices: [0], loop: true } });
  const oldIds = minions(state).map((enemy) => enemy.id);
  destroy(state, minions(state));
  step(state);
  expect(boss(state).phaseIndex).toBe(0);
  expect(boss(state).phaseEnteredAtSeconds).toBeCloseTo(state.elapsedSeconds, 10);
  expect(minions(state)).toHaveLength(WORKERS);
  expect(minions(state).some((enemy) => oldIds.includes(enemy.id))).toBe(false);
  expect(state.phase).toBe("playing");
});

test("a drill that does not loop clears through the early exit", () => {
  const state = start(configWith(), { drill: { phaseIndices: [0], loop: false } });
  destroy(state, minions(state));
  step(state);
  expect(state.phase).toBe("cleared");
});

// The runtime validator, on a hand-built configuration. A shipped non-default encounter does not validate on its
// own, so the default encounter carries the phases and borrows a minion with health and one without, moved to the
// centre so that they spawn inside its arena.
const PRIMARY = ENCOUNTER_CONFIG.archetypes[ENCOUNTER_CONFIG.primaryArchetypeId];
const CENTRE = { x: 0, y: 0 };
function validatorConfig(first: Partial<PhaseSpec> = {}, second: Partial<PhaseSpec> = {}, only = false): EncounterConfig {
  const built = phases(first, PRIMARY, second);
  return {
    ...ENCOUNTER_CONFIG,
    archetypes: {
      ...ENCOUNTER_CONFIG.archetypes,
      [PRIMARY.id]: { ...PRIMARY, phases: only ? [built[0]] : built },
      "small-worker-bee": { ...QUEEN.archetypes["small-worker-bee"], spawnTiles: CENTRE },
      "orrery-lamp": { ...ENCOUNTER_CONFIGS["orrery"].archetypes["orrery-lamp"], spawnTiles: CENTRE },
    },
  };
}

test.each([
  ["a null exitAfterSeconds", { exitAfterSeconds: null }, { enterAtHpFraction: 0.5 }],
  ["no phase-level spawns", { spawns: null }, {}],
  ["an empty spawn list", { spawns: [] }, {}],
  ["a spawned archetype without health", { spawns: [{ ...workers(), archetypeId: "orrery-lamp" }] }, {}],
  ["a value other than true", { exitWhenSpawnsDestroyed: false as unknown as true }, {}],
] as const)("validateEncounterConfig rejects exitWhenSpawnsDestroyed with %s", (_name, first, second) => {
  expect(() => validateEncounterConfig(validatorConfig(first as Partial<PhaseSpec>, second))).toThrow(/exitWhenSpawnsDestroyed/);
});

test("validateEncounterConfig accepts the field on a well-formed phase and rejects it on the last phase", () => {
  expect(() => validateEncounterConfig(validatorConfig())).not.toThrow();
  expect(() => validateEncounterConfig(validatorConfig({}, {}, true))).toThrow(/exitWhenSpawnsDestroyed/);
});

// DC-V60-8 (added after review): the early exit looks at owner and archetype only, so the validators refuse the
// field when the same boss also spawns that archetype from a source the exit does not count and may leave alive.
const subPhase = { id: "sub", durationSeconds: 1, telegraphSeconds: 0, invulnerableOnEnterSeconds: 0, movement: null, attacks: [], spawns: [workers()] };
const wave = { archetypeId: "small-worker-bee", firstSpawnSeconds: 1, everySeconds: 1, patterns: [[CENTRE]], maxConcurrent: 1 };
/** Earlier phase, the furnace phase with the field, then a last phase. */
function threePhases(earlier: Partial<PhaseSpec>, furnace: Partial<PhaseSpec> = {}): EncounterConfig {
  const [first, last] = phases(furnace, PRIMARY);
  const config = validatorConfig();
  return {
    ...config,
    archetypes: {
      ...config.archetypes,
      [PRIMARY.id]: { ...PRIMARY, phases: [{ ...last, id: "earlier", exitAfterSeconds: EXIT_SECONDS, spawns: [workers()], ...earlier }, first, last] },
    },
  };
}

test("validateEncounterConfig rejects exitWhenSpawnsDestroyed when the phase's own sub-phase spawns the archetype", () => {
  expect(() => validateEncounterConfig(validatorConfig({ subPhases: [subPhase] }))).toThrow(/sub-phase/);
});

test("validateEncounterConfig rejects exitWhenSpawnsDestroyed when the archetype's spawn waves spawn the archetype", () => {
  const config = validatorConfig();
  const withWave = { ...config, archetypes: { ...config.archetypes, [PRIMARY.id]: { ...config.archetypes[PRIMARY.id], spawnWaves: [wave] } } };
  expect(() => validateEncounterConfig(withWave)).toThrow(/spawn wave/);
});

test.each([
  ["a phase-level spawn", { spawns: [workers(false)] }],
  ["a sub-phase spawn", { spawns: null, subPhases: [{ ...subPhase, spawns: [workers(false)] }] }],
] as const)("validateEncounterConfig rejects exitWhenSpawnsDestroyed after an earlier phase's %s kept on exit", (_name, earlier) => {
  expect(() => validateEncounterConfig(threePhases(earlier as Partial<PhaseSpec>))).toThrow(/earlier phase/);
});

test("validateEncounterConfig accepts exitWhenSpawnsDestroyed after an earlier phase's spawn that despawns on exit", () => {
  expect(() => validateEncounterConfig(threePhases({ spawns: [workers(true)] }))).not.toThrow();
  expect(() => validateEncounterConfig(threePhases({ spawns: null, subPhases: [subPhase] }))).not.toThrow();
});

// Authored data.
type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
function authored(edit: (phases: Json[], archetype: Json) => void) {
  const files = structuredClone(AUTHORED_MONSTER_FILES) as Json;
  const source = files["killer-bee-queen"].phases[0] as Json;
  const base = { ...source, subPhases: null, attacks: [] };
  const phases: Json[] = [
    {
      ...base,
      id: "furnace",
      exitAfterSeconds: EXIT_SECONDS,
      exitWhenSpawnsDestroyed: true,
      spawns: [{ archetype: "small-worker-bee", count: WORKERS, despawnOnExit: true, startPhaseIndex: 0, placement: { kind: "ring-around-owner", radiusTiles: 3 } }],
    },
    { ...base, id: "next", exitAfterSeconds: null, spawns: null },
  ];
  files["killer-bee-queen"].phases = phases;
  delete files["killer-bee-queen"].spawnWaves;
  edit(phases, files["killer-bee-queen"]);
  return () => validateArchetypes({ archetypes: files }, new Set(Object.keys(AUTHORED_PROJECTILES)), 9999);
}

test("authored data reads the field and leaves the key out of a phase that does not author it", () => {
  const read = authored(() => {})()["killer-bee-queen"];
  expect(read.phases[0].exitWhenSpawnsDestroyed).toBe(true);
  expect("exitWhenSpawnsDestroyed" in read.phases[1]).toBe(false);
});

test.each([false, "true", 1, null])("authored data rejects the value %j", (value) => {
  expect(authored((phases) => (phases[0].exitWhenSpawnsDestroyed = value))).toThrow(/exitWhenSpawnsDestroyed/);
});

test("authored data rejects the field without exitAfterSeconds, without spawns, on the last phase and with a minion without health", () => {
  expect(authored((phases) => Object.assign(phases[0], { exitAfterSeconds: null }) && (phases[1].enterAtHpFraction = 0.5))).toThrow(
    /exitWhenSpawnsDestroyed/,
  );
  expect(authored((phases) => (phases[0].spawns = null))).toThrow(/exitWhenSpawnsDestroyed/);
  // The last phase is otherwise well formed, so only the last-phase rule can reject it.
  expect(
    authored((phases) => Object.assign(phases[1], { exitAfterSeconds: EXIT_SECONDS, spawns: phases[0].spawns, exitWhenSpawnsDestroyed: true })),
  ).toThrow(/exitWhenSpawnsDestroyed/);
  expect(authored((phases) => (phases[0].spawns[0].archetype = "orrery-lamp"))).toThrow(/exitWhenSpawnsDestroyed/);
});

const authoredSpawn = (despawnOnExit: boolean): Json => ({
  archetype: "small-worker-bee",
  count: WORKERS,
  despawnOnExit,
  startPhaseIndex: 0,
  placement: { kind: "ring-around-owner", radiusTiles: 3 },
});
const authoredSub = (despawnOnExit = true): Json => ({
  id: "sub",
  durationSeconds: 1,
  telegraphSeconds: 0,
  invulnerableOnEnterSeconds: 0,
  movement: null,
  attacks: [],
  spawns: [authoredSpawn(despawnOnExit)],
});
/** Puts an earlier phase in front of the furnace phase; the old last phase stays last. */
const withEarlier = (edit: (earlier: Json) => void) => (phases: Json[]) => {
  const earlier = { ...phases[1], id: "earlier", exitAfterSeconds: EXIT_SECONDS, spawns: [authoredSpawn(true)] };
  edit(earlier);
  phases.unshift(earlier);
};

test("authored data rejects exitWhenSpawnsDestroyed when the phase's own sub-phase spawns the archetype", () => {
  expect(authored((phases) => (phases[0].subPhases = [authoredSub()]))).toThrow(/sub-phase/);
});

test("authored data rejects exitWhenSpawnsDestroyed when the archetype's spawn waves spawn the archetype", () => {
  const wave = { archetype: "small-worker-bee", firstSpawnSeconds: 1, everySeconds: 1, patterns: [[{ x: 0, y: 0 }]], maxConcurrent: 1 };
  expect(authored((_phases, archetype) => (archetype.spawnWaves = [wave]))).toThrow(/spawn wave/);
});

test.each([
  ["a phase-level spawn", (earlier: Json) => (earlier.spawns = [authoredSpawn(false)])],
  ["a sub-phase spawn", (earlier: Json) => Object.assign(earlier, { spawns: null, subPhases: [authoredSub(false)] })],
])("authored data rejects exitWhenSpawnsDestroyed after an earlier phase's %s kept on exit", (_name, edit) => {
  expect(authored(withEarlier(edit))).toThrow(/earlier phase/);
});

test("authored data accepts exitWhenSpawnsDestroyed after an earlier phase's spawn that despawns on exit", () => {
  expect(authored(withEarlier(() => {}))).not.toThrow();
  expect(authored(withEarlier((earlier) => Object.assign(earlier, { spawns: null, subPhases: [authoredSub()] })))).not.toThrow();
});

// The three refused sources name one archetype. Every other source of the same boss stays legal, and a refused
// source is found wherever it stands in its list, also beside a sub-phase that spawns nothing.
const lamp: PhaseSpawnSpec = { ...workers(false), archetypeId: "orrery-lamp" };
const lampWave = { ...wave, archetypeId: "orrery-lamp" };
const quietSub = { ...subPhase, id: "quiet", spawns: null };
const lampSub = { ...subPhase, id: "lamp", spawns: [lamp] };
const withWaves = (config: EncounterConfig, spawnWaves: (typeof wave)[]): EncounterConfig => ({
  ...config,
  archetypes: { ...config.archetypes, [PRIMARY.id]: { ...config.archetypes[PRIMARY.id], spawnWaves } },
});

test("validateEncounterConfig accepts sources of another archetype, and the phase's own spawns kept on exit", () => {
  expect(() => validateEncounterConfig(validatorConfig({ spawns: [workers(false)] }))).not.toThrow();
  expect(() => validateEncounterConfig(validatorConfig({ subPhases: [quietSub, lampSub] }))).not.toThrow();
  expect(() => validateEncounterConfig(withWaves(validatorConfig(), [lampWave]))).not.toThrow();
  expect(() => validateEncounterConfig(threePhases({ spawns: [lamp], subPhases: [quietSub, lampSub] }))).not.toThrow();
});

test("validateEncounterConfig accepts every source on a phase without the field", () => {
  const config = validatorConfig({ exitWhenSpawnsDestroyed: undefined, subPhases: [subPhase] });
  expect(() => validateEncounterConfig(config)).not.toThrow();
});

test("validateEncounterConfig finds a refused source beside harmless ones", () => {
  expect(() => validateEncounterConfig(validatorConfig({ subPhases: [quietSub, lampSub, { ...subPhase, spawns: [lamp, workers()] }] }))).toThrow(/sub-phase/);
  expect(() => validateEncounterConfig(withWaves(validatorConfig(), [lampWave, wave]))).toThrow(/spawn wave/);
  expect(() => validateEncounterConfig(threePhases({ spawns: [lamp, workers(false)] }))).toThrow(/earlier phase/);
  expect(() => validateEncounterConfig(validatorConfig({ spawns: [workers(), lamp] }))).toThrow(/every spawned archetype to have health/);
  expect(() => validateEncounterConfig(validatorConfig({ spawns: [{ ...workers(), archetypeId: "nobody" }] }))).toThrow(/every spawned archetype to have health/);
});

const authoredLamp: Json = { ...authoredSpawn(false), archetype: "orrery-lamp" };
const authoredQuietSub: Json = { ...authoredSub(), id: "quiet", spawns: null };
const authoredLampSub: Json = { ...authoredSub(), id: "lamp", spawns: [authoredLamp] };
const authoredWave: Json = { archetype: "small-worker-bee", firstSpawnSeconds: 1, everySeconds: 1, patterns: [[{ x: 0, y: 0 }]], maxConcurrent: 1 };
const authoredLampWave: Json = { ...authoredWave, archetype: "orrery-lamp" };

test("authored data accepts sources of another archetype, and the phase's own spawns kept on exit", () => {
  expect(authored((phases) => (phases[0].spawns = [authoredSpawn(false)]))).not.toThrow();
  expect(authored((phases) => (phases[0].subPhases = [authoredQuietSub, authoredLampSub]))).not.toThrow();
  expect(authored((_phases, archetype) => (archetype.spawnWaves = [authoredLampWave]))).not.toThrow();
  expect(authored(withEarlier((earlier) => Object.assign(earlier, { spawns: [authoredLamp], subPhases: [authoredQuietSub, authoredLampSub] })))).not.toThrow();
});

test("authored data accepts every source on a phase without the field", () => {
  const edit = (phases: Json[]) => {
    delete phases[0].exitWhenSpawnsDestroyed;
    phases[0].subPhases = [authoredSub()];
  };
  expect(authored(edit)).not.toThrow();
});

test("authored data finds a refused source beside harmless ones, and names the phase and the reason", () => {
  const mixedSub = { ...authoredSub(), spawns: [authoredLamp, authoredSpawn(true)] };
  expect(authored((phases) => (phases[0].subPhases = [authoredQuietSub, authoredLampSub, mixedSub]))).toThrow(/sub-phase/);
  expect(authored((_phases, archetype) => (archetype.spawnWaves = [authoredLampWave, authoredWave]))).toThrow(/spawn wave/);
  expect(authored(withEarlier((earlier) => (earlier.spawns = [authoredLamp, authoredSpawn(false)])))).toThrow(/earlier phase/);
  expect(authored((phases) => (phases[0].spawns = null))).toThrow(/needs phase-level spawns/);
  expect(
    authored((phases) => Object.assign(phases[1], { exitAfterSeconds: EXIT_SECONDS, spawns: phases[0].spawns, exitWhenSpawnsDestroyed: true })),
  ).toThrow(/phases\[1\]\.exitWhenSpawnsDestroyed.*last phase/);
});

test("the field reaches the running configuration, and only on the phase that authors it", () => {
  const built = archetypeFromAuthored(authored(() => {})()["killer-bee-queen"]);
  expect(built.phases[0].exitWhenSpawnsDestroyed).toBe(true);
  expect("exitWhenSpawnsDestroyed" in built.phases[1]).toBe(false);
});

test("with two spawned archetypes, one live minion of either holds the phase", () => {
  const state = start(configWith({ spawns: [workers(), { ...workers(), archetypeId: "red-killer-bee" }] }));
  const big = state.enemies.filter((enemy) => enemy.archetypeId === "red-killer-bee");
  expect(big).toHaveLength(WORKERS);
  destroy(state, big);
  step(state);
  expect(boss(state).phaseIndex).toBe(0);
  destroy(state, minions(state));
  step(state);
  expect(boss(state).phaseIndex).toBe(1);
});
