import { describe, expect, it } from "vitest";
import {
  DamageNumberField,
  damageNumberOffsetXTiles,
  damageNumberOffsetYPixels,
  hitboxWidthTiles,
} from "./damage-numbers";

const policy = { lifetimeSeconds: 0.9, riseCssPixels: 28, gapCssPixels: 12, maxPerEntity: 16 };

function sequence(values: number[]): () => number {
  let index = 0;
  return () => values[index++ % values.length]!;
}

describe("damage numbers", () => {
  it("measures the hitbox width from the vertices", () => {
    expect(hitboxWidthTiles([{ x: -0.5, y: 0 }, { x: 0.75, y: 1 }, { x: 0, y: -1 }])).toBe(1.25);
  });

  it("keeps X inside the hitbox width for many draws", () => {
    let state = 7;
    const random = () => {
      state = (state * 16807) % 2147483647;
      return (state - 1) / 2147483646;
    };
    for (let i = 0; i < 500; i += 1) {
      const offset = damageNumberOffsetXTiles(random, 1.5);
      expect(Math.abs(offset)).toBeLessThanOrEqual(0.75);
    }
    expect(damageNumberOffsetXTiles(() => 0, 2)).toBe(-1);
    expect(damageNumberOffsetXTiles(() => 0.5, 2)).toBe(0);
  });

  it("places Y above the body by the gap plus the rise", () => {
    expect(damageNumberOffsetYPixels(policy, 0)).toBe(-12);
    expect(damageNumberOffsetYPixels(policy, 0.9)).toBe(-40);
    expect(damageNumberOffsetYPixels(policy, 0.45)).toBeLessThan(-12);
  });

  it("draws the offset from the injected random source", () => {
    const field = new DamageNumberField<string>(sequence([0.25, 0.75]), policy, () => {});
    const a = field.add("e1", 2, "a");
    const b = field.add("e1", 2, "b");
    expect(a.offsetXTiles).toBe(-0.5);
    expect(b.offsetXTiles).toBe(0.5);
  });

  it("caps per entity, not across entities", () => {
    const destroyed: string[] = [];
    const field = new DamageNumberField<string>(() => 0.5, policy, (t) => destroyed.push(t));
    for (let i = 0; i < 16; i += 1) field.add("a", 1, `a${i}`);
    field.add("b", 1, "b0");
    expect(field.entries).toHaveLength(17);
    field.add("a", 1, "a16");
    expect(destroyed).toEqual(["a0"]);
    expect(field.entries.filter((e) => e.key === "a")).toHaveLength(16);
    expect(field.entries.some((e) => e.payload === "b0")).toBe(true);
  });

  it("ages out numbers and clears all", () => {
    const destroyed: string[] = [];
    const field = new DamageNumberField<string>(() => 0.5, policy, (t) => destroyed.push(t));
    field.add("a", 1, "x");
    field.age(0.5);
    field.add("b", 1, "y");
    field.age(0.5);
    expect(destroyed).toEqual(["x"]);
    field.clear();
    expect(field.entries).toHaveLength(0);
    expect(destroyed).toEqual(["x", "y"]);
  });
});
