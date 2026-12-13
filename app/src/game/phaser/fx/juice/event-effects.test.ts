import { describe, expect, it } from "vitest";
import type { FxFrame } from "../types";
import { EventEffects, shakeStrengthCssPixels } from "./event-effects";
import { ParticleField } from "./particle-field";

const noEvents = {
  countdownTick: null,
  started: false,
  phaseChange: null,
  enemiesSpawned: [],
  enemiesRemoved: [],
  shotsFired: 0,
  grazes: [],
  ended: null,
};

function frameOf(over: Partial<FxFrame>, derived = {}, player = { x: 0, y: 0 }): FxFrame {
  return {
    state: {
      player: { positionTiles: player },
      enemies: [{ archetypeId: "boss", positionTiles: { x: 5, y: 5 } }],
      config: { primaryArchetypeId: "boss" },
    },
    sessionPhase: "playing",
    zoom: 1,
    cameraRotation: 0,
    activeSeconds: 0.016,
    deltaSeconds: 0.016,
    hits: [],
    detonations: [],
    events: [],
    derived: { ...noEvents, ...derived },
    ...over,
  } as unknown as FxFrame;
}

function make(reduced = false) {
  const over = new ParticleField(500, () => 0.5);
  const under = new ParticleField(100, () => 0.5);
  const shakes: number[] = [];
  const fx = new EventEffects(over, under, reduced, (s) => shakes.push(s));
  return { over, under, shakes, fx };
}

const graze = { x: 0.5, y: 0 };

describe("graze effect", () => {
  it("sparks fly from the shot toward the player, plus one ring, and fewer under reduced motion", () => {
    const { over, fx } = make();
    fx.frame(frameOf({}, { grazes: [graze, graze] }));
    const live = over.particles.slice(0, over.count);
    expect(live.filter((p) => p.kind === "ring")).toHaveLength(1);
    const sparks = live.filter((p) => p.kind === "dot");
    expect(sparks).toHaveLength(6);
    expect(sparks.every((p) => p.xTiles === 0.5 && p.vxTilesPerSecond < 0)).toBe(true);
    const reduced = make(true);
    reduced.fx.frame(frameOf({}, { grazes: [graze] }));
    expect(reduced.over.particles.slice(0, reduced.over.count).filter((p) => p.kind === "dot")).toHaveLength(1);
  });
});

const hit = { shardId: 1, damageHp: 45, positionTiles: { x: 1, y: 1 } };

describe("EventEffects", () => {
  it("a hit makes sparks, a ring and a shake that grows with damage", () => {
    const { over, shakes, fx } = make();
    fx.frame(frameOf({ hits: [hit] }));
    expect(over.particles.slice(0, over.count).some((p) => p.kind === "ring")).toBe(true);
    expect(over.count).toBeGreaterThan(10);
    expect(shakes).toEqual([shakeStrengthCssPixels(45)]);
    expect(shakeStrengthCssPixels(1000)).toBe(6);
    expect(shakeStrengthCssPixels(10)).toBeLessThan(shakeStrengthCssPixels(60));
  });

  it("reduced motion: no shake, fewer particles", () => {
    const normal = make();
    const reduced = make(true);
    normal.fx.frame(frameOf({ hits: [hit] }));
    reduced.fx.frame(frameOf({ hits: [hit] }));
    expect(reduced.shakes).toEqual([]);
    expect(reduced.over.count).toBeLessThan(normal.over.count);
  });

  it("rate-limits weapon sparks but always bursts on a kill", () => {
    const { over, fx } = make();
    const tick = (killed: boolean) =>
      frameOf({
        events: [
          { kind: "enemy-damaged", source: "weapon", killed, positionTiles: { x: 2, y: 2 } },
        ] as unknown as FxFrame["events"],
      });
    fx.frame(tick(false));
    const first = over.count;
    fx.frame(tick(false));
    expect(over.count).toBe(first);
    fx.frame(tick(true));
    expect(over.count).toBeGreaterThan(first);
  });

  it("leaves a trail only while the player moves", () => {
    const { under, fx } = make();
    fx.frame(frameOf({}, {}, { x: 0, y: 0 }));
    fx.frame(frameOf({}, {}, { x: 0, y: 0 }));
    expect(under.count).toBe(0);
    fx.frame(frameOf({}, {}, { x: 0.1, y: 0 }));
    expect(under.count).toBe(1);
    fx.reset();
    fx.frame(frameOf({}, {}, { x: 9, y: 9 }));
    expect(under.count).toBe(1);
  });

  it("death shatters, cleared pours confetti over time", () => {
    const death = make();
    death.fx.frame(frameOf({}, { ended: { outcome: "death" } }));
    expect(death.over.count).toBeGreaterThan(20);
    const win = make();
    win.fx.frame(frameOf({}, { ended: { outcome: "cleared" } }));
    const first = win.over.count;
    win.fx.frame(frameOf({}));
    expect(win.over.count).toBeGreaterThan(first);
  });

  it.each([
    [60, false, 144],
    [144, false, 144],
    [240, false, 144],
    [60, true, 43],
  ])("confetti totals the same at %i Hz (reduced motion %s)", (hz, reduced, expected) => {
    const { over, fx } = make(reduced);
    const deltaSeconds = 1 / hz;
    fx.frame(frameOf({ deltaSeconds }, { ended: { outcome: "cleared" } }));
    for (let i = 0; i < 2 * hz; i++) fx.frame(frameOf({ deltaSeconds }));
    expect(Math.abs(over.count - expected)).toBeLessThanOrEqual(3);
  });
});
