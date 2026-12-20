import { expect, test } from "vitest";
import { AUTHORED_APPEARANCES, AUTHORED_PROJECTILES, loadOutline } from "./data";
import { encounterConfigOf, projectileOf } from "./encounter";

// Plan V40 Loom Value Sheet (DC-V40-4, DC-V40-16, DC-V40-20).
const SHEET = {
  "loom-orb": { speed: 3, range: 14, w: 0.6, h: 0.6, damage: 70 },
  "loom-dart": { speed: 4.5, range: 20, w: 0.7, h: 0.2, damage: 100 },
  "loom-bolt": { speed: 12, range: 23, w: 1.0, h: 0.35, damage: 150 },
} as const;

test("the rectangle outline is a unit box", () => {
  expect(loadOutline("rectangle")).toHaveLength(4);
});

test.each(Object.entries(SHEET))("%s loads with the sheet's values", (id, row) => {
  const projectile = AUTHORED_PROJECTILES[id];
  expect(projectile.type).toBe("bullet");
  if (projectile.type !== "bullet") return;
  expect(projectile.speedTilesPerSecond).toBe(row.speed);
  expect(projectile.damageHp).toBe(row.damage);
  expect(projectile.armorPiercing).toBe(false);
  expect(projectile.conditions).toEqual([]);
  expect(projectile.hitPolicy).toBe("once-per-shard");
  expect(projectile.motion).toEqual({ kind: "linear", rangeTiles: row.range });
  expect(projectile.body).toBeUndefined();
});

test.each(Object.keys(SHEET))("%s resolves its appearance", (id) => {
  const spec = projectileOf(encounterConfigOf("killer-bee-queen"), id);
  expect(spec.appearance?.id).toBe(id);
  expect(AUTHORED_APPEARANCES.appearances[id].source).toBe("trainer-authored, plan V40 DC-V40-20");
});

test.each(Object.keys(SHEET))("%s is drawn at about the sheet size", (id) => {
  const row = SHEET[id as keyof typeof SHEET];
  const appearance = projectileOf(encounterConfigOf("killer-bee-queen"), id).appearance!;
  expect(Math.abs(appearance.visualWidthTiles - row.w)).toBeLessThan(0.1);
  expect(Math.abs(appearance.visualHeightTiles - row.h)).toBeLessThan(0.1);
});
