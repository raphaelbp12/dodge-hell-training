import { describe, expect, it } from "vitest";
import { palette } from "../config/palette";
import { presentation } from "./presentation";
import { DamageNumberField, damageNumberOffsetYPixels } from "./damage-numbers";
import {
  addEnemyDamageNumbers,
  EnemyDamageWindows,
} from "./enemy-damage-window";

const at = { x: 5, y: 6 };

describe("enemy damage windows", () => {
  it("sums damage inside one window into one number, then starts the next", () => {
    const windows = new EnemyDamageWindows(0.25);
    expect(windows.observe(1, "grunt", 100, 0, at)).toEqual([]);
    expect(windows.observe(1, "grunt", 98, 0.1, at)).toEqual([]);
    expect(windows.observe(1, "grunt", 95, 0.2, at)).toEqual([]);
    expect(windows.observe(1, "grunt", 95, 0.4, at)).toEqual([
      { enemyId: 1, archetypeId: "grunt", damageHp: 5, positionTiles: at },
    ]);
    expect(windows.observe(1, "grunt", 90, 0.45, at)).toEqual([]);
    expect(windows.observe(1, "grunt", 90, 0.8, at)).toEqual([
      { enemyId: 1, archetypeId: "grunt", damageHp: 5, positionTiles: at },
    ]);
  });

  it("keeps enemies separate", () => {
    const windows = new EnemyDamageWindows(0.25);
    windows.observe(1, "grunt", 100, 0, at);
    windows.observe(2, "grunt", 50, 0, at);
    windows.observe(1, "grunt", 97, 0.1, at);
    windows.observe(2, "grunt", 49, 0.1, at);
    const emitted = [
      ...windows.observe(1, "grunt", 97, 0.4, at),
      ...windows.observe(2, "grunt", 49, 0.4, at),
    ];
    expect(emitted).toEqual([
      { enemyId: 1, archetypeId: "grunt", damageHp: 3, positionTiles: at },
      { enemyId: 2, archetypeId: "grunt", damageHp: 1, positionTiles: at },
    ]);
  });

  it("rounds fractional damage up to at least 1 and ignores healing and null health", () => {
    const windows = new EnemyDamageWindows(0.25);
    windows.observe(1, "grunt", 100, 0, at);
    windows.observe(1, "grunt", 99.6, 0.1, at);
    expect(windows.observe(1, "grunt", 99.6, 0.4, at)).toEqual([
      { enemyId: 1, archetypeId: "grunt", damageHp: 1, positionTiles: at },
    ]);
    expect(windows.observe(2, "grunt", null, 0, at)).toEqual([]);
    expect(windows.observe(2, "grunt", null, 1, at)).toEqual([]);
  });

  it("emits the pending damage of an enemy that left, then forgets it", () => {
    const windows = new EnemyDamageWindows(0.25);
    windows.observe(1, "grunt", 100, 0, at);
    windows.observe(1, "grunt", 90, 0.1, at);
    expect(windows.flushGone(new Set([2]))).toEqual([
      { enemyId: 1, archetypeId: "grunt", damageHp: 10, positionTiles: at },
    ]);
    expect(windows.flushGone(new Set([2]))).toEqual([]);
    expect(windows.observe(1, "grunt", 90, 1, at)).toEqual([]);
  });

  it("does not flush live enemies or windows without damage", () => {
    const windows = new EnemyDamageWindows(0.25);
    windows.observe(1, "grunt", 100, 0, at);
    windows.observe(2, "grunt", 100, 0, at);
    windows.observe(2, "grunt", 90, 0.1, at);
    expect(windows.flushGone(new Set([2]))).toEqual([]);
  });

  it("never nets healing against loss", () => {
    const windows = new EnemyDamageWindows(0.25);
    windows.observe(1, "grunt", 100, 0, at);
    windows.observe(1, "grunt", 90, 0.05, at);
    windows.observe(1, "grunt", 100, 0.1, at);
    windows.observe(1, "grunt", 97, 0.15, at);
    expect(windows.observe(1, "grunt", 97, 0.4, at)).toEqual([
      { enemyId: 1, archetypeId: "grunt", damageHp: 13, positionTiles: at },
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
  const bottoms: Record<string, number> = { grunt: 0.5, brute: 2 };
  const setup = () => {
    const destroyed: number[] = [];
    const field = new DamageNumberField<number>(
      () => 1,
      policy,
      (n) => destroyed.push(n),
    );
    const windows = new EnemyDamageWindows(0.25);
    const step = (
      enemies: {
        id: number;
        healthHp: number | null;
        archetypeId: string;
        positionTiles: { x: number; y: number };
      }[],
      t: number,
    ) =>
      addEnemyDamageNumbers(
        windows,
        field,
        enemies,
        t,
        (id) => ranges[id]!,
        (id) => bottoms[id]!,
        (hp) => hp,
      );
    return { field, windows, destroyed, step };
  };

  it("keys numbers by enemy id and sizes them by archetype", () => {
    const { field, step } = setup();
    step(
      [
        {
          id: 1,
          healthHp: 100,
          archetypeId: "grunt",
          positionTiles: { x: 10, y: 1 },
        },
        {
          id: 2,
          healthHp: 100,
          archetypeId: "brute",
          positionTiles: { x: 20, y: 1 },
        },
      ],
      0,
    );
    step(
      [
        {
          id: 1,
          healthHp: 95,
          archetypeId: "grunt",
          positionTiles: { x: 10, y: 1 },
        },
        {
          id: 2,
          healthHp: 90,
          archetypeId: "brute",
          positionTiles: { x: 20, y: 1 },
        },
      ],
      0.1,
    );
    step(
      [
        {
          id: 1,
          healthHp: 95,
          archetypeId: "grunt",
          positionTiles: { x: 10, y: 1 },
        },
        {
          id: 2,
          healthHp: 90,
          archetypeId: "brute",
          positionTiles: { x: 20, y: 1 },
        },
      ],
      0.4,
    );
    expect(
      field.entries.map((e) => [
        e.capGroupId,
        e.payload,
        e.offsetXTiles,
        e.positionTiles,
        e.bottomTiles,
      ]),
    ).toEqual([
      [1, 5, 0.5, { x: 10, y: 1 }, 0.5],
      [2, 10, 2, { x: 20, y: 1 }, 2],
    ]);
  });

  it("creates a drawable number at the last known position when the enemy dies", () => {
    const { field, step } = setup();
    step(
      [
        {
          id: 1,
          healthHp: 100,
          archetypeId: "grunt",
          positionTiles: { x: 10, y: 1 },
        },
      ],
      0,
    );
    step(
      [
        {
          id: 1,
          healthHp: 60,
          archetypeId: "grunt",
          positionTiles: { x: 10, y: 1 },
        },
      ],
      0.1,
    );
    step([], 0.15);
    expect(field.entries).toHaveLength(1);
    const [number] = field.entries;
    expect(number!.payload).toBe(40);
    expect(number!.positionTiles).toEqual({ x: 10, y: 1 });
    expect(number!.bottomTiles).toBe(0.5);
    expect(number!.offsetXTiles).toBeGreaterThanOrEqual(-0.5);
    expect(number!.offsetXTiles).toBeLessThanOrEqual(0.5);
    expect(damageNumberOffsetYPixels(policy, number!.ageSeconds)).toBe(-12);
  });

  it("caps numbers per enemy", () => {
    const { field, destroyed, step } = setup();
    let health = 100;
    for (let i = 0; i < 4; i += 1) {
      step(
        [
          {
            id: 1,
            healthHp: health,
            archetypeId: "grunt",
            positionTiles: { x: 10, y: 1 },
          },
        ],
        i,
      );
      health -= 1;
      step(
        [
          {
            id: 1,
            healthHp: health,
            archetypeId: "grunt",
            positionTiles: { x: 10, y: 1 },
          },
        ],
        i + 0.01,
      );
      step(
        [
          {
            id: 1,
            healthHp: health,
            archetypeId: "grunt",
            positionTiles: { x: 10, y: 1 },
          },
        ],
        i + 0.5,
      );
    }
    expect(field.entries.filter((e) => e.capGroupId === 1)).toHaveLength(2);
    expect(destroyed.length).toBe(2);
  });

  it("restart clearing removes enemy numbers", () => {
    const { field, windows, destroyed, step } = setup();
    step(
      [
        {
          id: 1,
          healthHp: 100,
          archetypeId: "grunt",
          positionTiles: { x: 10, y: 1 },
        },
      ],
      0,
    );
    step(
      [
        {
          id: 1,
          healthHp: 90,
          archetypeId: "grunt",
          positionTiles: { x: 10, y: 1 },
        },
      ],
      0.3,
    );
    step(
      [
        {
          id: 1,
          healthHp: 90,
          archetypeId: "grunt",
          positionTiles: { x: 10, y: 1 },
        },
      ],
      0.6,
    );
    expect(field.entries).toHaveLength(1);
    field.clear();
    windows.clear();
    expect(field.entries).toHaveLength(0);
    expect(destroyed).toEqual([10]);
    step(
      [
        {
          id: 1,
          healthHp: 90,
          archetypeId: "grunt",
          positionTiles: { x: 10, y: 1 },
        },
      ],
      1,
    );
    expect(field.entries).toHaveLength(0);
  });
});
