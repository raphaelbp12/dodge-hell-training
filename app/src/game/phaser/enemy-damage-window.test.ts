import { describe, expect, it } from "vitest";
import { palette } from "../config/palette";
import { presentation } from "./presentation";
import { EnemyDamageWindows } from "./enemy-damage-window";

describe("enemy damage windows", () => {
  it("sums damage inside one window into one number, then starts the next", () => {
    const windows = new EnemyDamageWindows(0.25);
    expect(windows.observe(1, 100, 0)).toEqual([]);
    expect(windows.observe(1, 98, 0.1)).toEqual([]);
    expect(windows.observe(1, 95, 0.2)).toEqual([]);
    expect(windows.observe(1, 95, 0.4)).toEqual([{ enemyId: 1, damageHp: 5 }]);
    expect(windows.observe(1, 90, 0.45)).toEqual([]);
    expect(windows.observe(1, 90, 0.8)).toEqual([{ enemyId: 1, damageHp: 5 }]);
  });

  it("keeps enemies separate", () => {
    const windows = new EnemyDamageWindows(0.25);
    windows.observe(1, 100, 0);
    windows.observe(2, 50, 0);
    windows.observe(1, 97, 0.1);
    windows.observe(2, 49, 0.1);
    const emitted = [...windows.observe(1, 97, 0.4), ...windows.observe(2, 49, 0.4)];
    expect(emitted).toEqual([
      { enemyId: 1, damageHp: 3 },
      { enemyId: 2, damageHp: 1 },
    ]);
  });

  it("rounds fractional damage up to at least 1 and ignores healing and null health", () => {
    const windows = new EnemyDamageWindows(0.25);
    windows.observe(1, 100, 0);
    windows.observe(1, 99.6, 0.1);
    expect(windows.observe(1, 99.6, 0.4)).toEqual([{ enemyId: 1, damageHp: 1 }]);
    expect(windows.observe(2, null, 0)).toEqual([]);
    expect(windows.observe(2, null, 1)).toEqual([]);
  });

  it("forgets enemies that are gone", () => {
    const windows = new EnemyDamageWindows(0.25);
    windows.observe(1, 100, 0);
    windows.observe(1, 90, 0.1);
    windows.retainOnly(new Set([2]));
    expect(windows.observe(1, 90, 1)).toEqual([]);
  });

  it("uses a 0.25 s interval and a white enemy colour", () => {
    expect(presentation.hitNumbers.enemyIntervalSeconds).toBe(0.25);
    expect(palette.enemyHitNumber.fill).toBe("#ffffff");
    expect(presentation.hitNumbers.enemyColor).toBe("#ffffff");
    expect(palette.enemyHitNumber.stroke).toBe(palette.hitNumber.stroke);
  });
});
