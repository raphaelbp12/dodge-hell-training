import { expect, test } from "vitest";
import { encounterConfigOf } from "../config/encounter";
import { createSimulation } from "../simulation/simulation";
import { decorColours } from "./fx/decor/palette";
import { pixelsPerTile } from "./presentation";
import { drawSurviveZone, surviveView } from "./survive-zone-ring";

// Plan V59 step 164.3: the zone is a thin guide ring on each zone enemy, never a fill.
const ZOOM = 2;
const BASE = encounterConfigOf("loom");
const ZONE = { archetype: BASE.primaryArchetypeId, radiusTiles: 2.5, chargeSeconds: 1, maxChargeSeconds: 2, clockMultiplier: 2 };

function draw(zone: typeof ZONE | undefined, chargeSteps: number) {
  const state = createSimulation({ ...BASE, ...(zone ? { surviveZone: zone } : {}) }, 1);
  state.surviveZoneChargeSteps = chargeSteps;
  const calls: { method: string; args: number[] }[] = [];
  const graphics: object = new Proxy({}, {
    get: (_target, method: string) => (...args: number[]) => {
      calls.push({ method, args });
      return graphics;
    },
  });
  drawSurviveZone(graphics as never, state, ZOOM);
  return { calls, state };
}

test("draws one ring of the authored radius per zone enemy, with no fill", () => {
  const { calls, state } = draw(ZONE, 0);
  const rings = calls.filter((c) => c.method === "strokeCircle");
  const enemy = state.enemies.find((e) => e.archetypeId === ZONE.archetype)!;
  expect(rings).toHaveLength(state.enemies.filter((e) => e.archetypeId === ZONE.archetype).length);
  expect(rings[0].args).toEqual([enemy.positionTiles.x * pixelsPerTile, enemy.positionTiles.y * pixelsPerTile, ZONE.radiusTiles * pixelsPerTile]);
  expect(calls.some((c) => c.method.startsWith("fill"))).toBe(false);
});

test("draws nothing without a zone", () => {
  expect(draw(undefined, 0).calls).toEqual([]);
});

test("opacity follows the charge and the lit state changes the colour", () => {
  const stepsPerSecond = 1 / BASE.simulation.fixedStepSeconds;
  const line = (steps: number) => draw(ZONE, steps).calls.find((c) => c.method === "lineStyle")!.args;
  const [, colourEmpty, alphaEmpty] = line(0);
  const [, colourHalf, alphaHalf] = line(stepsPerSecond / 2);
  const [, colourLit, alphaLit] = line(stepsPerSecond);
  expect(alphaHalf).toBeGreaterThan(alphaEmpty);
  expect(alphaLit).toBeGreaterThan(alphaHalf);
  expect(colourEmpty).toBe(colourHalf);
  expect(colourLit).not.toBe(colourHalf);
  expect(colourEmpty).toBe(decorColours.brass);
  expect(colourLit).toBe(decorColours.paleGold);
});

test("surviveView reports the clock and the charge fraction, null without a zone", () => {
  const stepsPerSecond = 1 / BASE.simulation.fixedStepSeconds;
  const state = createSimulation({ ...BASE, surviveZone: ZONE }, 1);
  state.surviveClockTicks = stepsPerSecond * 3;
  state.surviveZoneChargeSteps = stepsPerSecond / 2;
  expect(surviveView(state)).toEqual({ surviveClockSeconds: 3, surviveZone: { chargeFraction: 0.5, lit: false } });
  state.surviveZoneChargeSteps = stepsPerSecond * 5;
  expect(surviveView(state).surviveZone).toEqual({ chargeFraction: 1, lit: true });
  expect(surviveView(createSimulation(BASE, 1)).surviveZone).toBeNull();
});
