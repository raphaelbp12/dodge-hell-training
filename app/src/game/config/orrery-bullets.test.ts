import { expect, test } from "vitest";
import { AUTHORED_APPEARANCES, AUTHORED_ARCHETYPES, AUTHORED_PROJECTILES } from "./data";
import { encounterConfigOf, projectileOf } from "./encounter";

// Plan V59 Value Sheet, "Projectiles". Turn-rate signs are decided by orrery-encounter.test.ts.
const SHEET = {
  "orrery-cage-inner": {
    damage: 100,
    speed: 4,
    conditions: [],
    motion: { kind: "turning", rangeTiles: 10.2102, turnRateDegreesPerSecond: 23.5059 },
    body: { shape: "rectangle", widthTiles: 0.6, heightTiles: 0.3 },
  },
  "orrery-cage-outer": {
    damage: 100,
    speed: 4,
    conditions: [],
    motion: { kind: "turning", rangeTiles: 11.2574, turnRateDegreesPerSecond: -21.3194 },
    body: { shape: "rectangle", widthTiles: 0.6, heightTiles: 0.3 },
  },
  "orrery-spark": {
    damage: 60,
    speed: 3.5,
    conditions: [],
    motion: { kind: "linear", rangeTiles: 9.5 },
    body: { shape: "shard-hexagon", widthTiles: 0.45, heightTiles: 0.45 },
  },
  "orrery-comet": {
    damage: 60,
    speed: 0.8,
    conditions: [{ key: "exposed", seconds: 4 }],
    motion: {
      kind: "accelerating",
      rangeTiles: 16,
      delaySeconds: 0.6,
      accelerationTilesPerSecondSquared: 5,
      finalSpeedTilesPerSecond: 4.2,
    },
    body: { shape: "shard-hexagon", widthTiles: 0.5, heightTiles: 0.5 },
  },
  "orrery-meteor": {
    damage: 50,
    speed: 3.5,
    conditions: [{ key: "cursed", seconds: 4 }],
    motion: { kind: "linear", rangeTiles: 21 },
    body: { shape: "rectangle", widthTiles: 0.7, heightTiles: 0.25 },
  },
} as const;

test.each(Object.entries(SHEET))("%s loads with the sheet's values", (id, row) => {
  const projectile = AUTHORED_PROJECTILES[id];
  expect(projectile.type).toBe("bullet");
  if (projectile.type !== "bullet") return;
  expect(projectile.source).toBe("trainer-authored, plan V59");
  expect(projectile.speedTilesPerSecond).toBe(row.speed);
  expect(projectile.damageHp).toBe(row.damage);
  expect(projectile.armorPiercing).toBe(true);
  expect(projectile.conditions).toEqual(row.conditions);
  expect(projectile.hitPolicy).toBe("once-per-shard");
  expect(projectile.expiration).toBe("lifetime-only");
  expect(projectile.motion).toEqual(row.motion);
  expect(projectile.body).toEqual(row.body);
});

test.each(Object.keys(SHEET))("%s resolves its appearance", (id) => {
  const spec = projectileOf(encounterConfigOf("killer-bee-queen"), id);
  expect(spec.appearance?.id).toBe(id);
  expect(AUTHORED_APPEARANCES.appearances[id].source).toBe("trainer-authored, plan V59");
});

test("a cage shot's range is a sixth of its ring and its turn rate is speed over radius", () => {
  for (const [id, radius] of [["orrery-cage-inner", 9.75], ["orrery-cage-outer", 10.75]] as const) {
    const motion = SHEET[id].motion;
    expect(motion.rangeTiles).toBeCloseTo((2 * Math.PI * radius) / 6, 3);
    expect(Math.abs(motion.turnRateDegreesPerSecond)).toBeCloseTo((4 / radius) * (180 / Math.PI), 3);
  }
});

// `+ 0` turns a rounded -0 into 0, as JSON stores it.
const polar = (r: number, degrees: number) => ({
  x: Math.round(r * Math.cos((degrees * Math.PI) / 180) * 1e4) / 1e4 + 0,
  y: Math.round(r * Math.sin((degrees * Math.PI) / 180) * 1e4) / 1e4 + 0,
});
const range = (n: number) => Array.from({ length: n }, (_, k) => k);
const PATTERNS = [
  range(16).map((k) => polar(5.5, 22.5 * k)), // ring
  range(16).map((k) => polar(1.5 + 0.5 * k, 40 * k)), // spiral
  [45, 135, 225, 315].flatMap((b) => [2.5, 4.5, 6.5, 8.5].map((r) => polar(r, b))), // cross
  [
    ...range(8).map((k) => polar(3, 45 * k)),
    ...range(8).map((k) => polar(7, 22.5 + 45 * k)),
  ], // lattice
];

test("the sky has one wave of four sixteen-star patterns, inside the arena", () => {
  const sky = AUTHORED_ARCHETYPES["orrery-sky"];
  expect(sky.spawnWaves).toHaveLength(1);
  const wave = sky.spawnWaves![0];
  expect(wave.archetype).toBe("orrery-star");
  expect(wave.firstSpawnSeconds).toBe(4);
  expect(wave.everySeconds).toBe(6);
  expect(wave.maxConcurrent).toBe(16);
  expect(wave.patterns).toHaveLength(4);
  for (const [i, pattern] of wave.patterns.entries()) {
    expect(pattern).toHaveLength(16);
    expect(pattern).toEqual(PATTERNS[i]);
    for (const p of pattern) expect(Math.hypot(p.x, p.y)).toBeLessThan(11.5);
  }
});
