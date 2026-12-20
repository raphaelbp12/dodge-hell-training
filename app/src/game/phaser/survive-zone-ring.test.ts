import { expect, test } from "vitest";
import { encounterConfigOf } from "../config/encounter";
import { createSimulation } from "../simulation/simulation";
import { decorColours } from "./fx/decor/palette";
import { pixelsPerTile } from "./presentation";
import { newParticleField } from "./survive-zone-particles";
import { GLOW_RADII_TILES, drawSurviveZone, iconPolygons,playerGlowAlpha, surviveView, zoneLook } from "./survive-zone-ring";

// DC-V59-24: the zone is a translucent greenish disk with a thin edge of the same green, on the floor under bodies.
const ZOOM = 2;
const BASE = encounterConfigOf("loom");
const ZONE = { archetype: BASE.primaryArchetypeId, radiusTiles: 2.5, chargeSeconds: 1, maxChargeSeconds: 2, clockMultiplier: 2 };
const STEPS_PER_SECOND = 1 / BASE.simulation.fixedStepSeconds;

type Call = { method: string; args: number[] };

function draw(zone: typeof ZONE | undefined, chargeSteps: number, reducedMotion = false, particles = true, field = newParticleField()) {
  const state = createSimulation({ ...BASE, ...(zone ? { surviveZone: zone } : {}) }, 1);
  state.surviveZoneChargeSteps = chargeSteps;
  const calls: Call[] = [];
  const graphics: object = new Proxy({}, {
    get: (_target, method: string) => (...args: number[]) => {
      calls.push({ method, args });
      return graphics;
    },
  });
  drawSurviveZone(graphics as never, state, ZOOM, field, reducedMotion, 0, particles);
  return { calls, state };
}

const diskOf = (calls: Call[], state: ReturnType<typeof draw>["state"]) => {
  const enemy = state.enemies.find((e) => e.archetypeId === ZONE.archetype)!;
  const at = [enemy.positionTiles.x * pixelsPerTile, enemy.positionTiles.y * pixelsPerTile, ZONE.radiusTiles * pixelsPerTile];
  const index = calls.findIndex((c) => c.method === "fillCircle" && c.args.join() === at.join());
  return { index, fill: calls[index - 1]!, edge: calls.find((c) => c.method === "strokeCircle")!, at };
};

test("fills a disk of the authored radius under each zone enemy and strokes its edge in the same green", () => {
  const { calls, state } = draw(ZONE, 0);
  const { index, fill, edge, at } = diskOf(calls, state);
  expect(index).toBeGreaterThan(0);
  expect(fill.method).toBe("fillStyle");
  expect(fill.args[0]).toBe(decorColours.zoneGreen);
  expect(edge.args).toEqual(at);
  const line = calls.find((c) => c.method === "lineStyle")!;
  expect(line.args[1]).toBe(decorColours.zoneGreen);
  expect(line.args[0]).toBeLessThan(2);
});

test("draws nothing without a zone", () => {
  expect(draw(undefined, 0).calls).toEqual([]);
});

test("the fill and the edge grow with the charge and peak when lit, with a fill that stays readable", () => {
  const idle = zoneLook(0, false);
  const half = zoneLook(0.5, false);
  const full = zoneLook(1, false);
  const lit = zoneLook(1, true);
  expect(half.fillAlpha).toBeGreaterThan(idle.fillAlpha);
  expect(half.edgeAlpha).toBeGreaterThan(idle.edgeAlpha);
  expect(lit.fillAlpha).toBeGreaterThan(full.fillAlpha);
  expect(lit.edgeAlpha).toBeGreaterThan(full.edgeAlpha);
  expect(idle.fillAlpha).toBeGreaterThan(0);
  expect(lit.fillAlpha).toBeLessThanOrEqual(0.25);
  const fillAlphaDrawn = (steps: number) => {
    const { calls, state } = draw(ZONE, steps);
    return diskOf(calls, state).fill.args[1];
  };
  expect(fillAlphaDrawn(0)).toBe(idle.fillAlpha);
  expect(fillAlphaDrawn(STEPS_PER_SECOND * 5)).toBe(lit.fillAlpha);
});

test("the player glows only while the zone is lit, steadily under reduced motion", () => {
  const glowAt = (steps: number, reduced = false) => {
    const { calls, state } = draw(ZONE, steps, reduced);
    const { x, y } = state.player.positionTiles;
    return calls.filter((c) => c.method === "fillCircle" && c.args[0] === x * pixelsPerTile && c.args[1] === y * pixelsPerTile);
  };
  expect(glowAt(0)).toHaveLength(0);
  expect(glowAt(STEPS_PER_SECOND / 2)).toHaveLength(0);
  expect(glowAt(STEPS_PER_SECOND * 5).length).toBeGreaterThan(0);
  expect(playerGlowAlpha(false, 1, false)).toBe(0);
  // Centre opacity 0.35 to 0.5 so it reads against the disk; radius 0.9 to 1.1 tiles; a lighter tint than the disk.
  for (const seconds of [0, 0.5, 1, 2.1]) {
    expect(playerGlowAlpha(true, seconds, false)).toBeGreaterThanOrEqual(0.35);
    expect(playerGlowAlpha(true, seconds, false)).toBeLessThanOrEqual(0.5);
  }
  expect(Math.max(...GLOW_RADII_TILES)).toBeGreaterThanOrEqual(0.9);
  expect(Math.max(...GLOW_RADII_TILES)).toBeLessThanOrEqual(1.1);
  expect(decorColours.zoneGlow).not.toBe(decorColours.zoneGreen);
  expect(decorColours.zoneGlow & 0xff).toBeGreaterThan(decorColours.zoneGreen & 0xff);
  expect(playerGlowAlpha(true, 0, true)).toBe(playerGlowAlpha(true, 2.1, true));
  expect(playerGlowAlpha(true, 0, false)).not.toBe(playerGlowAlpha(true, 0.5, false));
});

test("surviveView reports the clock and the charge fraction, null without a zone", () => {
  const state = createSimulation({ ...BASE, surviveZone: ZONE }, 1);
  state.surviveClockTicks = STEPS_PER_SECOND * 3;
  state.surviveZoneChargeSteps = STEPS_PER_SECOND / 2;
  expect(surviveView(state)).toEqual({ surviveClockSeconds: 3, surviveZone: { chargeFraction: 0.5, lit: false, clockMultiplier: null } });
  state.surviveZoneChargeSteps = STEPS_PER_SECOND * 5;
  expect(surviveView(state).surviveZone).toEqual({ chargeFraction: 1, lit: true, clockMultiplier: 2 });
  expect(surviveView(createSimulation(BASE, 1)).surviveZone).toBeNull();
});

// The camera turns the world by r on screen; a drawn offset d appears at R(r)d, so cancelling it needs R(-r)d (uprightRotation).
test.each([0, Math.PI / 2, 1, -2.5])("an icon's drawn shape cancels camera rotation %f", (rotation) => {
  const drawn = iconPolygons("plus", rotation).flat();
  const reference = iconPolygons("plus", 0).flat();
  drawn.forEach(({ x, y }, i) => {
    expect(x * Math.cos(rotation) - y * Math.sin(rotation)).toBeCloseTo(reference[i]!.x, 10);
    expect(x * Math.sin(rotation) + y * Math.cos(rotation)).toBeCloseTo(reference[i]!.y, 10);
  });
});

test("with no camera rotation the hourglass keeps its two triangles, apex at the centre", () => {
  const [top, bottom] = iconPolygons("hourglass", 0);
  expect(top![2]).toEqual({ x: 0, y: 0 });
  expect(top![0]!.y).toBeLessThan(0);
  expect(bottom![0]!.y).toBeGreaterThan(0);
});

test("an outer ring is one more, thicker circle, weaker than the inner edge; without it there is one circle", () => {
  const outer = { ...ZONE, outer: { radiusTiles: 4, clockMultiplier: 1.5 } };
  const { calls, state } = draw(outer as never, 0);
  const enemy = state.enemies.find((e) => e.archetypeId === ZONE.archetype)!;
  const strokes = calls.filter((c) => c.method === "strokeCircle");
  expect(strokes.map((c) => c.args[2])).toEqual([2.5 * pixelsPerTile, 4 * pixelsPerTile]);
  expect(strokes[1]!.args.slice(0, 2)).toEqual([enemy.positionTiles.x * pixelsPerTile, enemy.positionTiles.y * pixelsPerTile]);
  const lines = calls.filter((c) => c.method === "lineStyle");
  expect(lines[1]!.args[2]).toBeLessThan(lines[0]!.args[2]!);
  // Visible on the dark floor even before the zone charges: at least 0.2 opaque and thicker than the inner edge.
  expect(lines[1]!.args[2]).toBeGreaterThanOrEqual(0.2);
  expect(lines[1]!.args[0]).toBeGreaterThan(lines[0]!.args[0]!);
  expect(draw(ZONE, 0).calls.filter((c) => c.method === "strokeCircle")).toHaveLength(1);
  // Without `outer` the edge is zoneLook's, as before the ring existed.
  expect(draw(ZONE, 0).calls.filter((c) => c.method === "lineStyle")[0]!.args[2]).toBe(zoneLook(0, false).edgeAlpha);
});

test("surviveView reports the outer ring's multiplier while only it works", () => {
  const state = createSimulation({ ...BASE, surviveZone: { ...ZONE, outer: { radiusTiles: 4, clockMultiplier: 1.5 } } }, 1);
  state.surviveZoneInOuter = true;
  expect(surviveView(state).surviveZone).toEqual({ chargeFraction: 0, lit: false, clockMultiplier: 1.5 });
});

test("with particles off the icons are gone at once, and the disk, edge and glow stay", () => {
  const field = newParticleField();
  field.particles.push({ x: 0, y: 0, ageSeconds: 0, kind: "plus" });
  const off = draw(ZONE, STEPS_PER_SECOND, false, false, field);
  expect(field.particles).toEqual([]);
  expect(off.calls.some((call) => call.method === "fillPoints")).toBe(false);
  const on = draw(ZONE, STEPS_PER_SECOND);
  for (const method of ["fillCircle", "strokeCircle"])
    expect(off.calls.filter((call) => call.method === method)).toHaveLength(
      on.calls.filter((call) => call.method === method).length,
    );
});
