import { describe, expect, it } from "vitest";
import {
  DamageNumberField,
  damageNumberOffsetXTiles,
  damageNumberOffsetYPixels,
  hitboxBottomTiles,
  hitboxXRangeTiles,
} from "./damage-numbers";

const origin = { x: 3, y: 4 };
const spawn = <T>(capGroupId: string | number, payload: T) => ({
  capGroupId,
  positionTiles: origin,
  bottomTiles: 0.5,
  range: wide,
  payload,
});
const wide = { minTiles: -0.5, maxTiles: 0.5 };
const policy = {
  lifetimeSeconds: 0.9,
  riseCssPixels: 28,
  gapCssPixels: 12,
  maxPerEntity: 16,
};

function sequence(values: number[]): () => number {
  let index = 0;
  return () => values[index++ % values.length]!;
}

describe("damage numbers", () => {
  it("measures the hitbox X range from the vertices", () => {
    expect(
      hitboxXRangeTiles([
        { x: -0.5, y: 0 },
        { x: 0.75, y: 1 },
        { x: 0, y: -1 },
      ]),
    ).toEqual({
      minTiles: -0.5,
      maxTiles: 0.75,
    });
  });

  it("measures the hitbox bottom as the largest vertex Y", () => {
    expect(
      hitboxBottomTiles([{ y: 0 }, { y: 1 }, { y: -1 }]),
    ).toBe(1);
  });

  it("keeps X inside an asymmetric hitbox for many draws", () => {
    let state = 7;
    const random = () => {
      state = (state * 16807) % 2147483647;
      return (state - 1) / 2147483646;
    };
    const range = { minTiles: -0.5, maxTiles: 0.75 };
    const offsets = Array.from({ length: 500 }, () =>
      damageNumberOffsetXTiles(random, range),
    );
    for (const offset of offsets) {
      expect(offset).toBeGreaterThanOrEqual(-0.5);
      expect(offset).toBeLessThanOrEqual(0.75);
    }
    expect(Math.min(...offsets)).toBeLessThan(-0.4);
    expect(Math.max(...offsets)).toBeGreaterThan(0.65);
    expect(damageNumberOffsetXTiles(() => 0, range)).toBe(-0.5);
    expect(damageNumberOffsetXTiles(() => 0.5, range)).toBe(0.125);
  });

  it("places Y above the body for varied age draws", () => {
    let state = 11;
    const random = () => {
      state = (state * 16807) % 2147483647;
      return (state - 1) / 2147483646;
    };
    for (let i = 0; i < 200; i += 1) {
      const age = random() * policy.lifetimeSeconds;
      const y = damageNumberOffsetYPixels(policy, age);
      expect(y).toBeLessThanOrEqual(-policy.gapCssPixels);
      expect(y).toBeGreaterThanOrEqual(
        -(policy.gapCssPixels + policy.riseCssPixels),
      );
    }
  });

  it("places Y above the body by the gap plus the rise", () => {
    expect(damageNumberOffsetYPixels(policy, 0)).toBe(-12);
    expect(damageNumberOffsetYPixels(policy, 0.9)).toBe(-40);
    expect(damageNumberOffsetYPixels(policy, 0.45)).toBeLessThan(-12);
  });

  it("draws the offset from the injected random source", () => {
    const field = new DamageNumberField<string>(
      sequence([0.25, 0.75]),
      policy,
      () => {},
    );
    const a = field.add(spawn("e1", "a"));
    const b = field.add(spawn("e1", "b"));
    expect(a.offsetXTiles).toBe(-0.25);
    expect(b.offsetXTiles).toBe(0.25);
  });

  it("caps per entity, not across entities", () => {
    const destroyed: string[] = [];
    const field = new DamageNumberField<string>(
      () => 0.5,
      policy,
      (t) => destroyed.push(t),
    );
    for (let i = 0; i < 16; i += 1) field.add(spawn("a", `a${i}`));
    field.add(spawn("b", "b0"));
    expect(field.entries).toHaveLength(17);
    field.add(spawn("a", "a16"));
    expect(destroyed).toEqual(["a0"]);
    expect(field.entries.filter((e) => e.capGroupId === "a")).toHaveLength(16);
    expect(field.entries.some((e) => e.payload === "b0")).toBe(true);
  });

  it("fixes position and bottom at creation and holds no entity reference", () => {
    const field = new DamageNumberField<string>(
      () => 0.5,
      policy,
      () => {},
    );
    const source = { x: 3, y: 4 };
    const entry = field.add({ ...spawn("a", "x"), positionTiles: source });
    source.x = 99;
    field.age(0.5);
    expect(entry.positionTiles).toEqual({ x: 3, y: 4 });
    expect(entry.bottomTiles).toBe(0.5);
    expect(entry.offsetXTiles).toBe(0);
    expect(Object.keys(entry).sort()).toEqual([
      "ageSeconds",
      "bottomTiles",
      "capGroupId",
      "offsetXTiles",
      "payload",
      "positionTiles",
    ]);
  });

  it("ages out numbers and clears all", () => {
    const destroyed: string[] = [];
    const field = new DamageNumberField<string>(
      () => 0.5,
      policy,
      (t) => destroyed.push(t),
    );
    field.add(spawn("a", "x"));
    field.age(0.5);
    field.add(spawn("b", "y"));
    field.age(0.5);
    expect(destroyed).toEqual(["x"]);
    field.clear();
    expect(field.entries).toHaveLength(0);
    expect(destroyed).toEqual(["x", "y"]);
  });
});
