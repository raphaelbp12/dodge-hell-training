import { expect, test } from "vitest";
import { AUTHORED_APPEARANCES, AUTHORED_PROJECTILES, validateProjectiles } from "./data";
import { encounterConfigOf, projectileOf } from "./encounter";
import projectilesData from "../data/projectiles.json";
import umiBoss from "../data/enemies/umi-boss.json";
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
    appearance: "umi-foxfire-90",
    rotationOffset: 45,
  },
  "umi-cage-9": { from: "RealmEye wiki, Kitsune Umi, Rage", damage: 70, speed: 4, conditions: [], appearance: "umi-cage", rotationOffset: 45 },
  "umi-cage-10": { from: "RealmEye wiki, Kitsune Umi, Rage", damage: 100, speed: 4, conditions: [], appearance: "umi-cage", rotationOffset: 45 },
  "umi-cage-11": { from: "RealmEye wiki, Kitsune Umi, Rage", damage: 100, speed: 4, conditions: [], appearance: "umi-cage", rotationOffset: 45 },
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
    motion: { kind: "linear", rangeTiles: 2.5, spinDegreesPerSecond: 159 },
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
  "umi-row": {
    from: "Exalted Sanctum snapshot 2026-12-18, MV Pattern Helper 3 projectile 27",
    damage: 80,
    speed: 3.5,
    conditions: [],
    motion: { kind: "linear", rangeTiles: 21, spinDegreesPerSecond: 239 },
    appearance: "umi-wall-110",
    rotationOffset: 45,
  },
  "umi-wall": {
    from: "Exalted Sanctum snapshot 2026-12-18, MV Pattern Helper 3 projectile 28",
    damage: 80,
    speed: 4,
    conditions: [],
    motion: { kind: "linear", rangeTiles: 20, spinDegreesPerSecond: 239 },
    appearance: "umi-wall",
    rotationOffset: 45,
  },
  "umi-rain-slow": {
    from: "RealmEye wiki, Kitsune Umi, Procession",
    damage: 60,
    speed: 2,
    conditions: [{ key: "cursed", seconds: 2.4 }],
    motion: { kind: "linear", rangeTiles: 20 },
    appearance: "umi-rain",
    rotationOffset: -90,
  },
  "umi-rain-fast": {
    from: "RealmEye wiki, Kitsune Umi, Procession",
    damage: 60,
    speed: 3.5,
    conditions: [{ key: "cursed", seconds: 2.4 }],
    motion: { kind: "linear", rangeTiles: 20 },
    appearance: "umi-rain-small",
    rotationOffset: -90,
  },
  "umi-spiral-five": {
    from: "RealmEye wiki, Kitsune Umi, Finale",
    damage: 50,
    speed: 1.3,
    conditions: [{ key: "cursed", seconds: 2.4 }],
    appearance: "umi-cage-small",
    rotationOffset: 45,
  },
  "umi-spiral-six": {
    from: "RealmEye wiki, Kitsune Umi, Finale",
    damage: 50,
    speed: 1.5,
    conditions: [{ key: "cursed", seconds: 2.4 }],
    appearance: "umi-cage-small",
    rotationOffset: 45,
  },
  "umi-fence": {
    from: "RealmEye wiki, Kitsune Umi, Finale",
    damage: 60,
    speed: 4,
    conditions: [{ key: "cursed", seconds: 1 }],
    motion: { kind: "linear", rangeTiles: 12 },
    appearance: "umi-cage-90",
    rotationOffset: 45,
  },
  "umi-explosion-slow": {
    from: "RealmEye wiki, Kitsune Umi, Finale",
    damage: 50,
    speed: 2.5,
    conditions: [],
    motion: { kind: "accelerating", rangeTiles: 3.39625, delaySeconds: 0.1, accelerationTilesPerSecondSquared: 1, finalSpeedTilesPerSecond: 0.05 },
    appearance: "umi-foxfire-80",
    rotationOffset: 45,
  },
  "umi-explosion-fast": {
    from: "RealmEye wiki, Kitsune Umi, Finale",
    damage: 50,
    speed: 3,
    conditions: [],
    motion: { kind: "accelerating", rangeTiles: 6.256, delaySeconds: 0.2, accelerationTilesPerSecondSquared: 0.7, finalSpeedTilesPerSecond: 0.05 },
    appearance: "umi-foxfire-90",
    rotationOffset: 45,
  },
  "umi-explosion-rainbow": {
    from: "RealmEye wiki, Kitsune Umi, Finale",
    damage: 50,
    speed: 2.2,
    conditions: [{ key: "exposed", seconds: 2 }],
    motion: { kind: "linear", rangeTiles: 12 },
    appearance: "umi-curse-180",
    rotationOffset: 45,
  },
  "umi-star-fast": {
    from: "RealmEye wiki, Kitsune Umi, Finale",
    damage: 30,
    speed: 2.3,
    conditions: [{ key: "exposed", seconds: 3 }],
    motion: { kind: "linear", rangeTiles: 24, spinDegreesPerSecond: 159 },
    appearance: "umi-star",
  },
  "umi-star-middle": {
    from: "RealmEye wiki, Kitsune Umi, Finale",
    damage: 30,
    speed: 2,
    conditions: [{ key: "exposed", seconds: 3 }],
    motion: { kind: "linear", rangeTiles: 24, spinDegreesPerSecond: 159 },
    appearance: "umi-star",
  },
  "umi-star-slow": {
    from: "RealmEye wiki, Kitsune Umi, Finale",
    damage: 30,
    speed: 1.7,
    conditions: [{ key: "exposed", seconds: 3 }],
    motion: { kind: "linear", rangeTiles: 24.1, spinDegreesPerSecond: 159 },
    appearance: "umi-star",
  },
  "umi-star-spiral": {
    from: "RealmEye wiki, Kitsune Umi, Remembrance",
    damage: 40,
    speed: 2.7,
    conditions: [{ key: "exposed", seconds: 4 }],
    motion: { kind: "linear", rangeTiles: 12, spinDegreesPerSecond: 159 },
    appearance: "umi-star-125",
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
    // MV Flame Scythe: <Rotation>240</Rotation>, in milliseconds a radian: 239 degrees a second clockwise.
    motion: { kind: "accelerating", rangeTiles: 3.6, delaySeconds: 0, accelerationTilesPerSecondSquared: 1, finalSpeedTilesPerSecond: 0.05, spinDegreesPerSecond: 239 },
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

/** The drawing rule of docs/exalted-sanctum ("Sprite Sizes"): a constant per sheet divided by the extract's Size. */
const PIXELS_PER_TILE: Record<string, number> = {
  "umi-foxfire": 1000 / 100,
  "umi-foxfire-90": 1000 / 90,
  "umi-foxfire-80": 1000 / 80,
  "umi-cage": 1000 / 120,
  "umi-cage-90": 1000 / 90,
  "umi-cage-small": 1000 / 80,
  "umi-mine": 1000 / 85,
  "umi-fourway": 1000 / 110,
  "umi-curse": 2000 / 170,
  "umi-curse-180": 2000 / 180,
  "umi-wall": 1000 / 100,
  "umi-wall-110": 1000 / 110,
  "umi-rain": 1000 / 110,
  "umi-rain-small": 1000 / 95,
  "umi-star": 1000 / 110,
  "umi-star-125": 1000 / 125,
  "umi-scythe": 1000 / 110,
  // Measured in the recordings: the marker is not in the extract.
  "umi-marker": 10,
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
  } else if ("motion" in row) {
    expect(projectile.motion).toEqual(row.motion);
  } else {
    // A shot on a path of the extract: kitsune-umi-encounter.test.ts checks where it ends.
    expect(projectile.motion.kind).toBe("path");
  }
  expect(projectile.hitSquareHalfTiles).toBe(id.startsWith("umi-marker") ? undefined : 0.5);
  const spec = projectileOf(encounterConfigOf("kitsune-umi"), id);
  expect(spec.appearance?.id).toBe(row.appearance);
  expect(spec.appearance?.pixelsPerTile).toBeCloseTo(PIXELS_PER_TILE[row.appearance]!, 3);
  expect(spec.appearance?.rotationOffsetDegrees).toBe(
    "rotationOffset" in row ? row.rotationOffset : undefined,
  );
  // A scaled copy names the appearance it copies, whose art is the wiki's.
  const { source } = AUTHORED_APPEARANCES.appearances[row.appearance]!;
  const copied = /^(umi-[a-z]+) at Size \d+$/.exec(source)?.[1];
  expect(copied === undefined ? source : AUTHORED_APPEARANCES.appearances[copied]!.source).toContain("realmeye.com/wiki/kitsune-umi");
});

test("only the harmless marker flame stays upright whatever its heading", () => {
  for (const id of ["umi-marker", "umi-mine", "umi-foxfire", "umi-cage", "umi-fourway", "umi-curse"])
    expect(AUTHORED_APPEARANCES.appearances[id]!.rotatesWithHeading).toBe(id === "umi-marker" ? false : undefined);
});

test("no attack of the fight is our own invention", () => {
  for (const archetype of [umiController, umiBoss])
    for (const attack of archetype.phases.flatMap((phase) => phase.attacks as { id: string; tuningSource: string }[]))
      expect(["footage-measured", "fan-game-extracted"], attack.id).toContain(attack.tuningSource);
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
  delete bombEntry.hitSquareHalfTiles;
  bombEntry.type = "bomb";
  bombEntry.rangeTiles = 1;
  bombEntry.travelSeconds = 1;
  bombEntry.detonationRadiusTiles = 1;
  expect(() => validateProjectiles(bomb, stepSeconds, appearanceIds)).toThrow(/nextProjectileId/);

  const chain = clone();
  delete chain.projectiles["umi-mine"]!.hitSquareHalfTiles;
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

// MV-14: the extract's sheets. Each shade of a picture is the grey of the template times the tint, so a tint is the
// picture's middle shade divided by the grey's 214/255, per channel and at most 255.
test("the stars keep one of the four colours of MV Firework Vortex (cells 270 to 273 of the 8x8 sheet)", () => {
  for (const id of ["umi-star", "umi-star-125"])
    expect(AUTHORED_APPEARANCES.appearances[id]!.tintChoices, id).toEqual(["#5EC3FF", "#FFFF87", "#66FF69", "#FF7513"]);
  for (const id of ["umi-star", "umi-star-125"]) expect(AUTHORED_APPEARANCES.appearances[id]!.tintCycle, id).toBeUndefined();
});

test("the Firework Trail shots run through its ten pictures (cells 330 to 339 of the 16x16 sheet), 0.2 s each", () => {
  const colors = ["#FF7837", "#FFB923", "#FFE018", "#B5E446", "#6EE663", "#63CFDC", "#5EC3FF", "#B6BFE8", "#ECBDC5", "#FF916B"];
  for (const id of ["umi-curse", "umi-curse-180"])
    expect(AUTHORED_APPEARANCES.appearances[id]!.tintCycle, id).toEqual({ secondsPerColor: 0.2, colors });
});

// MV Spirit Projectile (cells 366 to 375 of the 8x8 sheet, 0.2 s each): the middle shade of each cell times 255/214.
test("the rain shots run through the ten pictures of MV Spirit Projectile, 0.2 s each", () => {
  const colors = ["#FF7837", "#FFB923", "#FFE018", "#B5E446", "#6EE663", "#63CFDC", "#5EC3FF", "#B6BFE8", "#ECBDC5", "#FF916B"];
  for (const id of ["umi-rain", "umi-rain-small"])
    expect(AUTHORED_APPEARANCES.appearances[id]!.tintCycle, id).toEqual({ secondsPerColor: 0.2, colors });
});
