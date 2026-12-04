import { describe, expect, it } from "vitest";
import { palette } from "../config/palette";
import { presentation } from "./presentation";
import { DamageNumberField } from "./damage-numbers";
import {
  addEnemyDamageNumbers,
  EnemyDamageWindows,
} from "./enemy-damage-window";

describe("enemy damage windows", () => {
  it("sums damage inside one window into one number, then starts the next", () => {
    const windows = new EnemyDamageWindows(0.25);
    expect(windows.observe(1, "grunt", 100, 0)).toEqual([]);
    expect(windows.observe(1, "grunt", 98, 0.1)).toEqual([]);
    expect(windows.observe(1, "grunt", 95, 0.2)).toEqual([]);
    expect(windows.observe(1, "grunt", 95, 0.4)).toEqual([
      { enemyId: 1, archetypeId: "grunt", damageHp: 5 },
    ]);
    expect(windows.observe(1, "grunt", 90, 0.45)).toEqual([]);
    expect(windows.observe(1, "grunt", 90, 0.8)).toEqual([
      { enemyId: 1, archetypeId: "grunt", damageHp: 5 },
    ]);
  });

  it("keeps enemies separate", () => {
    const windows = new EnemyDamageWindows(0.25);
    windows.observe(1, "grunt", 100, 0);
    windows.observe(2, "grunt", 50, 0);
    windows.observe(1, "grunt", 97, 0.1);
    windows.observe(2, "grunt", 49, 0.1);
    const emitted = [
      ...windows.observe(1, "grunt", 97, 0.4),
      ...windows.observe(2, "grunt", 49, 0.4),
    ];
    expect(emitted).toEqual([
      { enemyId: 1, archetypeId: "grunt", damageHp: 3 },
      { enemyId: 2, archetypeId: "grunt", damageHp: 1 },
    ]);
  });

  it("rounds fractional damage up to at least 1 and ignores healing and null health", () => {
    const windows = new EnemyDamageWindows(0.25);
    windows.observe(1, "grunt", 100, 0);
    windows.observe(1, "grunt", 99.6, 0.1);
    expect(windows.observe(1, "grunt", 99.6, 0.4)).toEqual([
      { enemyId: 1, archetypeId: "grunt", damageHp: 1 },
    ]);
    expect(windows.observe(2, "grunt", null, 0)).toEqual([]);
    expect(windows.observe(2, "grunt", null, 1)).toEqual([]);
  });

  it("emits the pending damage of an enemy that left, then forgets it", () => {
    const windows = new EnemyDamageWindows(0.25);
    windows.observe(1, "grunt", 100, 0);
    windows.observe(1, "grunt", 90, 0.1);
    expect(windows.flushGone(new Set([2]))).toEqual([
      { enemyId: 1, archetypeId: "grunt", damageHp: 10 },
    ]);
    expect(windows.flushGone(new Set([2]))).toEqual([]);
    expect(windows.observe(1, "grunt", 90, 1)).toEqual([]);
  });

  it("does not flush live enemies or windows without damage", () => {
    const windows = new EnemyDamageWindows(0.25);
    windows.observe(1, "grunt", 100, 0);
    windows.observe(2, "grunt", 100, 0);
    windows.observe(2, "grunt", 90, 0.1);
    expect(windows.flushGone(new Set([2]))).toEqual([]);
  });

  it("never nets healing against loss", () => {
    const windows = new EnemyDamageWindows(0.25);
    windows.observe(1, "grunt", 100, 0);
    windows.observe(1, "grunt", 90, 0.05);
    windows.observe(1, "grunt", 100, 0.1);
    windows.observe(1, "grunt", 97, 0.15);
    expect(windows.observe(1, "grunt", 97, 0.4)).toEqual([
      { enemyId: 1, archetypeId: "grunt", damageHp: 13 },
    ]);
  });

  it("uses a 0.25 s interval and a white enemy colour", () => {
    expect(presentation.hitNumbers.enemyIntervalSeconds).toBe(0.25);
    expect(palette.enemyHitNumber.fill).toBe("#ffffff");
    expect(presentation.hitNumbers.enemyColor).toBe("#ffffff");
    expect(palette.enemyHitNumber.stroke).toBe(palette.hitNumber.stroke);
  });
});

describe("enemy damage number wiring", () => {
  const policy = {
    lifetimeSeconds: 0.9,
    riseCssPixels: 28,
    gapCssPixels: 12,
    maxPerEntity: 2,
  };
  const ranges: Record<string, { minTiles: number; maxTiles: number }> = {
    grunt: { minTiles: -0.5, maxTiles: 0.5 },
    brute: { minTiles: -2, maxTiles: 2 },
  };
  const setup = () => {
    const destroyed: number[] = [];
    const field = new DamageNumberField<number>(
      () => 1,
      policy,
      (n) => destroyed.push(n),
    );
    const windows = new EnemyDamageWindows(0.25);
    const step = (
      enemies: { id: number; healthHp: number | null; archetypeId: string }[],
      t: number,
    ) =>
      addEnemyDamageNumbers(
        windows,
        field,
        enemies,
        t,
        (id) => ranges[id]!,
        (hp) => hp,
      );
    return { field, windows, destroyed, step };
  };

  it("keys numbers by enemy id and sizes them by archetype", () => {
    const { field, step } = setup();
    step(
      [
        { id: 1, healthHp: 100, archetypeId: "grunt" },
        { id: 2, healthHp: 100, archetypeId: "brute" },
      ],
      0,
    );
    step(
      [
        { id: 1, healthHp: 95, archetypeId: "grunt" },
        { id: 2, healthHp: 90, archetypeId: "brute" },
      ],
      0.1,
    );
    step(
      [
        { id: 1, healthHp: 95, archetypeId: "grunt" },
        { id: 2, healthHp: 90, archetypeId: "brute" },
      ],
      0.4,
    );
    expect(
      field.entries.map((e) => [e.key, e.payload, e.offsetXTiles]),
    ).toEqual([
      [1, 5, 0.5],
      [2, 10, 2],
    ]);
  });

  it("emits the final pending damage when the enemy dies and keeps its numbers", () => {
    const { field, step } = setup();
    step([{ id: 1, healthHp: 100, archetypeId: "grunt" }], 0);
    step([{ id: 1, healthHp: 60, archetypeId: "grunt" }], 0.1);
    step([], 0.15);
    expect(field.entries.map((e) => [e.key, e.payload])).toEqual([[1, 40]]);
  });

  it("caps numbers per enemy", () => {
    const { field, destroyed, step } = setup();
    let health = 100;
    for (let i = 0; i < 4; i += 1) {
      step([{ id: 1, healthHp: health, archetypeId: "grunt" }], i);
      health -= 1;
      step([{ id: 1, healthHp: health, archetypeId: "grunt" }], i + 0.01);
      step([{ id: 1, healthHp: health, archetypeId: "grunt" }], i + 0.5);
    }
    expect(field.entries.filter((e) => e.key === 1)).toHaveLength(2);
    expect(destroyed.length).toBe(2);
  });

  it("restart clearing removes enemy numbers", () => {
    const { field, windows, destroyed, step } = setup();
    step([{ id: 1, healthHp: 100, archetypeId: "grunt" }], 0);
    step([{ id: 1, healthHp: 90, archetypeId: "grunt" }], 0.3);
    step([{ id: 1, healthHp: 90, archetypeId: "grunt" }], 0.6);
    expect(field.entries).toHaveLength(1);
    field.clear();
    windows.clear();
    expect(field.entries).toHaveLength(0);
    expect(destroyed).toEqual([10]);
    step([{ id: 1, healthHp: 90, archetypeId: "grunt" }], 1);
    expect(field.entries).toHaveLength(0);
  });
});
