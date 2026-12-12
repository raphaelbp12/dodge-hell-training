import { describe, expect, it } from "vitest";
import { ParticleField, alphaOf, sizeOf } from "./particle-field";

function seeded(): () => number {
  let s = 12345;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const burst = {
  xTiles: 1,
  yTiles: 2,
  count: 10,
  speedMinTilesPerSecond: 1,
  speedMaxTilesPerSecond: 3,
  lifeMinSeconds: 0.2,
  lifeMaxSeconds: 0.4,
  sizeTiles: 0.1,
  dragPerSecond: 0,
  alpha: 1,
  colors: [0x112233],
};

describe("ParticleField", () => {
  it("is deterministic with a seeded source", () => {
    const a = new ParticleField(20, seeded());
    const b = new ParticleField(20, seeded());
    a.burst(burst);
    b.burst(burst);
    expect(a.particles.slice(0, 10)).toEqual(b.particles.slice(0, 10));
  });

  it("caps at capacity and drops the overflow", () => {
    const field = new ParticleField(4, seeded());
    field.burst(burst);
    expect(field.count).toBe(4);
    expect(field.emit({ xTiles: 0, yTiles: 0, lifeSeconds: 1, color: 1 })).toBe(false);
  });

  it("removes expired particles and reuses their objects", () => {
    const field = new ParticleField(10, seeded());
    field.burst(burst);
    const objects = new Set(field.particles);
    field.step(0.5);
    expect(field.count).toBe(0);
    field.burst(burst);
    expect(field.count).toBe(10);
    expect(new Set(field.particles)).toEqual(objects);
  });

  it("moves, applies drag, fades and shrinks", () => {
    const field = new ParticleField(2, seeded());
    field.emit({
      xTiles: 0,
      yTiles: 0,
      vxTilesPerSecond: 2,
      dragPerSecond: Math.LN2,
      lifeSeconds: 1,
      color: 1,
      startSizeTiles: 1,
    });
    field.step(1 / 2);
    const p = field.particles[0]!;
    expect(p.vxTilesPerSecond).toBeCloseTo(2 * Math.SQRT1_2);
    expect(p.xTiles).toBeGreaterThan(0);
    expect(alphaOf(p)).toBeCloseTo(0.5);
    expect(sizeOf(p)).toBeCloseTo(1);
    field.clear();
    expect(field.count).toBe(0);
  });

  it("grows rings from start to end size", () => {
    const field = new ParticleField(1, seeded());
    field.emit({
      kind: "ring",
      xTiles: 0,
      yTiles: 0,
      lifeSeconds: 1,
      color: 1,
      startSizeTiles: 0,
      endSizeTiles: 4,
    });
    field.step(0.5);
    expect(sizeOf(field.particles[0]!)).toBeCloseTo(3);
  });
});
