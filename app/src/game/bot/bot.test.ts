import { describe, expect, test } from "vitest";
import { resolveChallengeEntry } from "../config/challenge-entry";
import type { Difficulty } from "../config/difficulties";
import type { SimulationInput } from "../models";
import { advanceSimulation, createSimulation, type SimulationState } from "../simulation/simulation";
import { cloneSimulation, DEFAULT_BOT_OPTIONS, honeyRingSide, runBot } from "./bot";
import { botOptionsFor } from "./profiles";

const IDLE: SimulationInput = { north: false, south: false, east: false, west: false };

function start(encounterId: string, difficulty: Difficulty, seed = 1): SimulationState {
  const { config, drill } = resolveChallengeEntry({ encounterId, difficulty });
  return createSimulation(config, seed, { drill });
}

function advance(state: SimulationState, inputs: readonly SimulationInput[]): void {
  for (const input of inputs) {
    state.accumulatorSeconds = 0;
    advanceSimulation(state, state.config.simulation.fixedStepSeconds, input);
  }
}

const idleFor = (steps: number): SimulationInput[] => Array.from({ length: steps }, () => IDLE);

describe("cloneSimulation", () => {
  test("a clone advances without touching the state it was copied from", () => {
    const state = start("loom", "easy");
    advance(state, idleFor(180));
    const untouched = cloneSimulation(state);
    const copy = cloneSimulation(state);
    advance(copy, idleFor(120));
    expect(copy.ticksElapsed).toBe(state.ticksElapsed + 120);
    expect(state).toEqual(untouched);
  });

  test("a clone replays the fight exactly as the original plays it", () => {
    const state = start("miasma", "normal");
    advance(state, idleFor(120));
    const copy = cloneSimulation(state);
    advance(state, idleFor(240));
    advance(copy, idleFor(240));
    expect(copy).toEqual(state);
  });
});

describe("the bot", () => {
  test("survives a level that hits an idle player", () => {
    const idle = start("loom", "easy");
    advance(idle, idleFor(20 * 60));
    expect(idle.hitsTaken).toBeGreaterThan(0);

    const run = runBot(start("loom", "easy"), 20, DEFAULT_BOT_OPTIONS);
    expect(run).toMatchObject({ outcome: "timeout", hitsTaken: 0 });
  });

  test("clears an easy level, and its inputs replay the run", () => {
    const run = runBot(start("crystal-worm", "easy"), 60, botOptionsFor("crystal-worm"));
    expect(run.outcome).toBe("cleared");

    const replayed = start("crystal-worm", "easy");
    advance(replayed, run.inputs);
    expect(replayed).toMatchObject({ phase: "cleared", hitsTaken: run.hitsTaken });
    expect(replayed.player.healthHp).toBe(run.healthHp);
  });

  test("plays the same inputs from the same seed", () => {
    const first = runBot(start("miasma", "easy", 7), 6, DEFAULT_BOT_OPTIONS);
    const second = runBot(start("miasma", "easy", 7), 6, DEFAULT_BOT_OPTIONS);
    expect(second.inputs).toEqual(first.inputs);
  });

  test("crosses the Queen's honey ring to its goal only with crossHoneyRings", () => {
    // In the nest's south-west corner, the only floor outside the 7.5 to 9.5-tile honey ring, sent to the Queen strategy's spot.
    const goal = { x: -2.6, y: -2.19 };
    const fromOutside = (crossHoneyRings: boolean) => {
      const state = start("killer-bee-queen", "easy");
      state.player.positionTiles = { x: -7.12, y: -6.71 };
      runBot(state, 3, { ...DEFAULT_BOT_OPTIONS, strategy: () => goal, crossHoneyRings });
      return state.player.positionTiles;
    };
    expect(Math.hypot(fromOutside(false).x, fromOutside(false).y)).toBeGreaterThan(9.5);
    expect(Math.hypot(fromOutside(true).x, fromOutside(true).y)).toBeLessThan(7.5);
  });

  test("tells which side of the nest's 7.5 to 9.5-tile honey ring a point is on", () => {
    const { arena } = start("killer-bee-queen", "easy").config;
    expect(honeyRingSide(arena, { x: -7.12, y: -6.71 })).toBe("outside");
    expect(honeyRingSide(arena, { x: 0, y: -8 })).toBe("between");
    expect(honeyRingSide(arena, { x: -2.6, y: -2.19 })).toBe("inside");
    expect(honeyRingSide(start("loom", "easy").config.arena, { x: 0, y: -8 })).toBe("inside");
  });

  test("stops at the time limit", () => {
    const state = start("loom", "easy");
    const run = runBot(state, 2, DEFAULT_BOT_OPTIONS);
    expect(run).toMatchObject({ outcome: "timeout", elapsedSeconds: state.elapsedSeconds });
    expect(run.inputs).toHaveLength(state.ticksElapsed);
  });
});
