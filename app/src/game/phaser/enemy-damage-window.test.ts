import { describe, expect, it } from "vitest";
import { palette } from "../config/palette";
import type { SimulationEvent } from "../models";
import { presentation } from "./presentation";
import { DamageNumberField, damageNumberOffsetYPixels } from "./damage-numbers";
import {
  addEnemyDamageNumbers,
  EnemyDamageWindows,
} from "./enemy-damage-window";

const at = { x: 5, y: 6 };

const damaged = (
  enemyId: number,
  amountHp: number,
  elapsedSeconds: number,
  extra: {
    source?: "weapon" | "other";
    killed?: boolean;
    positionTiles?: { x: number; y: number };
    archetypeId?: string;
  } = {},
): SimulationEvent => ({
  kind: "enemy-damaged",
  enemyId,
  archetypeId: extra.archetypeId ?? "grunt",
  amountHp,
  source: extra.source ?? "weapon",
  positionTiles: extra.positionTiles ?? at,
  killed: extra.killed ?? false,
  elapsedSeconds,
});

describe("enemy damage windows", () => {
  it("sums damage inside one window into one number, then starts the next", () => {
    const windows = new EnemyDamageWindows(0.25);
    expect(windows.record(damaged(1, 2, 0))).toEqual([]);
    expect(windows.record(damaged(1, 3, 0.1))).toEqual([]);
    expect(windows.flushDue(0.2)).toEqual([]);
    expect(windows.flushDue(0.25)).toEqual([
      { enemyId: 1, archetypeId: "grunt", damageHp: 5, positionTiles: at },
    ]);
    expect(windows.record(damaged(1, 5, 0.45))).toEqual([]);
    expect(windows.flushDue(0.8)).toEqual([
      { enemyId: 1, archetypeId: "grunt", damageHp: 5, positionTiles: at },
    ]);
  });

  it("closes a window whose event arrives after it expired, then opens a new one", () => {
    const windows = new EnemyDamageWindows(0.25);
    windows.record(damaged(1, 4, 0));
    expect(windows.record(damaged(1, 6, 0.3))).toEqual([
      { enemyId: 1, archetypeId: "grunt", damageHp: 4, positionTiles: at },
    ]);
    expect(windows.flushDue(0.55)).toEqual([
      { enemyId: 1, archetypeId: "grunt", damageHp: 6, positionTiles: at },
    ]);
  });

  it("keeps enemies separate", () => {
    const windows = new EnemyDamageWindows(0.25);
    windows.record(damaged(1, 3, 0));
    windows.record(damaged(2, 1, 0.05));
    expect(windows.flushDue(0.4)).toEqual([
      { enemyId: 1, archetypeId: "grunt", damageHp: 3, positionTiles: at },
      { enemyId: 2, archetypeId: "grunt", damageHp: 1, positionTiles: at },
    ]);
  });

  it("uses the last event's position", () => {
    const windows = new EnemyDamageWindows(0.25);
    windows.record(damaged(1, 1, 0, { positionTiles: { x: 1, y: 1 } }));
    windows.record(damaged(1, 1, 0.1, { positionTiles: { x: 2, y: 3 } }));
    expect(windows.flushDue(0.3)[0]!.positionTiles).toEqual({ x: 2, y: 3 });
  });

  it("emits a one-hit kill at once with the full damage", () => {
    const windows = new EnemyDamageWindows(0.25);
    expect(windows.record(damaged(1, 40, 0, { killed: true }))).toEqual([
      { enemyId: 1, archetypeId: "grunt", damageHp: 40, positionTiles: at },
    ]);
    expect(windows.flushDue(1)).toEqual([]);
  });

  it("emits one number summing earlier damage when a kill follows", () => {
    const windows = new EnemyDamageWindows(0.25);
    windows.record(damaged(1, 10, 0));
    windows.record(damaged(1, 5, 0.1));
    expect(windows.record(damaged(1, 7, 0.15, { killed: true }))).toEqual([
      { enemyId: 1, archetypeId: "grunt", damageHp: 22, positionTiles: at },
    ]);
    expect(windows.flushDue(1)).toEqual([]);
  });

  it("ignores other-source and heal events", () => {
    const windows = new EnemyDamageWindows(0.25);
    expect(windows.record(damaged(1, 9, 0, { source: "other" }))).toEqual([]);
    expect(
      windows.record({
        kind: "enemy-healed",
        enemyId: 1,
        archetypeId: "grunt",
        amountHp: 9,
        positionTiles: at,
        elapsedSeconds: 0,
      }),
    ).toEqual([]);
    expect(windows.flushDue(1)).toEqual([]);
  });

  it("rounds fractional damage up to at least 1", () => {
    const windows = new EnemyDamageWindows(0.25);
    windows.record(damaged(1, 0.4, 0));
    expect(windows.flushDue(0.3)[0]!.damageHp).toBe(1);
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
    maxPerEntity: 16,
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
    const step = (events: SimulationEvent[], t: number) =>
      addEnemyDamageNumbers(
        windows,
        field,
        events,
        t,
        (id) => ranges[id]!,
        (id) => bottoms[id]!,
        (hp) => hp,
      );
    return { field, windows, destroyed, step };
  };

  it("keys numbers by enemy id, sizes them by archetype and places them at the event", () => {
    const { field, step } = setup();
    step(
      [
        damaged(1, 5, 0, { positionTiles: { x: 10, y: 1 } }),
        damaged(2, 10, 0, {
          archetypeId: "brute",
          positionTiles: { x: 20, y: 1 },
        }),
      ],
      0,
    );
    expect(field.entries).toHaveLength(0);
    step([], 0.4);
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

  it("creates a drawable number at once for a killing blow", () => {
    const { field, step } = setup();
    step(
      [damaged(1, 40, 0.1, { killed: true, positionTiles: { x: 10, y: 1 } })],
      0.1,
    );
    expect(field.entries).toHaveLength(1);
    const [number] = field.entries;
    expect(number!.payload).toBe(40);
    expect(number!.positionTiles).toEqual({ x: 10, y: 1 });
    expect(number!.bottomTiles).toBe(0.5);
    expect(number!.offsetXTiles).toBeGreaterThanOrEqual(-0.5);
    expect(number!.offsetXTiles).toBeLessThanOrEqual(0.5);
    expect(damageNumberOffsetYPixels(policy, number!.ageSeconds)).toBe(-12);
  });

  it("caps numbers per enemy at 16", () => {
    const { field, destroyed, step } = setup();
    for (let i = 0; i < 20; i += 1)
      step([damaged(1, 1, i, { killed: true })], i);
    expect(field.entries.filter((e) => e.capGroupId === 1)).toHaveLength(16);
    expect(destroyed.length).toBe(4);
  });

  it("restart clearing removes enemy numbers and open windows", () => {
    const { field, windows, destroyed, step } = setup();
    step([damaged(1, 10, 0.3, { killed: true })], 0.3);
    step([damaged(2, 3, 0.4)], 0.4);
    expect(field.entries).toHaveLength(1);
    field.clear();
    windows.clear();
    expect(field.entries).toHaveLength(0);
    expect(destroyed).toEqual([10]);
    step([], 1);
    expect(field.entries).toHaveLength(0);
  });
});
