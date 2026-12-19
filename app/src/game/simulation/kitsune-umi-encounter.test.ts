import { expect, test } from "vitest";
import { archetypeOf, encounterConfigOf } from "../config/encounter";
import { advanceSimulation, createSimulation } from "./simulation";

// Every expected value is typed from a source named in docs/exalted-sanctum/umi-review.md.
const config = encounterConfigOf("kitsune-umi");
const step = config.simulation.fixedStepSeconds;
const idle = { north: false, south: false, east: false, west: false } as const;
type State = ReturnType<typeof createSimulation>;

/** A looped drill of one phase with a player that cannot be hurt, `seconds` in. */
const drilled = (phaseIndex: number, seed: number, seconds = 0): State => {
  const state = createSimulation(config, seed, { drill: { phaseIndices: [phaseIndex], loop: true } });
  state.debugSettings = { ...state.debugSettings, godMode: true };
  run(state, seconds);
  return state;
};
const run = (state: State, seconds: number) => {
  for (let index = 0; index < Math.round(seconds / step); index++) advanceSimulation(state, step, idle);
};
const enemy = (state: State, id: string) => state.enemies.find((candidate) => candidate.archetypeId === id)!;

test("the fight stands in the centre of the real floor, 15 x 19 tiles, with the real conditions", () => {
  expect(config.arena.shape).toEqual({ kind: "rectangle", centerTiles: { x: 0, y: 0 }, halfWidthTiles: 7.5, halfHeightTiles: 9.5 });
  expect(config.player.spawnTiles).toEqual({ x: 0, y: 3 });
  expect(config.permanentConditions).toEqual(["sick", "silenced", "drought", "petStasis"]);
  expect(enemy(createSimulation(config, 1), "umi-controller").positionTiles).toEqual({ x: 0, y: 0 });
});

test.each([0, 1, 2, 3])("a drill of phase %i spawns the boss and the lantern once, and draws neither helper", (phaseIndex) => {
  expect(drilled(phaseIndex, 1).enemies.map((candidate) => candidate.archetypeId)).toEqual(["umi-controller", "umi-boss", "umi-lantern"]);
  for (const id of ["umi-controller", "umi-lantern"]) expect(archetypeOf(config, id).drawAs).toBe("hidden");
});

test("Rage comes next to last, each phase lasts 72 s of the survive clock, and 4.5 s of rest lies between two phases", () => {
  const state = createSimulation(config, 19);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  const rests: number[] = [];
  const entered: string[] = [];
  let restSteps = 0;
  // The player stays on the lantern: the clock runs twice as fast after 3 s, so a phase lasts (72 + 3) / 2 = 37.5 s.
  for (let index = 0; index < 400 * 60 && state.phase === "playing"; index++) {
    const lantern = enemy(state, "umi-lantern") as ReturnType<typeof enemy> | undefined;
    if (lantern) state.player.positionTiles = { ...lantern.positionTiles };
    advanceSimulation(state, step, idle);
    const controller = enemy(state, "umi-controller");
    // A rest is the controller's, while the boss and lantern stand idle where they were.
    const resting = controller.restUntilTick !== undefined;
    const { id } = archetypeOf(config, "umi-controller").phases[controller.phaseIndex]!;
    if (!resting) {
      if (entered.at(-1) !== id) entered.push(id);
      if (restSteps > 0) rests.push(restSteps);
      restSteps = 0;
    } else restSteps++;
  }
  expect(entered).toEqual(["phase-1-procession", "phase-2-remembrance", "phase-3-rage", "phase-4-finale"]);
  for (const rest of rests) expect(Math.abs(rest * step - 4.5)).toBeLessThanOrEqual(2 * step);
  expect(rests).toHaveLength(3);
  expect(state.phase).toBe("cleared");
  expect(config.surviveSeconds).toBe(4 * 72);
  expect(Math.abs(state.elapsedSeconds - (4 * 37.5 + 3 * 4.5))).toBeLessThan(0.5);
});
