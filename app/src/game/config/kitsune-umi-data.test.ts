import { expect, test } from "vitest";
import { AUTHORED_APPEARANCES, AUTHORED_PROJECTILES, validateProjectiles } from "./data";
import { encounterConfigOf, projectileOf } from "./encounter";
import projectilesData from "../data/projectiles.json";
import umiController from "../data/enemies/umi-controller.json";
import { encounterConfigOf as configOf } from "./encounter/authored";

// The RealmEye wiki's Kitsune Umi tables (read 2026-12-17); rows with another `from` come from a fan game.
const SHEET = {
  "umi-foxfire": {
    from: "Umi Practice, Rage",
    damage: 60,
    speed: 2,
    conditions: [],
    motion: { kind: "accelerating", rangeTiles: 20.5, delaySeconds: 0.75, accelerationTilesPerSecondSquared: 1, finalSpeedTilesPerSecond: 4 },
    appearance: "umi-foxfire",
    rotationOffset: 45,
  },
  "umi-cage-12-5": {
    from: "Umi Simulator Rage",
    damage: 100,
    speed: 6.544984694978735,
    conditions: [],
    motion: { kind: "turning", rangeTiles: 19.634954084936204, turnRateDegreesPerSecond: -30 },
    appearance: "umi-cage",
    rotationOffset: 45,
  },
  "umi-marker-6": { from: "Umi Simulator Rage", damage: 0, speed: 0, conditions: [], staged: 2, next: "umi-mine", appearance: "umi-marker" },
  "umi-marker-8": { from: "Umi Simulator Rage", damage: 0, speed: 1.125, conditions: [], staged: 2, next: "umi-mine", appearance: "umi-marker" },
  "umi-marker-12": { from: "Umi Simulator Rage", damage: 0, speed: 2.25, conditions: [], staged: 2, next: "umi-mine", appearance: "umi-marker" },
  "umi-marker-16": { from: "Umi Simulator Rage", damage: 0, speed: 3.375, conditions: [], staged: 2, next: "umi-mine", appearance: "umi-marker" },
  "umi-marker-32": { from: "Umi Simulator Rage", damage: 0, speed: 4.5, conditions: [], staged: 2, next: "umi-mine", appearance: "umi-marker" },
  "umi-marker-48": { from: "Umi Simulator Rage", damage: 0, speed: 5.625, conditions: [], staged: 2, next: "umi-mine", appearance: "umi-marker" },
  "umi-mine": {
    from: "RealmEye wiki, Kitsune Umi, Rage",
    damage: 40,
    speed: 0.5,
    conditions: [{ key: "exposed", seconds: 5 }],
    motion: { kind: "linear", rangeTiles: 2.5, spinDegreesPerSecond: -60 },
    appearance: "umi-mine",
  },
  "umi-fourway": {
    from: "RealmEye wiki, Kitsune Umi, Rage",
    damage: 60,
    speed: 3.5,
    conditions: [],
    motion: { kind: "linear", rangeTiles: 19.9 },
    appearance: "umi-fourway",
    rotationOffset: 45,
  },
  "umi-curse": {
    from: "RealmEye wiki, Kitsune Umi, Rage",
    damage: 50,
    speed: 3.5,
    conditions: [{ key: "cursed", seconds: 4 }],
    motion: { kind: "linear", rangeTiles: 17.5 },
    appearance: "umi-curse",
    rotationOffset: 45,
  },
  "umi-foxfire-fast": {
    from: "RealmEye wiki, Kitsune Umi, Procession",
    damage: 60,
    speed: 0,
    conditions: [{ key: "exposed", seconds: 4 }],
    motion: { kind: "accelerating", rangeTiles: 20.5, delaySeconds: 0.2, accelerationTilesPerSecondSquared: 3, finalSpeedTilesPerSecond: 4 },
    appearance: "umi-foxfire",
    rotationOffset: 45,
  },
  "umi-foxfire-slow": {
    from: "RealmEye wiki, Kitsune Umi, Procession",
    damage: 50,
    speed: 0,
    conditions: [{ key: "exposed", seconds: 4 }],
    motion: { kind: "accelerating", rangeTiles: 19.7, delaySeconds: 0.4, accelerationTilesPerSecondSquared: 1.8, finalSpeedTilesPerSecond: 3.5 },
    appearance: "umi-foxfire",
    rotationOffset: 45,
  },
  "umi-wall": {
    from: "RealmEye wiki, Kitsune Umi, Procession",
    damage: 80,
    speed: 3.5,
    conditions: [],
    motion: { kind: "linear", rangeTiles: 22.5, spinDegreesPerSecond: -60 },
    appearance: "umi-wall",
    rotationOffset: 45,
  },
  "umi-rain-slow": {
    from: "RealmEye wiki, Kitsune Umi, Procession",
    damage: 60,
    speed: 2,
    conditions: [{ key: "cursed", seconds: 2.4 }],
    motion: { kind: "linear", rangeTiles: 22 },
    appearance: "umi-rain",
    rotationOffset: -90,
  },
  "umi-rain-fast": {
    from: "RealmEye wiki, Kitsune Umi, Procession",
    damage: 60,
    speed: 3.5,
    conditions: [{ key: "cursed", seconds: 2.4 }],
    motion: { kind: "linear", rangeTiles: 22 },
    appearance: "umi-rain-small",
    rotationOffset: -90,
  },
  "umi-spiral-five": {
    from: "RealmEye wiki, Kitsune Umi, Finale",
    damage: 50,
    speed: 1.3,
    conditions: [{ key: "cursed", seconds: 2.4 }],
    motion: { kind: "turning", rangeTiles: 13, turnRateDegreesPerSecond: 13 },
    appearance: "umi-cage-small",
    rotationOffset: 45,
  },
  "umi-spiral-six": {
    from: "RealmEye wiki, Kitsune Umi, Finale",
    damage: 50,
    speed: 1.5,
    conditions: [{ key: "cursed", seconds: 2.4 }],
    motion: { kind: "turning", rangeTiles: 15, turnRateDegreesPerSecond: -13 },
    appearance: "umi-cage-small",
    rotationOffset: 45,
  },
  "umi-fence": {
    from: "RealmEye wiki, Kitsune Umi, Finale",
    damage: 60,
    speed: 4,
    conditions: [{ key: "cursed", seconds: 1 }],
    motion: { kind: "linear", rangeTiles: 15 },
    appearance: "umi-cage-small",
    rotationOffset: 45,
  },
  "umi-explosion-slow": {
    from: "RealmEye wiki, Kitsune Umi, Finale",
    damage: 50,
    speed: 2.5,
    conditions: [],
    motion: { kind: "accelerating", rangeTiles: 3.39625, delaySeconds: 0.1, accelerationTilesPerSecondSquared: 1, finalSpeedTilesPerSecond: 0.05 },
    appearance: "umi-foxfire",
    rotationOffset: 45,
  },
  "umi-explosion-fast": {
    from: "RealmEye wiki, Kitsune Umi, Finale",
    damage: 50,
    speed: 3,
    conditions: [],
    motion: { kind: "accelerating", rangeTiles: 6.256, delaySeconds: 0.2, accelerationTilesPerSecondSquared: 0.7, finalSpeedTilesPerSecond: 0.05 },
    appearance: "umi-foxfire",
    rotationOffset: 45,
  },
  "umi-explosion-rainbow": {
    from: "RealmEye wiki, Kitsune Umi, Finale",
    damage: 50,
    speed: 2.2,
    conditions: [{ key: "exposed", seconds: 2 }],
    motion: { kind: "linear", rangeTiles: 12 },
    appearance: "umi-curse",
    rotationOffset: 45,
  },
  "umi-star-fast": {
    from: "RealmEye wiki, Kitsune Umi, Finale",
    damage: 30,
    speed: 2.3,
    conditions: [{ key: "exposed", seconds: 3 }],
    motion: { kind: "linear", rangeTiles: 24, spinDegreesPerSecond: -60 },
    appearance: "umi-star",
  },
  "umi-star-middle": {
    from: "RealmEye wiki, Kitsune Umi, Finale",
    damage: 30,
    speed: 2,
    conditions: [{ key: "exposed", seconds: 3 }],
    motion: { kind: "linear", rangeTiles: 24, spinDegreesPerSecond: -60 },
    appearance: "umi-star",
  },
  "umi-star-slow": {
    from: "RealmEye wiki, Kitsune Umi, Finale",
    damage: 30,
    speed: 1.7,
    conditions: [{ key: "exposed", seconds: 3 }],
    motion: { kind: "linear", rangeTiles: 24.1, spinDegreesPerSecond: -60 },
    appearance: "umi-star",
  },
  "umi-star-spiral": {
    from: "RealmEye wiki, Kitsune Umi, Remembrance",
    damage: 40,
    speed: 2.7,
    conditions: [{ key: "exposed", seconds: 4 }],
    motion: { kind: "linear", rangeTiles: 12, spinDegreesPerSecond: -60 },
    appearance: "umi-star",
  },
  "umi-wave": {
    from: "RealmEye wiki, Kitsune Umi, Remembrance",
    damage: 60,
    speed: 1.2,
    conditions: [{ key: "cursed", seconds: 2.4 }],
    motion: { kind: "linear", rangeTiles: 10 },
    appearance: "umi-cage-small",
    rotationOffset: 45,
  },
  "umi-wave-short-wait": {
    from: "RealmEye wiki, Kitsune Umi, Remembrance",
    damage: 60,
    speed: 0,
    conditions: [{ key: "cursed", seconds: 2.4 }],
    motion: { kind: "accelerating", rangeTiles: 10, delaySeconds: 1.25, accelerationTilesPerSecondSquared: 100, finalSpeedTilesPerSecond: 1.2 },
    appearance: "umi-cage-small",
    rotationOffset: 45,
  },
  "umi-wave-long-wait": {
    from: "RealmEye wiki, Kitsune Umi, Remembrance",
    damage: 60,
    speed: 0,
    conditions: [{ key: "cursed", seconds: 2.4 }],
    motion: { kind: "accelerating", rangeTiles: 10, delaySeconds: 2.5, accelerationTilesPerSecondSquared: 100, finalSpeedTilesPerSecond: 1.2 },
    appearance: "umi-cage-small",
    rotationOffset: 45,
  },
  "umi-scythe": {
    from: "RealmEye wiki, Kitsune Umi, Remembrance",
    damage: 80,
    speed: 3,
    conditions: [],
    motion: { kind: "accelerating", rangeTiles: 3.6, delaySeconds: 0, accelerationTilesPerSecondSquared: 1, finalSpeedTilesPerSecond: 0.05 },
    appearance: "umi-scythe",
    rotationOffset: 45,
  },
  "umi-spirit-13": {
    from: "RealmEye wiki, Kitsune Umi, Remembrance",
    damage: 60,
    speed: 1,
    conditions: [],
    motion: { kind: "linear", rangeTiles: 13 },
    appearance: "umi-rain-small",
    rotationOffset: -90,
  },
  "umi-spirit-12": {
    from: "RealmEye wiki, Kitsune Umi, Remembrance",
    damage: 60,
    speed: 1,
    conditions: [],
    motion: { kind: "linear", rangeTiles: 12 },
    appearance: "umi-rain",
    rotationOffset: -90,
  },
  "umi-spirit-11": {
    from: "RealmEye wiki, Kitsune Umi, Remembrance",
    damage: 60,
    speed: 1,
    conditions: [],
    motion: { kind: "linear", rangeTiles: 11 },
    appearance: "umi-rain",
    rotationOffset: -90,
  },
} as const;

/** 8 px per tile divided by the fan game's image scale. */
const PIXELS_PER_TILE: Record<string, number> = {
  "umi-mine": 8 / 0.7,
  "umi-curse": 8 / 0.7,
  "umi-rain-small": 8 / 0.7,
  "umi-cage-small": 8 / 0.8,
  "umi-star": 8 / 0.9,
};

test.each(Object.entries(SHEET))("%s matches its source", (id, row) => {
  const projectile = AUTHORED_PROJECTILES[id]!;
  expect(projectile.type).toBe("bullet");
  if (projectile.type !== "bullet") return;
  expect(projectile.source.startsWith(row.from)).toBe(true);
  expect(projectile.damageHp).toBe(row.damage);
  expect(projectile.speedTilesPerSecond).toBe(row.speed);
  expect(projectile.armorPiercing).toBe(true);
  expect(projectile.conditions).toEqual(row.conditions);
  expect(projectile.hitPolicy).toBe("once-per-shard");
  expect(projectile.expiration).toBe("lifetime-only");
  if ("staged" in row) {
    expect(projectile.motion).toEqual({
      kind: "staged",
      firstStageSeconds: row.staged,
      nextProjectileId: row.next,
    });
  } else {
    expect(projectile.motion).toEqual(row.motion);
  }
  const spec = projectileOf(encounterConfigOf("kitsune-umi"), id);
  expect(spec.appearance?.id).toBe(row.appearance);
  expect(spec.appearance?.pixelsPerTile).toBeCloseTo(PIXELS_PER_TILE[row.appearance] ?? 8, 12);
  expect(spec.appearance?.rotationOffsetDegrees).toBe(
    "rotationOffset" in row ? row.rotationOffset : undefined,
  );
  // A scaled copy names the appearance it copies, whose art is the wiki's.
  const { source } = AUTHORED_APPEARANCES.appearances[row.appearance]!;
  const copied = /^(umi-[a-z]+) at the Umi Simulator's image scale/.exec(source)?.[1];
  expect(copied === undefined ? source : AUTHORED_APPEARANCES.appearances[copied]!.source).toContain("realmeye.com/wiki/kitsune-umi");
});

// The wiki gives 4 tiles/s, a 45 degree turn and these damages and ranges; a range is the straight line from start to end.
test.each([
  ["umi-cage-9", 9, 70, 12.6, -1],
  ["umi-cage-10", 10, 100, 14.1, 1],
  ["umi-cage-11", 11, 100, 15.7, -1],
] as const)("%s runs a quarter circle of its radius in the wiki's lifetime", (id, radius, damage, wikiRange, direction) => {
  const projectile = AUTHORED_PROJECTILES[id]!;
  if (projectile.type !== "bullet" || projectile.motion.kind !== "turning") throw new Error("a cage shot must turn");
  expect(projectile.source.startsWith("RealmEye wiki, Kitsune Umi, Rage")).toBe(true);
  expect(projectile.damageHp).toBe(damage);
  expect(projectile.conditions).toEqual([]);
  expect(projectile.motion.rangeTiles).toBeCloseTo((radius * Math.PI) / 2, 9);
  expect(Math.abs(projectile.motion.rangeTiles / projectile.speedTilesPerSecond - wikiRange / 4)).toBeLessThan(0.02);
  expect(projectile.motion.turnRateDegreesPerSecond * (projectile.motion.rangeTiles / projectile.speedTilesPerSecond)).toBeCloseTo(90 * direction, 6);
  expect(Math.abs(radius * Math.SQRT2 - wikiRange)).toBeLessThan(0.2);
});

test.each([["umi-flame-12", 12], ["umi-flame-10", 10]] as const)("%s circles at its radius, 24 deg/s clockwise, for 3 s", (id, radius) => {
  const projectile = AUTHORED_PROJECTILES[id]!;
  if (projectile.type !== "bullet" || projectile.motion.kind !== "turning") throw new Error("a flame must turn");
  expect(projectile.damageHp).toBe(100);
  expect(projectile.motion.turnRateDegreesPerSecond).toBe(24);
  expect(projectile.speedTilesPerSecond).toBeCloseTo((radius * 24 * Math.PI) / 180, 12);
  expect(projectile.motion.rangeTiles).toBeCloseTo(projectile.speedTilesPerSecond * 3, 12);
});

test("only the harmless marker flame stays upright whatever its heading", () => {
  for (const id of ["umi-marker", "umi-mine", "umi-foxfire", "umi-cage", "umi-fourway", "umi-curse"])
    expect(AUTHORED_APPEARANCES.appearances[id]!.rotatesWithHeading).toBe(id === "umi-marker" ? false : undefined);
});

test("the lanes that close a safe place in Procession and Finale are labelled as ours", () => {
  const ours = [umiController.phases[0]!, umiController.phases[3]!].map((phase) =>
    phase.attacks.filter((attack) => attack.tuningSource !== "fan-game-extracted").map((attack) => [attack.id, attack.tuningSource]),
  );
  expect(ours).toEqual([
    [["wall-b-edge", "trainer-authored"]],
    [["fence-south-corners", "trainer-authored"], ["fence-north-corners", "trainer-authored"]],
  ]);
});

test("the three cage rings past the sources' four are labelled as ours", () => {
  const cage = umiController.phases[2]!.attacks.filter((attack) => attack.id.startsWith("cage-"));
  expect(cage.map((attack) => [attack.pattern.emitterRadiusTiles, attack.tuningSource])).toEqual([
    [9, "fan-game-extracted"],
    [10, "fan-game-extracted"],
    [11, "fan-game-extracted"],
    [12.5, "fan-game-extracted"],
    [13.5, "trainer-authored"],
    [14.5, "trainer-authored"],
    [15.5, "trainer-authored"],
  ]);
});

test("staged projectiles must point at an existing non-staged bullet", () => {
  const clone = (): { projectiles: Record<string, Record<string, unknown>> } =>
    JSON.parse(JSON.stringify(projectilesData));
  const appearanceIds = new Set(Object.keys(AUTHORED_APPEARANCES.appearances));
  const stepSeconds = 1 / 60;
  const missing = clone();
  missing.projectiles["umi-marker-6"]!.motion = {
    kind: "staged",
    firstStageSeconds: 2,
    nextProjectileId: "nope",
  };
  expect(() => validateProjectiles(missing, stepSeconds, appearanceIds)).toThrow(/nextProjectileId/);

  const bomb = clone();
  const bombEntry = bomb.projectiles["umi-mine"]!;
  delete bombEntry.speedTilesPerSecond;
  delete bombEntry.motion;
  bombEntry.type = "bomb";
  bombEntry.rangeTiles = 1;
  bombEntry.travelSeconds = 1;
  bombEntry.detonationRadiusTiles = 1;
  expect(() => validateProjectiles(bomb, stepSeconds, appearanceIds)).toThrow(/nextProjectileId/);

  const chain = clone();
  chain.projectiles["umi-mine"]!.motion = {
    kind: "staged",
    firstStageSeconds: 1,
    nextProjectileId: "umi-marker-8",
  };
  expect(() => validateProjectiles(chain, stepSeconds, appearanceIds)).toThrow(/nextProjectileId/);
});

test("the Umi projectile sheet keeps the Rage encounter's cost and timing data only in data", () => {
  const config = configOf("kitsune-umi");
  expect(config.projectiles["umi-marker-6"]).toBeDefined();
  expect(config.primaryArchetypeId).toBe("umi-controller");
});
