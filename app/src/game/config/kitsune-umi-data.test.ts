import { expect, test } from "vitest";
import { AUTHORED_APPEARANCES, AUTHORED_PROJECTILES, validateProjectiles } from "./data";
import { encounterConfigOf, projectileOf } from "./encounter";
import projectilesData from "../data/projectiles.json";
import umiController from "../data/enemies/umi-controller.json";
import { encounterConfigOf as configOf } from "./encounter/authored";

// Umi Simulator Rage mode, decoded from game.unx (8 px per tile, 60 steps per second).
const SHEET = {
  "umi-foxfire-opening": {
    damage: 60,
    speed: 0.45,
    conditions: [{ key: "exposed", seconds: 3 }],
    motion: { kind: "step", rangeTiles: 21.6, stepAfterSeconds: 0.5, speedAfterTilesPerSecond: 2.25 },
    appearance: "umi-foxfire",
    rotationOffset: 45,
  },
  "umi-foxfire": {
    damage: 60,
    speed: 0.6,
    conditions: [{ key: "exposed", seconds: 3 }],
    motion: { kind: "step", rangeTiles: 28.8, stepAfterSeconds: 0.5, speedAfterTilesPerSecond: 3 },
    appearance: "umi-foxfire",
    rotationOffset: 45,
  },
  "umi-cage-9-5": {
    damage: 100,
    speed: 4.974188368183839,
    conditions: [],
    motion: { kind: "turning", rangeTiles: 14.922565104551516, turnRateDegreesPerSecond: 30 },
    appearance: "umi-cage",
    rotationOffset: 45,
  },
  "umi-cage-10-5": {
    damage: 100,
    speed: 5.497787143782138,
    conditions: [],
    motion: { kind: "turning", rangeTiles: 16.493361431346415, turnRateDegreesPerSecond: -30 },
    appearance: "umi-cage",
    rotationOffset: 45,
  },
  "umi-cage-11-5": {
    damage: 100,
    speed: 6.021385919380436,
    conditions: [],
    motion: { kind: "turning", rangeTiles: 18.06415775814131, turnRateDegreesPerSecond: 30 },
    appearance: "umi-cage",
    rotationOffset: 45,
  },
  "umi-cage-12-5": {
    damage: 100,
    speed: 6.544984694978735,
    conditions: [],
    motion: { kind: "turning", rangeTiles: 19.634954084936204, turnRateDegreesPerSecond: -30 },
    appearance: "umi-cage",
    rotationOffset: 45,
  },
  "umi-marker-6": { damage: 0, speed: 0, conditions: [], staged: 2, next: "umi-mine", appearance: "umi-marker" },
  "umi-marker-8": { damage: 0, speed: 1.125, conditions: [], staged: 2, next: "umi-mine", appearance: "umi-marker" },
  "umi-marker-12": { damage: 0, speed: 2.25, conditions: [], staged: 2, next: "umi-mine", appearance: "umi-marker" },
  "umi-marker-16": { damage: 0, speed: 3.375, conditions: [], staged: 2, next: "umi-mine", appearance: "umi-marker" },
  "umi-marker-32": { damage: 0, speed: 4.5, conditions: [], staged: 2, next: "umi-mine", appearance: "umi-marker" },
  "umi-marker-48": { damage: 0, speed: 5.625, conditions: [], staged: 2, next: "umi-mine", appearance: "umi-marker" },
  "umi-mine": {
    damage: 40,
    speed: 0.375,
    conditions: [{ key: "exposed", seconds: 3 }],
    motion: { kind: "linear", rangeTiles: 1.875, spinDegreesPerSecond: -60 },
    appearance: "umi-mine",
  },
  "umi-fourway": {
    damage: 60,
    speed: 0.75,
    conditions: [],
    motion: { kind: "step", rangeTiles: 36, stepAfterSeconds: 0.5, speedAfterTilesPerSecond: 3.75 },
    appearance: "umi-fourway",
    rotationOffset: 45,
  },
  "umi-curse": {
    damage: 50,
    speed: 0.75,
    conditions: [{ key: "cursed", seconds: 3 }],
    motion: { kind: "step", rangeTiles: 36, stepAfterSeconds: 0.5, speedAfterTilesPerSecond: 3.75 },
    appearance: "umi-curse",
    rotationOffset: 45,
  },
  "umi-foxfire-fast": {
    phase: "Procession",
    damage: 60,
    speed: 0.9,
    conditions: [{ key: "exposed", seconds: 3 }],
    motion: { kind: "step", rangeTiles: 43.2, stepAfterSeconds: 0.5, speedAfterTilesPerSecond: 4.5 },
    appearance: "umi-foxfire",
    rotationOffset: 45,
  },
  "umi-wall": {
    phase: "Procession",
    damage: 100,
    speed: 3.75,
    conditions: [],
    motion: { kind: "linear", rangeTiles: 22.5, spinDegreesPerSecond: -60 },
    appearance: "umi-wall",
    rotationOffset: 45,
  },
  "umi-rain-slow": {
    phase: "Procession",
    damage: 60,
    speed: 2.25,
    conditions: [{ key: "cursed", seconds: 3 }],
    motion: { kind: "linear", rangeTiles: 22 },
    appearance: "umi-rain",
    rotationOffset: -90,
  },
  "umi-rain-fast": {
    phase: "Procession",
    damage: 60,
    speed: 3.75,
    conditions: [{ key: "cursed", seconds: 3 }],
    motion: { kind: "linear", rangeTiles: 22 },
    appearance: "umi-rain-small",
    rotationOffset: -90,
  },
  "umi-spiral": {
    phase: "Finale",
    damage: 60,
    speed: 2.25,
    conditions: [],
    motion: { kind: "linear", rangeTiles: 9 },
    appearance: "umi-cage-small",
    rotationOffset: 45,
  },
  "umi-fence": {
    phase: "Finale",
    damage: 60,
    speed: 3.75,
    conditions: [],
    motion: { kind: "linear", rangeTiles: 15 },
    appearance: "umi-cage-small",
    rotationOffset: 45,
  },
  "umi-explosion-slow": {
    phase: "Finale",
    damage: 60,
    speed: 1.5,
    conditions: [{ key: "exposed", seconds: 3 }],
    motion: { kind: "linear", rangeTiles: 3.75 },
    appearance: "umi-foxfire",
    rotationOffset: 45,
  },
  "umi-explosion-fast": {
    phase: "Finale",
    damage: 60,
    speed: 3,
    conditions: [{ key: "exposed", seconds: 3 }],
    motion: { kind: "linear", rangeTiles: 7.5 },
    appearance: "umi-foxfire",
    rotationOffset: 45,
  },
  "umi-curse-steady": {
    phase: "Finale",
    damage: 50,
    speed: 3.75,
    conditions: [{ key: "cursed", seconds: 3 }],
    motion: { kind: "linear", rangeTiles: 37.5 },
    appearance: "umi-curse",
    rotationOffset: 45,
  },
  "umi-flame-mine": {
    phase: "Finale",
    damage: 40,
    speed: 3.75,
    conditions: [{ key: "exposed", seconds: 3 }],
    motion: { kind: "linear", rangeTiles: 18.75, spinDegreesPerSecond: -60 },
    appearance: "umi-flame-mine",
  },
} as const;

/** 8 px per tile divided by the fan game's image scale. */
const PIXELS_PER_TILE: Record<string, number> = {
  "umi-mine": 8 / 0.7,
  "umi-curse": 8 / 0.7,
  "umi-rain-small": 8 / 0.7,
  "umi-cage-small": 8 / 0.8,
  "umi-flame-mine": 8 / 0.9,
};

test.each(Object.entries(SHEET))("%s matches the decoded projectile", (id, row) => {
  const projectile = AUTHORED_PROJECTILES[id]!;
  expect(projectile.type).toBe("bullet");
  if (projectile.type !== "bullet") return;
  expect(projectile.source).toContain(`Umi Simulator ${"phase" in row ? row.phase : "Rage"}`);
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
  const ours = [umiController.phases[0]!, umiController.phases[2]!].map((phase) =>
    phase.attacks.filter((attack) => attack.tuningSource !== "fan-game-extracted").map((attack) => [attack.id, attack.tuningSource]),
  );
  expect(ours).toEqual([
    [["wall-b-edge", "trainer-authored"]],
    [["fence-south-corners", "trainer-authored"], ["fence-north-corners", "trainer-authored"]],
  ]);
});

test("the three cage rings past the fan game's four are labelled as ours", () => {
  const cage = umiController.phases[1]!.attacks.filter((attack) => attack.id.startsWith("cage-"));
  expect(cage.map((attack) => [attack.pattern.emitterRadiusTiles, attack.tuningSource])).toEqual([
    [9.5, "fan-game-extracted"],
    [10.5, "fan-game-extracted"],
    [11.5, "fan-game-extracted"],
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
