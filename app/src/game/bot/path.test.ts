import { describe, expect, test } from "vitest";
import type { BulletSpec } from "../config/encounter";
import { resolveChallengeEntry } from "../config/challenge-entry";
import type { SimulationInput, Vector2 } from "../models";
import { advanceSimulation, createSimulation, type SimulationState } from "../simulation/simulation";
import { boundingRadius, findPaths, type Frame, type Move, type PathSearch } from "./path";

const IDLE: SimulationInput = { north: false, south: false, east: false, west: false };
const WINDOW_STEPS = 60;
const MOVES: readonly Move[] = [null, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 0, y: -1 }];

function start(): SimulationState {
  const { config, drill } = resolveChallengeEntry({ encounterId: "loom", difficulty: "easy" });
  return createSimulation(config, 1, { drill });
}

/** The fight advanced, idle, to the step its first shard appears. */
function firing(): SimulationState {
  const state = start();
  while (state.shards.length === 0) {
    state.accumulatorSeconds = 0;
    advanceSimulation(state, state.config.simulation.fixedStepSeconds, IDLE);
  }
  return state;
}

/** A projectile id of the encounter. */
const someProjectileId = (): string => firing().shards[0].projectileId;

/** A window in which the player stands at `here` and `threat` fills in what one step holds. */
function searchOf(
  state: SimulationState,
  threat: (step: number, here: Vector2) => Partial<Frame>,
): PathSearch {
  const here = state.player.positionTiles;
  const frames = new Map<number, Frame>();
  for (let step = 0; step < WINDOW_STEPS; step++)
    frames.set(state.ticksElapsed + step, {
      playerStart: here,
      input: IDLE,
      segments: [],
      blasts: [],
      contacts: [],
      hits: 0,
      damageHp: 0,
      dealtHp: 0,
      ...threat(step, here),
    });
  return {
    state,
    frames,
    plan: new Map(),
    aheadPosition: here,
    aheadDead: false,
    moves: MOVES,
    marginTiles: 0,
    macroSteps: 6,
    moveCostTiles: 0.01,
    depthBiasTiles: 1,
    maxExpansions: 200,
  };
}

describe("findPaths", () => {
  test("walks out of the way of a shard that would hit a standing player", () => {
    const state = start();
    const projectileId = someProjectileId();
    const search = searchOf(state, (step, here) =>
      step === 30
        ? {
            hits: 1,
            segments: [
              {
                id: 1,
                projectileId,
                orientationRadians: 0,
                start: { x: here.x - 0.05, y: here.y },
                end: { x: here.x + 0.05, y: here.y },
              },
            ],
          }
        : {},
    );
    const path = findPaths(search).next().value!;
    expect(path.clean).toBe(true);
    expect(path.startTick).toBeLessThanOrEqual(state.ticksElapsed + 30);
    const walked = [...path.plan.entries()].filter(([tick, move]) => tick < state.ticksElapsed + 30 && move);
    expect(walked.length).toBeGreaterThan(0);
  });

  test("ignores a shard that already hit the player", () => {
    const state = firing();
    const { id, projectileId } = state.shards[0];
    const here = state.player.positionTiles;
    state.shards[0].hasHitPlayer = true;
    const search = searchOf(state, () => ({
      segments: [{ id, projectileId, orientationRadians: 0, start: here, end: { x: here.x + 0.01, y: here.y } }],
    }));
    const path = findPaths(search).next().value!;
    expect(path.clean).toBe(true);
    expect([...path.plan.values()].every((move) => move === null)).toBe(true);
  });

  test("settles for the path that lasts longest when a blast leaves no way out", () => {
    const state = start();
    const search = searchOf(state, (step, here) =>
      step === 20 ? { hits: 1, blasts: [{ center: here, radiusTiles: 100 }] } : {},
    );
    const paths = [...findPaths(search)];
    expect(paths).toHaveLength(1);
    expect(paths[0].clean).toBe(false);
  });

  test("keeps clear of a body that hurts on touch", () => {
    const state = start();
    const search = searchOf(state, (step, here) =>
      step >= 12 ? { hits: step === 12 ? 1 : 0, contacts: [{ x: here.x, y: here.y, radius: 0.3 }] } : {},
    );
    const path = findPaths(search).next().value!;
    expect(path.clean).toBe(true);
    expect([...path.plan.values()].some((move) => move !== null)).toBe(true);
  });

  describe("the margin grows every hit area", () => {
    // Whether the bot stands still through a step-30 threat `distance` away from it: it stands only when that threat misses.
    const standsStill = (margin: number, threat: (here: Vector2, state: SimulationState) => Partial<Frame>, prepare = (_state: SimulationState) => {}) => {
      const state = start();
      prepare(state);
      const search = searchOf(state, (step, here) => (step === 30 ? { hits: 1, ...threat(here, state) } : {}));
      const path = findPaths({ ...search, marginTiles: margin }).next().value!;
      return [...path.plan.values()].every((move) => move === null);
    };
    const shotAt = (projectileId: string, offset: Vector2) => (here: Vector2): Partial<Frame> => {
      const at = { x: here.x + offset.x, y: here.y + offset.y };
      return { segments: [{ id: 1, projectileId, orientationRadians: 0, start: at, end: at }] };
    };
    const firstBullet = (state: SimulationState) =>
      Object.values(state.config.projectiles).find(
        (projectile): projectile is BulletSpec => projectile.type === "bullet" && projectile.motion.kind !== "staged",
      )!;

    test("a point shot's square", () => {
      const id = firstBullet(start()).id;
      expect(standsStill(0, shotAt(id, { x: 0.55, y: 0 }))).toBe(true);
      expect(standsStill(0.1, shotAt(id, { x: 0.55, y: 0 }))).toBe(false);
    });

    test("a circle shot's radius", () => {
      let id = "";
      const circle = (state: SimulationState) => {
        const bullet = firstBullet(state);
        id = bullet.id;
        state.config = {
          ...state.config,
          projectiles: { ...state.config.projectiles, [id]: { ...bullet, hitCircleRadiusTiles: 0.6 } },
        };
      };
      const threat = (here: Vector2) => shotAt(id, { x: 0.65, y: 0 })(here);
      expect(standsStill(0, threat, circle)).toBe(true);
      expect(standsStill(0.1, threat, circle)).toBe(false);
    });

    test("a blast's radius", () => {
      const threat = (here: Vector2): Partial<Frame> => ({ blasts: [{ center: { x: here.x + 1.05, y: here.y }, radiusTiles: 1 }] });
      expect(standsStill(0, threat)).toBe(true);
      expect(standsStill(0.1, threat)).toBe(false);
    });
  });

  test("finds nothing in an empty window", () => {
    const search = { ...searchOf(start(), () => ({})), frames: new Map<number, Frame>() };
    expect([...findPaths(search)]).toEqual([]);
  });
});

test("boundingRadius is the farthest vertex from the body's origin", () => {
  expect(boundingRadius([{ x: 3, y: 4 }, { x: -1, y: 0 }, { x: 0, y: 2 }])).toBe(5);
});
