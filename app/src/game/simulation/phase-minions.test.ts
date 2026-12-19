import { expect, test } from "vitest";
import { archetypeOf, primaryArchetype, type EncounterConfig, type PhaseSpawnSpec, type PhaseSpec } from "../config/encounter";
import { validateEncounterConfig } from "../config/encounter/validate";
import { SWARM_CONFIG } from "../../test/swarm-config";
import { forceNextSubPhase } from "./phases";
import { advanceSimulation, createSimulation } from "./simulation";
import { IDLE_INPUT, STEP_SECONDS } from "./test-support";

// A minion that leaves with its phase stays through the phase's sub-phases; one of a sub-phase leaves with that sub-phase.

const PRIMARY = primaryArchetype(SWARM_CONFIG);
const spawn = (archetypeId: string): PhaseSpawnSpec => ({
  archetypeId, count: 1, despawnOnExit: true, startPhaseIndex: 0, placement: { kind: "arena-ring", ringRadiusFraction: 0.5 },
});
const subPhase = (id: string, spawns: PhaseSpawnSpec[] | null) => ({
  id, durationSeconds: 5, telegraphSeconds: 0, invulnerableOnEnterSeconds: 0, movement: null, spawns, attacks: [],
});
const phase = (id: string, extra: Partial<PhaseSpec>): PhaseSpec => ({ ...PRIMARY.phases[0], id, attacks: [], spawns: null, ...extra });

function setup() {
  const idle = phase("idle", { exitAfterClockSeconds: undefined });
  const config: EncounterConfig = {
    ...SWARM_CONFIG,
    spawns: { ...SWARM_CONFIG.spawns, everySeconds: null, placement: { rule: "arena-center" } },
    archetypes: {
      [PRIMARY.id]: {
        ...PRIMARY,
        phases: [
          phase("a", { exitAfterClockSeconds: 2, spawns: [{ ...spawn("phaseHelper"), staysThroughSubPhases: true }, spawn("phaseDefault")], subPhases: [subPhase("one", [spawn("subHelper")]), subPhase("two", null)] }),
          phase("b", {}),
        ],
      },
      phaseHelper: { ...PRIMARY, id: "phaseHelper", phases: [idle] },
      phaseDefault: { ...PRIMARY, id: "phaseDefault", phases: [idle] },
      subHelper: { ...PRIMARY, id: "subHelper", phases: [idle] },
    },
  };
  validateEncounterConfig(config);
  const state = createSimulation(config, 5);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  return state;
}
const ids = (state: ReturnType<typeof setup>) => state.enemies.map((enemy) => enemy.archetypeId).filter((id) => id !== PRIMARY.id);

test("a phase minion with staysThroughSubPhases outlives a change of sub-phase, one without it and a sub-phase's minion do not, and the phase's end removes both", () => {
  const state = setup();
  const boss = state.enemies.find((enemy) => enemy.archetypeId === PRIMARY.id)!;
  expect(ids(state).sort()).toEqual(["phaseDefault", "phaseHelper", "subHelper"]);
  forceNextSubPhase(state, boss, archetypeOf(state.config, PRIMARY.id));
  expect(ids(state)).toEqual(["phaseHelper"]);
  for (let step = 0; step < 3 * 60; step++) advanceSimulation(state, STEP_SECONDS, IDLE_INPUT);
  expect(boss.phaseIndex).toBe(1);
  expect(ids(state)).toEqual([]);
});
