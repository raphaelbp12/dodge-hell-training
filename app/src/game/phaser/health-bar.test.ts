import { describe, expect, test } from "vitest";
import { enemyHealthBarLayout, healthBarLayout } from "./health-bar";
import { presentation } from "./presentation";

const style = {
  widthCssPixels: 48,
  heightCssPixels: 6,
  gapCssPixels: 6,
  borderCssPixels: 1,
};
const base = { bottomTiles: 0.5, pixelsPerTile: 32, zoom: 2, style };

describe("healthBarLayout (plan V31 D-31-12, D-31-16)", () => {
  test.each([
    [100, 1],
    [50, 0.5],
    [0, 0],
  ])("fills %d of 100 HP as ratio %d", (healthHp, ratio) => {
    const layout = healthBarLayout({ ...base, healthHp, maxHealthHp: 100, hidden: false })!;
    expect(layout.fill.width).toBeCloseTo(layout.empty.width * ratio);
    expect(layout.fill.height).toBe(layout.empty.height);
  });

  test("is hidden when invulnerable or when HP is not defined", () => {
    expect(healthBarLayout({ ...base, healthHp: 5, maxHealthHp: 10, hidden: true })).toBeNull();
    expect(healthBarLayout({ ...base, healthHp: null, maxHealthHp: 10, hidden: false })).toBeNull();
    expect(healthBarLayout({ ...base, healthHp: 5, maxHealthHp: null, hidden: false })).toBeNull();
  });

  test("places a centred bar one gap below the body bottom, in world pixels", () => {
    const layout = healthBarLayout({ ...base, healthHp: 10, maxHealthHp: 10, hidden: false })!;
    expect(layout.empty).toEqual({ x: -12, y: 0.5 * 32 + 3, width: 24, height: 3 });
    expect(layout.border).toEqual({ x: -12.5, y: 0.5 * 32 + 2.5, width: 25, height: 4 });
    expect(layout.fill.x).toBe(layout.empty.x);
    expect(layout.fill.y).toBe(layout.empty.y);
  });
});

describe("the gap and the bar height are separate style values", () => {
  test("a gap that differs from the height offsets the bar by the gap alone", () => {
    const distinct = {
      widthCssPixels: 48,
      heightCssPixels: 4,
      gapCssPixels: 10,
      borderCssPixels: 1,
    };
    const layout = healthBarLayout({
      ...base,
      zoom: 1,
      style: distinct,
      healthHp: 10,
      maxHealthHp: 10,
      hidden: false,
    })!;
    expect(layout.empty.y - 0.5 * 32).toBe(distinct.gapCssPixels);
    expect(layout.empty.height).toBe(distinct.heightCssPixels);
  });
});

describe("the player's bar gap (SAFE-44, plan V37 D-37-1)", () => {
  test.each([1, 2, 3])(
    "sits presentation.healthBar.gapCssPixels below the body on screen at zoom %d",
    (zoom) => {
      const { healthBar } = presentation;
      const input = {
        bottomTiles: 0.5,
        pixelsPerTile: 32,
        zoom,
        style: healthBar,
        healthHp: 10,
        maxHealthHp: 10,
        hidden: false,
      };
      const layout = healthBarLayout(input)!;
      const bodyBottomWorldPixels = input.bottomTiles * input.pixelsPerTile;
      expect((layout.empty.y - bodyBottomWorldPixels) * zoom).toBeCloseTo(
        healthBar.gapCssPixels,
      );
      // The gap is one bar height, give or take one border width: the range
      // the browser spec measures on screen (the specs in tests/), stated from
      // the named style values so a changed constant fails here too.
      expect(
        Math.abs(healthBar.gapCssPixels - healthBar.heightCssPixels),
      ).toBeLessThanOrEqual(healthBar.borderCssPixels);
      // The border draws one border width above the bar, inside the gap.
      expect((layout.border.y - bodyBottomWorldPixels) * zoom).toBeCloseTo(
        healthBar.gapCssPixels - healthBar.borderCssPixels,
      );
    },
  );
});

describe("enemyHealthBarLayout", () => {
  const enemy = { healthHp: 30, maxHealthHp: 120, invulnerableUntilSeconds: 0 };

  test("draws no bar for an enemy without a health block", () => {
    expect(
      enemyHealthBarLayout({ healthHp: null, maxHealthHp: null, invulnerableUntilSeconds: 0 }, 1, base),
    ).toBeNull();
  });

  test("hides the bar while the enemy is invulnerable and shows it once that ends", () => {
    const shielded = { ...enemy, invulnerableUntilSeconds: 2 };
    expect(enemyHealthBarLayout(shielded, 1.9, base)).toBeNull();
    expect(enemyHealthBarLayout(shielded, 2, base)).not.toBeNull();
  });

  test("fills a damaged enemy by its HP ratio", () => {
    const layout = enemyHealthBarLayout(enemy, 1, base)!;
    expect(layout.fill.width).toBeCloseTo(layout.empty.width * 0.25);
  });
});
