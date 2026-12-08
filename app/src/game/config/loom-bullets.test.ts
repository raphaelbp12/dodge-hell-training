import { expect, test } from "vitest";
import {
  sweptConvexPartsOverlap,
  transformBodyParts,
  transformBodyVertices,
} from "../simulation/geometry";
import { AUTHORED_APPEARANCES, AUTHORED_PROJECTILES, loadOutline } from "./data";
import { encounterConfigOf, projectileOf } from "./encounter";

// Plan V40 Loom Value Sheet (DC-V40-4, DC-V40-16, DC-V40-20).
const SHEET = {
  "loom-orb": { speed: 3, range: 14, shape: "beveled-octagon", w: 0.6, h: 0.6, damage: 70 },
  "loom-dart": { speed: 4.5, range: 20, shape: "rectangle", w: 0.7, h: 0.2, damage: 100 },
  "loom-bolt": { speed: 12, range: 23, shape: "rectangle", w: 1.0, h: 0.35, damage: 150 },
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
  expect(projectile.body).toEqual({ shape: row.shape, widthTiles: row.w, heightTiles: row.h });
});

test.each(Object.keys(SHEET))("%s resolves its body outline and its appearance", (id) => {
  const spec = projectileOf(encounterConfigOf("killer-bee-queen"), id);
  const row = SHEET[id as keyof typeof SHEET];
  const xs = spec.verticesTiles.map((v) => v.x);
  const ys = spec.verticesTiles.map((v) => v.y);
  expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(row.w, 9);
  expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(row.h, 9);
  expect(spec.collisionPartsTiles).toEqual([spec.verticesTiles]);
  expect(spec.appearance?.id).toBe(id);
  expect(AUTHORED_APPEARANCES.appearances[id].source).toBe("trainer-authored, plan V40 DC-V40-20");
});

test.each(Object.keys(SHEET))("%s is drawn at about the size of its body", (id) => {
  const row = SHEET[id as keyof typeof SHEET];
  const appearance = projectileOf(encounterConfigOf("killer-bee-queen"), id).appearance!;
  expect(Math.abs(appearance.visualWidthTiles - row.w)).toBeLessThan(0.1);
  expect(Math.abs(appearance.visualHeightTiles - row.h)).toBeLessThan(0.1);
});

test("a dart's body turns with its flight direction", () => {
  const dart = projectileOf(encounterConfigOf("killer-bee-queen"), "loom-dart");
  const target = transformBodyVertices(
    [
      { x: -0.1, y: -0.1 },
      { x: 0.1, y: -0.1 },
      { x: 0.1, y: 0.1 },
      { x: -0.1, y: 0.1 },
    ],
    { x: 0.5, y: 0 },
  );
  const still = { x: 0, y: 0 };
  const hitAlong = (orientation: number, at: { x: number; y: number }) =>
    sweptConvexPartsOverlap(
      transformBodyParts(dart.collisionPartsTiles, { x: 0, y: 0 }, orientation),
      still,
      transformBodyVertices(
        target.map((v) => ({ x: v.x - 0.5 + at.x, y: v.y - 0 + at.y })),
        { x: 0, y: 0 },
      ),
      still,
    );
  // Flying east (0 rad): the 0.7-tile length lies along x, so a target 0.3 east is hit.
  expect(hitAlong(0, { x: 0.3, y: 0 })).toBe(true);
  expect(hitAlong(0, { x: 0, y: 0.3 })).toBe(false);
  // Flying south (pi/2): the length lies along y.
  expect(hitAlong(Math.PI / 2, { x: 0, y: 0.3 })).toBe(true);
  expect(hitAlong(Math.PI / 2, { x: 0.3, y: 0 })).toBe(false);
});
