import { expect, test } from "vitest";
import { cloneSimulation } from "../bot/bot";
import { primaryArchetype, type AttackMarks, type EncounterConfig, type MarkedAttackSpec, type PhaseSpec } from "../config/encounter";
import { validateEncounterConfig } from "../config/encounter/validate";
import { SWARM_CONFIG } from "../../test/swarm-config";
import { nextSeed } from "./random";
import { advanceSimulation, createSimulation } from "./simulation";
import { IDLE_INPUT as idle, STEP_SECONDS as STEP } from "./test-support";

// Gap E1 of docs/exalted-sanctum/engine-gaps.md: attacks that share one random place per beat.

const PRIMARY = primaryArchetype(SWARM_CONFIG);
const CENTRE = SWARM_CONFIG.arena.shape.centerTiles;
const CORNERS = [{ x: -8, y: 10 }, { x: 8, y: 10 }, { x: -8, y: -10 }, { x: 8, y: -10 }];
const ANY_CORNER = CORNERS.map((_, index) => ({ weight: 1, indices: [index] }));

type Sets = readonly Readonly<{ weight: number; indices: readonly number[] }>[];

function attack(id: string, marks: AttackMarks, randomSets: Sets = ANY_CORNER, drawGroup: string | undefined = "corner"): MarkedAttackSpec {
  return {
    id,
    projectileId: PRIMARY.phases[0].attacks[0].projectileId,
    tuningSource: "trainer-authored",
    pattern: { kind: "spread", shots: 1, arcDegrees: 0, emitterRadiusTiles: 0, aim: "arena-center" },
    marks,
    volleyOrigins: { positionsTiles: CORNERS, jitterTiles: 0, jitterSteps: 1, randomSets, ...(drawGroup && { drawGroup }) },
  };
}

function configWith(attacks: readonly MarkedAttackSpec[], subPhases: PhaseSpec["subPhases"] = null): EncounterConfig {
  const phase = { ...PRIMARY.phases[0], movement: { kind: "stationary" as const }, attacks, subPhases, spawns: null };
  const config = { ...SWARM_CONFIG, spawns: { ...SWARM_CONFIG.spawns, everySeconds: null }, archetypes: { [PRIMARY.id]: { ...PRIMARY, phases: [phase] } } };
  validateEncounterConfig(config);
  return config;
}

type Fired = Readonly<{ step: number; corner: number }>;

/** Every shot of the next `seconds`, with its step and the corner it left from. */
function run(state: ReturnType<typeof createSimulation>, seconds: number): Fired[] {
  state.debugSettings = { ...state.debugSettings, godMode: true };
  const fired: Fired[] = [];
  let nextId = state.nextShardId;
  const last = state.ticksElapsed + Math.round(seconds / STEP);
  while (state.ticksElapsed < last) {
    advanceSimulation(state, STEP, idle);
    for (const shard of state.shards)
      if (shard.id >= nextId)
        fired.push({
          step: state.ticksElapsed,
          corner: CORNERS.findIndex(({ x, y }) => x + CENTRE.x === shard.spawnPositionTiles.x && y + CENTRE.y === shard.spawnPositionTiles.y),
        });
    nextId = state.nextShardId;
  }
  return fired;
}

const at = (fired: readonly Fired[], seconds: number) =>
  fired.filter(({ step }) => step === Math.max(1, Math.round(seconds / STEP))).map(({ corner }) => corner);

const WARNING: AttackMarks = { bursts: [[0]], periodSeconds: 2.4 };
const SHOTS: AttackMarks = { bursts: [[1.2, 1.6]], periodSeconds: 2.4 };
const PAIR = [attack("warning", WARNING), attack("shots", SHOTS)];

test("every volley of a beat leaves from the corner of the beat's warning", () => {
  for (const seed of [1, 2, 3]) {
    const fired = run(createSimulation(configWith(PAIR), seed), 24);
    const corners = Array.from({ length: 10 }, (_, beat) => {
      const [corner] = at(fired, 2.4 * beat);
      expect(corner).toBeGreaterThanOrEqual(0);
      expect(at(fired, 2.4 * beat + 1.2)).toEqual([corner]);
      expect(at(fired, 2.4 * beat + 1.6)).toEqual([corner]);
      return corner;
    });
    expect(new Set(corners).size).toBeGreaterThan(2);
  }
});

test("beats that overlap keep their own corners", () => {
  const marks = (offsets: number[]) => ({ bursts: [offsets], periodSeconds: 0.5 });
  const fired = run(createSimulation(configWith([attack("warning", marks([0])), attack("shots", marks([1.25, 1.75]))]), 5), 22);
  const beats = Array.from({ length: 40 }, (_, beat) => at(fired, 0.5 * beat)[0]);
  expect(new Set(beats).size).toBe(4);
  // 1.25 s and 1.75 s after a warning, two and three later warnings have already been drawn.
  for (let beat = 1; beat < 38; beat++)
    expect(at(fired, 0.5 * beat + 1.25).sort()).toEqual([beats[beat - 1], beats[beat]].sort());
});

test("an attack with an empty set stays silent on that draw, so each corner can have its own attack", () => {
  const only = (corner: number) => ANY_CORNER.map((set, index) => (index === corner ? set : { ...set, indices: [] }));
  const config = configWith([attack("warning", WARNING), ...CORNERS.map((_, corner) => attack(`shots-${corner}`, SHOTS, only(corner)))]);
  const fired = run(createSimulation(config, 8), 24);
  for (let beat = 0; beat < 10; beat++) expect(at(fired, 2.4 * beat + 1.2)).toEqual(at(fired, 2.4 * beat));
  // The warning of beat 10 fires at 24 s.
  expect(fired).toHaveLength(31);
});

test("sets are drawn in proportion to their weight", () => {
  const sets = [{ weight: 2, indices: [0] }, { weight: 1, indices: [1] }, { weight: 1, indices: [2] }];
  const fast = { bursts: [[0]], periodSeconds: 0.1 };
  const fired = [1, 2, 3, 4].flatMap((seed) => run(createSimulation(configWith([attack("a", fast, sets), attack("b", fast, sets)]), seed), 10));
  const share = (corner: number) => fired.filter((shot) => shot.corner === corner).length / fired.length;
  expect(Math.abs(share(0) - 0.5)).toBeLessThan(0.08);
  expect(Math.abs(share(1) - 0.25)).toBeLessThan(0.08);
  expect(Math.abs(share(2) - 0.25)).toBeLessThan(0.08);
});

test("a group takes one number from the generator however long it runs, and each group its own", () => {
  const groups = (names: string[]) => names.flatMap((name) => [attack(`${name}-a`, WARNING, ANY_CORNER, name), attack(`${name}-b`, SHOTS, ANY_CORNER, name)]);
  for (const names of [["one"], ["one", "two"]]) {
    const state = createSimulation(configWith(groups(names)), 4);
    let expected = state.randomSeed;
    const fired = run(state, 24);
    // Every volley also takes its two jitter numbers, as any `volleyOrigins` does.
    for (let draws = names.length + 2 * fired.length; draws > 0; draws--) expected = nextSeed(expected);
    expect(state.randomSeed).toBe(expected);
    const beats = Array.from({ length: 10 }, (_, beat) => at(fired, 2.4 * beat));
    expect(beats.some(([first, second]) => first !== (second ?? first))).toBe(names.length === 2);
  }
});

test("the same seed gives the same corners, and a copy made between warning and shots keeps them", () => {
  const config = configWith(PAIR);
  expect(run(createSimulation(config, 6), 24)).toEqual(run(createSimulation(config, 6), 24));
  expect(run(createSimulation(config, 6), 24)).not.toEqual(run(createSimulation(config, 7), 24));
  const state = createSimulation(config, 6);
  run(state, 3);
  const copies = [cloneSimulation(state), structuredClone(state)];
  const rest = run(state, 20);
  for (const copy of copies) expect(run(copy, 20)).toEqual(rest);
});

test("a phase's own group keeps its corner when a sub-phase changes between warning and shots", () => {
  const subPhase = (id: string) => ({
    id, durationSeconds: 0.7, telegraphSeconds: 0, invulnerableOnEnterSeconds: 0, movement: null, spawns: null,
    attacks: [],
  });
  const config = configWith(PAIR, [subPhase("a"), subPhase("b")]);
  expect(run(createSimulation(config, 6), 24)).toEqual(run(createSimulation(configWith(PAIR), 6), 24));
});

test("the group of a later sub-phase reads its own clocks, after the phase's attacks", () => {
  const base = { telegraphSeconds: 0, invulnerableOnEnterSeconds: 0, movement: null, spawns: null };
  const config = configWith(
    [attack("plain", { bursts: [[0]] }, ANY_CORNER, "")],
    [
      { ...base, id: "quiet", durationSeconds: 1, attacks: [] },
      { ...base, id: "corner", durationSeconds: 9, attacks: PAIR },
    ],
  );
  const fired = run(createSimulation(config, 6), 9).filter(({ step }) => step * STEP >= 1);
  expect(fired.length).toBeGreaterThanOrEqual(9);
  for (let beat = 0; beat < 3; beat++) {
    const corners = fired.slice(3 * beat, 3 * beat + 3).map(({ corner }) => corner);
    expect(new Set(corners).size).toBe(1);
  }
});

test("the runtime validator checks the draw groups of a phase and of each sub-phase", () => {
  const subPhase = { id: "s", durationSeconds: 1, telegraphSeconds: 0, invulnerableOnEnterSeconds: 0, movement: null, spawns: null };
  expect(() => configWith(PAIR.slice(0, 1))).toThrow('drawGroup "corner" is used by one attack only');
  expect(() => configWith([], [{ ...subPhase, attacks: PAIR.slice(0, 1) }])).toThrow('drawGroup "corner" is used by one attack only');
  expect(() => configWith(PAIR, [{ ...subPhase, attacks: PAIR }])).toThrow('drawGroup "corner" is already used by the phase');
});

// Gap E16: `neverRepeats` keeps a beat from drawing the set the beat before drew.
function neverAttack(id: string, marks: AttackMarks, randomSets: Sets = ANY_CORNER): MarkedAttackSpec {
  const base = attack(id, marks, randomSets);
  return { ...base, volleyOrigins: { ...base.volleyOrigins!, neverRepeats: true } };
}
const FAST: AttackMarks = { bursts: [[0]], periodSeconds: 0.5 };

test("with neverRepeats 200 beats never repeat a corner, every corner is drawn and two attacks agree", () => {
  const fired = run(createSimulation(configWith([neverAttack("a", FAST), neverAttack("b", FAST)]), 11), 100);
  const beats = Array.from({ length: 200 }, (_, beat) => at(fired, 0.5 * beat));
  for (const [beat, corners] of beats.entries()) {
    expect(corners).toHaveLength(2);
    expect(corners[0]).toBe(corners[1]);
    if (beat > 0) expect(corners[0]).not.toBe(beats[beat - 1][0]);
  }
  expect(new Set(beats.map(([corner]) => corner)).size).toBe(4);
});

test("neverRepeats depends on the seed, honours the weights and avoids the previous set even when it is the heaviest", () => {
  const corners = (seed: number) => run(createSimulation(configWith([neverAttack("a", FAST), neverAttack("b", FAST)]), seed), 20).map(({ corner }) => corner);
  expect(corners(1)).not.toEqual(corners(2));
  const heavy = [{ weight: 1000, indices: [0] }, { weight: 1, indices: [1] }];
  const fired = run(createSimulation(configWith([neverAttack("a", FAST, heavy), neverAttack("b", FAST, heavy)]), 3), 10);
  expect(fired.map(({ corner }) => corner).slice(0, 8)).toEqual(expect.arrayContaining([0, 1]));
  const beats = Array.from({ length: 20 }, (_, beat) => at(fired, 0.5 * beat)[0]);
  beats.slice(1).forEach((corner, index) => expect(corner).not.toBe(beats[index]));
});

test("neverRepeats answers for a beat whichever attack asks first", () => {
  // The shots' beat 1 comes before the warning's beat 1, so the second attack asks first there.
  const late: AttackMarks = { bursts: [[0.4]], periodSeconds: 0.5 };
  const lateFirst = run(createSimulation(configWith([neverAttack("late", late), neverAttack("early", FAST)]), 6), 20);
  const earlyFirst = run(createSimulation(configWith([neverAttack("early", FAST), neverAttack("late", late)]), 6), 20);
  expect(at(lateFirst, 0.5 * 7)).toEqual(at(earlyFirst, 0.5 * 7));
  expect(at(lateFirst, 0.5 * 7 + 0.4)).toEqual(at(lateFirst, 0.5 * 7));
});
