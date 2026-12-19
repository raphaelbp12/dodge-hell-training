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

test("a hazard with a moved body is drawn where it touches", () => {
  const config = encounterConfigOf("celestial");
  const portal = { ...config.archetypes["celestial-portal"], bodyOffsetYTiles: -2 };
  const state = createSimulation({ ...config, archetypes: { ...config.archetypes, "celestial-portal": portal } }, 1);
  const enemy = { ...state.enemies[0], archetypeId: "celestial-portal", phaseIndex: 0, positionTiles: { x: 3, y: 4 } };
  const centres: number[][] = [];
  const graphics: object = new Proxy({}, {
    get: (_target, method: string) => (...args: number[]) => {
      if (method.endsWith("Circle")) centres.push(args.slice(0, 2));
      return graphics;
    },
  });
  drawGroundHazard(graphics as never, state, enemy, ZOOM);
  expect(centres).toEqual([[3 * pixelsPerTile, 2 * pixelsPerTile], [3 * pixelsPerTile, 2 * pixelsPerTile]]);
});

test("a resting hazard is not filled, because it does not hurt", () => {
  const config = encounterConfigOf("celestial");
  const portal = config.archetypes["celestial-portal"];
  const striking = portal.phases.findIndex((phase) => (phase.contactDamageHp ?? portal.contactDamageHp) > 0);
  const state = createSimulation(config, 1);
  const fills = (restUntilTick?: number) => {
    const styles: number[][] = [];
    const graphics: object = new Proxy({}, {
      get: (_target, method: string) => (...args: number[]) => {
        if (method === "fillStyle") styles.push(args);
        return graphics;
      },
    });
    drawGroundHazard(graphics as never, state, { ...state.enemies[0], archetypeId: portal.id, phaseIndex: striking, restUntilTick }, ZOOM);
    return styles;
  };
  expect(fills()).toEqual([[amber, strikeAlpha]]);
  expect(fills(60)).not.toContainEqual([amber, strikeAlpha]);
});
