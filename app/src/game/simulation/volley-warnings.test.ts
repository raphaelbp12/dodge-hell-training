import { expect, test } from "vitest";
import { AUTHORED_MONSTER_FILES, AUTHORED_PROJECTILES } from "../config/data";
import { ENCOUNTER_CONFIG, encounterConfigOf, validateEncounterConfig, type AttackSpec, type EncounterConfig } from "../config/encounter";
import { validateArchetypes } from "../config/validate/monster";
import { advanceSimulation, createSimulation } from "./simulation";
import { IDLE_INPUT as idle } from "./test-support";
import { volleyWarningsOf } from "./volley-warnings";

// Plan V59 DC-V59-29: a volley fired from an authored arena position is announced at that position before it fires.
// "Step n" is the n-th fixed update, at n/60 s.

const CONFIG = { ...encounterConfigOf("orrery"), surviveSeconds: undefined };
const STEP = CONFIG.simulation.fixedStepSeconds;
const core = AUTHORED_MONSTER_FILES["orrery-core"] as unknown as {
  phases: { attacks: { id: string; volleyOrigins?: { warningSeconds?: number } }[] }[];
};
/** Eclipse is Orrery's third phase (DC-V59-30). */
const ECLIPSE = 2;
const WARNING_SECONDS =core.phases[ECLIPSE].attacks.find((attack) => attack.id === "flare-slow-a")!.volleyOrigins!.warningSeconds!;
/** Eclipse's first flare: its 3 s telegraph, then the attack's 12 s delay. */
const FIRST_FLARE_STEP = 900;
const WARNING_STEPS = WARNING_SECONDS / STEP;

function eclipseAt(step: number) {
  const state = createSimulation(CONFIG, 7, { drill: { phaseIndices: [ECLIPSE], loop: true } });
  state.debugSettings = { ...state.debugSettings, godMode: true };
  while (state.ticksElapsed < step) advanceSimulation(state, STEP, idle);
  return state;
}
const spots = (step: number) =>
  volleyWarningsOf(eclipseAt(step))
    .map((warning) => `${warning.positionTiles.x},${warning.positionTiles.y}`)
    .sort();

test("only the two slow flare attacks carry a warning, of 1.5 s", () => {
  const warned = core.phases[ECLIPSE].attacks.filter((attack) => attack.volleyOrigins?.warningSeconds !== undefined);
  expect(warned.map((attack) => attack.id)).toEqual(["flare-slow-a", "flare-slow-b"]);
  expect(WARNING_SECONDS).toBe(1.5);
});

test("no flare is announced earlier than its warning time", () => {
  expect(spots(1)).toEqual([]);
  expect(spots(FIRST_FLARE_STEP - WARNING_STEPS - 2)).toEqual([]);
});

test("the first flares are announced east and west of the Sun, and the announcement ends when they fire", () => {
  expect(spots(FIRST_FLARE_STEP - WARNING_STEPS + 2)).toEqual(["-5,0", "5,0"]);
  expect(spots(FIRST_FLARE_STEP - 1)).toEqual(["-5,0", "5,0"]);
  expect(spots(FIRST_FLARE_STEP)).toEqual([]);
});

test("the next flares are announced south and north", () => {
  const next = FIRST_FLARE_STEP + 180;
  expect(spots(next - WARNING_STEPS - 2)).toEqual([]);
  expect(spots(next - 1)).toEqual(["0,-5", "0,5"]);
});

test("a warning's progress runs from 0 to 1 over its time", () => {
  const at = (step: number) => volleyWarningsOf(eclipseAt(step))[0].progress;
  expect(at(FIRST_FLARE_STEP - WARNING_STEPS + 2)).toBeCloseTo(2 / WARNING_STEPS, 6);
  expect(at(FIRST_FLARE_STEP - WARNING_STEPS / 2)).toBeCloseTo(0.5, 6);
  expect(at(FIRST_FLARE_STEP - 1)).toBeCloseTo(1 - 1 / WARNING_STEPS, 6);
});

test("an encounter without warned origins announces nothing", () => {
  const state = createSimulation(encounterConfigOf("loom"), 7);
  for (let i = 0; i < 120; i++) advanceSimulation(state, STEP, idle);
  expect(volleyWarningsOf(state)).toEqual([]);
});

// Validation: the warned position must be the one the volley uses, at a time known beforehand.
type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
function authoredFlare(edit: (attack: Json) => void) {
  const files = structuredClone(AUTHORED_MONSTER_FILES) as Json;
  edit((files["orrery-core"].phases[ECLIPSE].attacks as Json[]).find((attack) => attack.id === "flare-slow-a")!);
  return () => validateArchetypes({ archetypes: files }, new Set(Object.keys(AUTHORED_PROJECTILES)), 9999);
}

test("authored data reads the warning", () => {
  const read = authoredFlare(() => {})();
  const attack = read["orrery-core"].phases[ECLIPSE].attacks.find((entry) => entry.id === "flare-slow-a")!;
  expect(attack.volleyOrigins?.warningSeconds).toBe(WARNING_SECONDS);
  const plain = read["orrery-core"].phases[ECLIPSE].attacks.find((entry) => entry.id === "flare-fast-a")!;
  expect("warningSeconds" in plain.volleyOrigins!).toBe(false);
});

test.each([0, -1, "1.5", null])("authored data rejects the warning %j", (value) => {
  expect(authoredFlare((attack) => (attack.volleyOrigins.warningSeconds = value))).toThrow(/warningSeconds/);
});

test("authored data rejects a warning on a jittered origin or on a cadence whose next shot is not fixed", () => {
  expect(authoredFlare((attack) => (attack.volleyOrigins.jitterTiles = 1))).toThrow(/warningSeconds needs jitterTiles 0/);
  expect(
    authoredFlare((attack) => {
      attack.cadence = { kind: "probabilistic", initialDelaySeconds: 0, attemptEverySeconds: 3, successChance: 0.5, shotDelaySeconds: 1 };
    }),
  ).toThrow(/warningSeconds needs a cadence with one fixed cooldown/);
  expect(
    authoredFlare((attack) => {
      delete attack.cadence.cooldownAfterLastShotSeconds;
      attack.cadence.cooldownChoicesSeconds = [2, 3];
    }),
  ).toThrow(/warningSeconds needs a cadence with one fixed cooldown/);
});

test("authored data rejects a warning on an origin drawn at random, which is unknown until the volley fires", () => {
  expect(authoredFlare((attack) => (attack.volleyOrigins.selection = "random"))).toThrow(/warningSeconds needs origins taken in order/);
});

test("the runtime validator applies the same rules", () => {
  // The debug-tunable config validates as a whole; a shipped one shares every archetype and stops earlier.
  const primary = ENCOUNTER_CONFIG.archetypes[ENCOUNTER_CONFIG.primaryArchetypeId];
  const first = primary.phases[0];
  const base = first.attacks[0];
  if (base.cadence === undefined || base.cadence.kind === "probabilistic") throw new Error("a cadenced attack expected");
  const cadence = base.cadence;
  const withAttack = (attack: AttackSpec): EncounterConfig => ({
    ...ENCOUNTER_CONFIG,
    archetypes: { ...ENCOUNTER_CONFIG.archetypes, [primary.id]: { ...primary, phases: [{ ...first, attacks: [attack] }] } },
  });
  const origins = { positionsTiles: [{ x: 1, y: 0 }], jitterTiles: 0, jitterSteps: 1, warningSeconds: 1 };
  expect(() => validateEncounterConfig(withAttack({ ...base, volleyOrigins: origins }))).not.toThrow();
  expect(() => validateEncounterConfig(withAttack({ ...base, volleyOrigins: { ...origins, warningSeconds: 0 } }))).toThrow(/warningSeconds/);
  expect(() => validateEncounterConfig(withAttack({ ...base, volleyOrigins: { ...origins, jitterTiles: 1 } }))).toThrow(
    /warningSeconds needs jitterTiles 0/,
  );
  expect(() => validateEncounterConfig(withAttack({ ...base, volleyOrigins: { ...origins, selection: "random" } }))).toThrow(
    /warningSeconds needs origins taken in order/,
  );
  const { cooldownAfterLastShotSeconds: _fixed, ...rest } = cadence;
  expect(() =>
    validateEncounterConfig(withAttack({ ...base, cadence: { ...rest, cooldownChoicesSeconds: [2, 3] }, volleyOrigins: origins })),
  ).toThrow(/warningSeconds needs a cadence with one fixed cooldown/);
});
