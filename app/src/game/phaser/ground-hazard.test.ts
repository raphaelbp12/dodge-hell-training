import { expect, test } from "vitest";
import { encounterConfigOf } from "../config/encounter";
import { advanceSimulation, createSimulation } from "../simulation/simulation";
import { drawGroundHazard } from "./ground-hazard";
import { pixelsPerTile, presentation } from "./presentation";
import { IDLE_INPUT as idle } from "../simulation/test-support";

const FIRST_WAVE_STEP = 26;
const ZOOM = 2;

/** The drawing calls of one Celestial portal `age` steps after the first wave. */
function callsAtAge(age: number) {
  const state = createSimulation(encounterConfigOf("celestial"), 1);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  for (let step = 0; step < FIRST_WAVE_STEP + age; step++)
    advanceSimulation(state, state.config.simulation.fixedStepSeconds, idle);
  const portal = state.enemies.find((enemy) => enemy.archetypeId === "celestial-portal")!;
  const calls: Record<string, number[]> = {};
  const graphics: object = new Proxy({}, {
    get: (_target, method: string) => (...args: number[]) => {
      calls[method] = args;
      return graphics;
    },
  });
  drawGroundHazard(graphics as never, state, portal, ZOOM);
  const center = [portal.positionTiles.x * pixelsPerTile, portal.positionTiles.y * pixelsPerTile];
  expect(calls.strokeCircle.slice(0, 2)).toEqual(center);
  // The ring always shows the measured 2.2-tile circle.
  expect(calls.strokeCircle[2] / pixelsPerTile).toBeCloseTo(1.1, 2);
  expect(calls.lineStyle[0]).toBe(presentation.groundHazard.lineWidthCssPixels / ZOOM);
  return calls;
}
const { red, amber } = presentation.telegraphColors;
const { warningAlpha, strikeAlpha, fadingAlpha } = presentation.groundHazard;

test("before the strike a translucent disc shrinks inside the ring", () => {
  for (const [age, share] of [[6, 0.9], [30, 0.5], [54, 0.1]]) {
    const calls = callsAtAge(age);
    expect(calls.fillStyle).toEqual([red, warningAlpha]);
    expect(calls.fillCircle[2] / calls.strokeCircle[2]).toBeCloseTo(share, 1);
    expect(calls.lineStyle.slice(1)).toEqual([red, 1]);
  }
});

test("the whole circle is filled in another colour on every damaging step and no other", () => {
  // The simulation test pins the damaging steps: ages 60 to 69.
  for (const age of [60, 69]) {
    const calls = callsAtAge(age);
    expect(calls.fillStyle).toEqual([amber, strikeAlpha]);
    expect(calls.fillCircle).toEqual(calls.strokeCircle);
  }
  expect(callsAtAge(59).fillStyle).toEqual([red, warningAlpha]);
  expect(callsAtAge(70).fillCircle).toBeUndefined();
});

test("after the strike only a fading ring is left", () => {
  const [early, late] = [75, 100].map(callsAtAge);
  for (const calls of [early, late]) expect(calls.fillCircle).toBeUndefined();
  expect(early.lineStyle[2]).toBeLessThan(fadingAlpha);
  expect(late.lineStyle[2]).toBeLessThan(early.lineStyle[2]);
  expect(late.lineStyle[2]).toBeGreaterThan(0);
});

test("a rectangle hitbox is drawn as its own rectangle: a Leucoryx portal is a 2-tile square", () => {
  const state = createSimulation(encounterConfigOf("leucoryx"), 1);
  state.debugSettings = { ...state.debugSettings, godMode: true };
  // The first wave fires at step 60; its portals strike for 10 steps from about age 85.
  const drawAt = (step: number) => {
    while (Math.round(state.elapsedSeconds * 60) < step)
      advanceSimulation(state, state.config.simulation.fixedStepSeconds, idle);
    const portal = state.enemies.find((enemy) => enemy.archetypeId === "leucoryx-portal")!;
    const calls: Record<string, number[]> = {};
    const graphics: object = new Proxy({}, {
      get: (_target, method: string) => (...args: number[]) => {
        calls[method] = args;
        return graphics;
      },
    });
    drawGroundHazard(graphics as never, state, portal, ZOOM);
    const side = 2 * pixelsPerTile;
    const corner = [portal.positionTiles.x * pixelsPerTile - side / 2, portal.positionTiles.y * pixelsPerTile - side / 2];
    expect(calls.strokeRect).toEqual([...corner, side, side]);
    expect(calls.strokeCircle).toBeUndefined();
    return { calls, corner, side };
  };
  const warning = drawAt(60 + 42);
  expect(warning.calls.fillRect[2] / warning.side).toBeCloseTo(0.5, 1);
  const strike = drawAt(60 + 90);
  expect(strike.calls.fillStyle).toEqual([amber, strikeAlpha]);
  expect(strike.calls.fillRect).toEqual([...strike.corner, strike.side, strike.side]);
});
