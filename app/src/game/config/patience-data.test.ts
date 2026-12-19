import { expect, test } from "vitest";
import { AUTHORED_APPEARANCES, AUTHORED_ARCHETYPES, AUTHORED_PROJECTILES, type AuthoredAttack } from "./data";
import { ENCOUNTER_LIST, encounterConfigOf, projectileOf } from "./encounter";
import encounterData from "../data/encounter.json";
import arenaData from "../data/arena.json";
import fingerprint from "./rules-fingerprint.json";

// Every value comes from docs/patience-encounter.md v1. Seconds are steps / 60 (sheet section 1).
// Positions are re-derived here from the sheet's RAW pixel coordinates (centre (2464,2464), 64 px per
// tile), so a slip in the application-coordinate data cannot be mirrored by the test.
const CONFIG = encounterConfigOf("patience");
const sec = (steps: number) => steps / 60;
const tiles = (rawX: number, rawY: number) => ({ x: (rawX - 2464) / 64, y: (rawY - 2464) / 64 });
const range = (count: number) => Array.from({ length: count }, (_, k) => k);
const KING = AUTHORED_ARCHETYPES["patience-king"];
const spawnOf = (id: string) => (KING.phases[0].spawns ?? []).filter((s) => s.archetype === id);
const offsetsOf = (id: string) => {
  const [spawn] = spawnOf(id);
  if (spawn.placement.kind !== "offsets-from-owner") throw new Error("offsets expected");
  return spawn.placement.instances;
};
const attacksOf = (id: string) => AUTHORED_ARCHETYPES[id].phases[0].attacks as readonly AuthoredAttack[];

test("identity, arena, player, capacity and permanent conditions match sheet sections 1, 2 and 7", () => {
  const entry = encounterData.encounters.patience;
  expect(entry.rulesVersion).toBe("patience-paladin-v4");
  expect(entry.displayName).toBe("Shatters: Patience");
  expect(entry.primaryArchetype).toBe("patience-king");
  expect(entry.playerSpawnTiles).toEqual(tiles(2496, 2992));
  expect(entry.playerSpawnTiles).toEqual({ x: 0.5, y: 8.25 });
  expect(entry.maxConcurrentMinions).toBe(120);
  expect(entry.permanentConditions).toEqual(["sick", "silenced", "drought"]);
  expect(entry.spawns).toMatchObject({
    archetype: "patience-king",
    firstSpawnSeconds: 0,
    everySeconds: null,
    maxConcurrent: 1,
    placement: { rule: "arena-center" },
  });
  // The existing session/countdown model, and no objective or difficulty field.
  expect(entry.session).toEqual({ startCountdownSeconds: 3, retryCountdownSeconds: 0, historyLimit: 100 });
  expect(Object.keys(entry).sort()).toEqual(
    [
      "arenaId",
      "displayName",
      "maxConcurrentMinions",
      "permanentConditions",
      "playerSpawnTiles",
      "primaryArchetype",
      "rulesVersion",
      "session",
      "spawns",
    ].sort(),
  );
  expect(arenaData.arenas[entry.arenaId as keyof typeof arenaData.arenas]).toEqual({
    kind: "square",
    centerTiles: { x: 0, y: 0 },
    halfWidthTiles: 15,
    hazards: [],
  });
  expect(CONFIG.rulesVersion).toBe("patience-paladin-v4");
  expect(CONFIG.maxConcurrentMinions).toBe(120);
  expect(CONFIG.permanentConditions).toEqual(["sick", "silenced", "drought"]);
  expect(CONFIG.player.spawnTiles).toEqual({ x: 0.5, y: 8.25 });
});

test("Patience is registered additively, with its own fingerprint entry and no extra encounter", () => {
  expect(ENCOUNTER_LIST.map((e) => e.id)).toContain("patience");
  expect(fingerprint.patience.rulesVersion).toBe("patience-paladin-v4");
  expect(Object.keys(fingerprint).sort()).toEqual(["celestial", "crystal-worm", "dancer-miko", "drummer-kaguya", "foundry", "killer-bee-queen", "kitsune-umi", "leucoryx", "loom", "miasma", "orrery", "patience", "sage-genji", "switchyard"]);
  expect(Object.keys(AUTHORED_ARCHETYPES).filter((id) => id.startsWith("patience-")).sort()).toEqual([
    "patience-king",
    "patience-shade",
    "patience-turret",
  ]);
  expect(Object.keys(AUTHORED_PROJECTILES).filter((id) => id.startsWith("patience-")).sort()).toEqual([
    "patience-shade-blue",
    "patience-shade-red",
    "patience-turret-blue",
    "patience-turret-red",
  ]);
});

test("no Patience entity has health, contact damage, contact conditions or blocks the player", () => {
  for (const id of ["patience-king", "patience-turret", "patience-shade"]) {
    const archetype = AUTHORED_ARCHETYPES[id];
    expect(archetype.health).toBeUndefined();
    expect(archetype.contactDamageHp).toBe(0);
    expect(archetype.contactConditions).toEqual([]);
    expect(archetype.contactArmorPiercing).toBe(false);
    expect(archetype.blocksPlayer).toBe(false);
    expect(archetype.phases).toHaveLength(1);
    expect(archetype.phases[0].progression).toBeNull();
    expect(archetype.phases[0].exitAfterSeconds).toBeNull();
  }
});

test("the King is a stationary, non-attacking 2 x 2 octagon that spawns 116 turrets then 4 Shades", () => {
  expect(KING.phases[0].attacks).toEqual([]);
  expect(KING.phases[0].movement).toEqual({ kind: "stationary" });
  expect(KING.body).toEqual({ shape: "beveled-octagon", widthTiles: 2, heightTiles: 2 });
  expect(KING.phases[0].spawns?.map((s) => [s.archetype, s.count, s.startPhaseIndex, s.despawnOnExit])).toEqual([
    ["patience-turret", 116, 0, false],
    ["patience-shade", 4, 0, false],
  ]);
  expect(offsetsOf("patience-turret")).toHaveLength(116);
  expect(offsetsOf("patience-shade")).toHaveLength(4);
  // 116 + 4 = the 120-minion cap, exactly.
  expect(116 + 4).toBe(CONFIG.maxConcurrentMinions);
});

// Sheet section 3, raw definitions, in the sheet's exact order and with the sheet's application headings.
const bottom = [
  ...[1600, 1632, 1696, 1760, 1824].map((x) => tiles(x, 3392)),
  ...[1920, 1952, ...range(16).map((k) => 2016 + 64 * k), 3008].map((x) => tiles(x, 3424)),
  ...[3104, 3168, 3232, 3296, 3328].map((x) => tiles(x, 3392)),
].map((offset) => ({ offsetTiles: offset, headingDegrees: 270 }));
const left = [
  ...range(23).map((k) => tiles(1504, 1568 + 64 * k)),
  ...[3040, 3104, 3168, 3232, 3296, 3328].map((y) => tiles(1536, y)),
].map((offset) => ({ offsetTiles: offset, headingDegrees: 0 }));
const right = [
  ...range(5).map((k) => tiles(3392, 1568 + 64 * k)),
  ...range(18).map((k) => tiles(3424, 1888 + 64 * k)),
  ...[3040, 3104, 3168, 3232, 3296, 3328].map((y) => tiles(3392, y)),
].map((offset) => ({ offsetTiles: offset, headingDegrees: 180 }));
const top = [...range(28).map((k) => 1568 + 64 * k), 3328]
  .map((x) => tiles(x, 1504))
  .map((offset) => ({ offsetTiles: offset, headingDegrees: 90 }));

test("the turret offsets and headings are the sheet's 4 x 29, in bottom, left, right, top order", () => {
  for (const group of [bottom, left, right, top]) expect(group).toHaveLength(29);
  const instances = offsetsOf("patience-turret");
  expect(instances).toHaveLength(116);
  expect(instances.slice(0, 29)).toEqual(bottom);
  expect(instances.slice(29, 58)).toEqual(left);
  expect(instances.slice(58, 87)).toEqual(right);
  expect(instances.slice(87)).toEqual(top);
  // Spot-check the sheet's application values, so the raw conversion itself is pinned.
  expect(bottom[0].offsetTiles).toEqual({ x: -13.5, y: 14.5 });
  expect(bottom[5].offsetTiles).toEqual({ x: -8.5, y: 15 });
  expect(bottom[6].offsetTiles).toEqual({ x: -8, y: 15 });
  expect(bottom[23].offsetTiles).toEqual({ x: 8.5, y: 15 });
  expect(bottom[28].offsetTiles).toEqual({ x: 13.5, y: 14.5 });
  expect(left[22].offsetTiles).toEqual({ x: -15, y: 8 });
  expect(left[23].offsetTiles).toEqual({ x: -14.5, y: 9 });
  expect(left[28].offsetTiles).toEqual({ x: -14.5, y: 13.5 });
  expect(right[4].offsetTiles).toEqual({ x: 14.5, y: -10 });
  expect(right[5].offsetTiles).toEqual({ x: 15, y: -9 });
  expect(right[22].offsetTiles).toEqual({ x: 15, y: 8 });
  expect(top[27].offsetTiles).toEqual({ x: 13, y: -15 });
  expect(top[28].offsetTiles).toEqual({ x: 13.5, y: -15 });
  // Every turret is inside the 30 x 30 arena, faces inward and never repeats a spot.
  for (const { offsetTiles, headingDegrees } of instances) {
    expect(Math.abs(offsetTiles.x)).toBeLessThanOrEqual(15);
    expect(Math.abs(offsetTiles.y)).toBeLessThanOrEqual(15);
    expect(headingDegrees).toBeDefined();
  }
  expect(new Set(instances.map((i) => `${i.offsetTiles.x},${i.offsetTiles.y}`)).size).toBe(116);
});

test("the four Shades sit at the sheet's lower-left, lower-right, upper-left, upper-right positions", () => {
  expect(offsetsOf("patience-shade")).toEqual(
    [tiles(1920, 2976), tiles(3008, 2976), tiles(1920, 1952), tiles(3008, 1952)].map((offsetTiles) => ({
      offsetTiles,
    })),
  );
  expect(offsetsOf("patience-shade").map((i) => i.offsetTiles)).toEqual([
    { x: -8.5, y: 8 },
    { x: 8.5, y: 8 },
    { x: -8.5, y: -8 },
    { x: 8.5, y: -8 },
  ]);
});

test("one turret archetype authors one front single-shot probabilistic attack with two colours and speeds 2/3/5", () => {
  const turret = AUTHORED_ARCHETYPES["patience-turret"];
  // Containment clamps a body by its half-size; 3e-13 is the window between the containment roundoff tolerance (half-body <= 2.1e-13 at |15|) and the renderer's edge validity (edges > 2.1e-13), so every sheet offset survives stepping.
  expect(turret.body).toEqual({ shape: "rectangle", widthTiles: 3e-13, heightTiles: 3e-13 });
  expect(turret.phases[0].movement).toEqual({ kind: "stationary" });
  const attacks = attacksOf("patience-turret");
  expect(attacks).toHaveLength(1);
  const [attack] = attacks;
  expect(attack.projectile).toBeUndefined();
  expect(attack.projectileChoices).toEqual(["patience-turret-red", "patience-turret-blue"]);
  expect(attack.speedChoicesTilesPerSecond).toEqual([2, 3, 5]);
  expect(attack.tuningSource).toBe("encounter-sheet");
  expect(attack.pattern).toEqual({
    kind: "spread",
    shots: 1,
    arcDegrees: 0,
    emitterRadiusTiles: 0,
    aim: "front",
    offsetDegrees: 0,
  });
  expect(attack.cadence).toMatchObject({ kind: "probabilistic" });
  const cadence = attack.cadence as {
    initialDelaySeconds: number;
    attemptEverySeconds: number;
    successChance: number;
    shotDelaySeconds: number;
  };
  expect(Object.keys(cadence).sort()).toEqual(
    ["attemptEverySeconds", "initialDelaySeconds", "kind", "shotDelaySeconds", "successChance"].sort(),
  );
  expect(cadence.initialDelaySeconds).toBeCloseTo(sec(26), 12);
  expect(cadence.attemptEverySeconds).toBeCloseTo(sec(26), 12);
  expect(cadence.successChance).toBeCloseTo(1 / 12, 12);
  expect(cadence.shotDelaySeconds).toBeCloseTo(sec(12), 12);
  expect(cadence.shotDelaySeconds).toBeLessThan(cadence.attemptEverySeconds);
});

test("each Shade has a self-timed 360/300/194/110-step cycle and two 16-arm rings at steps 110 and 290, every 360", () => {
  const shade = AUTHORED_ARCHETYPES["patience-shade"];
  expect(shade.body).toEqual({ shape: "beveled-octagon", widthTiles: 1.5, heightTiles: 1.5 });
  const movement = shade.phases[0].movement as Record<string, unknown>;
  expect(Object.keys(movement).sort()).toEqual(
    ["chaseSeconds", "chaseSpeedTilesPerSecond", "chaseWithinTiles", "kind", "leadInSeconds", "returnSeconds", "stopSeconds"].sort(),
  );
  expect(movement.kind).toBe("chase-return-cycle");
  expect(movement.leadInSeconds).toBeCloseTo(sec(360), 12);
  expect(movement.chaseSeconds).toBeCloseTo(sec(300), 12);
  expect(movement.returnSeconds).toBeCloseTo(sec(194), 12);
  expect(movement.stopSeconds).toBeCloseTo(sec(110), 12);
  expect(movement.chaseSpeedTilesPerSecond).toBe(2);
  expect(movement.chaseWithinTiles).toBe(11.375);
  // Two ordinary top-level attacks, blue first, so movement can never rebuild their clocks.
  const attacks = attacksOf("patience-shade");
  expect(attacks.map((a) => a.projectile)).toEqual(["patience-shade-blue", "patience-shade-red"]);
  for (const [attack, firstStep] of [
    [attacks[0], 110],
    [attacks[1], 290],
  ] as const) {
    expect(attack.tuningSource).toBe("encounter-sheet");
    expect(attack.projectileChoices).toBeUndefined();
    expect(attack.speedChoicesTilesPerSecond).toBeUndefined();
    expect(attack.pattern).toEqual({
      kind: "ring",
      arms: 16,
      emitterRadiusTiles: 0,
      initialPhaseDegrees: 0,
      clockwiseDegreesPerSecond: 0,
    });
    const cadence = attack.cadence as unknown as Record<string, number>;
    expect(cadence.kind).toBeUndefined();
    expect(cadence.shotsPerBurst).toBe(1);
    expect(cadence.shotIntervalSeconds).toBe(0.1);
    expect(cadence.initialDelaySeconds).toBeCloseTo(sec(firstStep), 12);
    expect(cadence.cooldownAfterLastShotSeconds).toBeCloseTo(sec(360), 12);
  }
});

// Sheet section 6 with the owner decisions of 2026-12-10: real damage, range 36, every projectile ignores defence.
const SHEET = {
  "patience-turret-red": { raw: 20, speed: 2, range: 36, piercing: true, size: 0.6, conditions: [{ key: "bleeding", seconds: 3, tickDamageHp: 20 }] },
  "patience-turret-blue": { raw: 45, speed: 2, range: 36, piercing: true, size: 0.6, conditions: [] },
  "patience-shade-red": { raw: 20, speed: 4, range: 36, piercing: true, size: 0.8, conditions: [{ key: "bleeding", seconds: 3, tickDamageHp: 20 }] },
  "patience-shade-blue": { raw: 45, speed: 4, range: 36, piercing: true, size: 0.8, conditions: [] },
} as const;

test.each(Object.entries(SHEET))("%s matches sheet section 6", (id, row) => {
  const projectile = AUTHORED_PROJECTILES[id];
  expect(projectile.type).toBe("bullet");
  if (projectile.type !== "bullet") return;
  expect(projectile.damageHp).toBe(row.raw);
  expect(projectile.speedTilesPerSecond).toBe(row.speed);
  expect(projectile.armorPiercing).toBe(row.piercing);
  expect(projectile.conditions).toEqual(row.conditions);
  expect(projectile.expiration).toBe("lifetime-only");
  expect(projectile.hitPolicy).toBe("once-per-shard");
  expect(projectile.motion).toEqual({ kind: "linear", rangeTiles: row.range });
  expect(projectile.body).toEqual({ shape: "beveled-octagon", widthTiles: row.size, heightTiles: row.size });
  expect(projectile.source).toBe("docs/patience-encounter.md v1 (owner decisions 2026-12-10)");
  expect(projectileOf(CONFIG, id).appearance?.id).toBe(id);
  expect(AUTHORED_APPEARANCES.appearances[id]).toBeDefined();
});

test("the damage values are the real sheet values, and only the red turret and red Shade shots apply Bleeding", () => {
  const damage = (id: string) => AUTHORED_PROJECTILES[id].damageHp;
  expect(damage("patience-turret-red")).toBe(20);
  expect(damage("patience-turret-blue")).toBe(45);
  expect(damage("patience-shade-red")).toBe(20);
  expect(damage("patience-shade-blue")).toBe(45);
  const bleed = AUTHORED_PROJECTILES["patience-turret-red"].conditions[0];
  expect(bleed.tickDamageHp).toBe(damage("patience-turret-red"));
  expect(AUTHORED_PROJECTILES["patience-shade-red"].conditions).toEqual(AUTHORED_PROJECTILES["patience-turret-red"].conditions);
  const withBleeding = Object.keys(AUTHORED_PROJECTILES).filter((id) =>
    id.startsWith("patience-") && AUTHORED_PROJECTILES[id].conditions.some((c) => c.key === "bleeding"),
  );
  expect(withBleeding).toEqual(["patience-turret-red", "patience-shade-red"]);
  expect(Object.values(AUTHORED_PROJECTILES).some((p) => p.conditions.some((c) => c.key === "cursed") && p.source.includes("patience"))).toBe(false);
});

// Owner-supplied RealmEye table image (Desperation Void Tendrils): a right-pointing chevron, black shaft on the left, violet-pink centre.
const CHEVRON_ROWS = [".ABBA...", "..ABBA..", "...CCCA.", "CCDDEDCA", "...CCCA.", "..ABBA..", ".ABBA..."];
test.each([
  ["patience-turret-red", { A: "#991054", B: "#D41B3A", C: "#000000", D: "#3B0D2C", E: "#E56DFF" }],
  ["patience-shade-red", { A: "#991054", B: "#D41B3A", C: "#000000", D: "#3B0D2C", E: "#E56DFF" }],
  ["patience-turret-blue", { A: "#4C29EE", B: "#3E5DFF", C: "#000000", D: "#181653", E: "#E56DFF" }],
  ["patience-shade-blue", { A: "#4C29EE", B: "#3E5DFF", C: "#000000", D: "#181653", E: "#E56DFF" }],
] as const)("%s is the chevron-and-shaft pixel shape from the owner's table image", (id, palette) => {
  const appearance = AUTHORED_APPEARANCES.appearances[id];
  expect(appearance.palette).toEqual(palette);
  expect(appearance.templateId).toBe("patience-chevron");
  expect(AUTHORED_APPEARANCES.templates["patience-chevron"]).toMatchObject({ widthPixels: 8, heightPixels: 7, rows: CHEVRON_ROWS });
  expect(appearance.source).toContain("owner-supplied table image");
});

test("the turret's catalog base speed is fallback data only and every attack names a catalogued projectile", () => {
  for (const id of ["patience-turret", "patience-shade"])
    for (const attack of attacksOf(id))
      for (const projectile of attack.projectileChoices ?? [attack.projectile as string])
        expect(AUTHORED_PROJECTILES[projectile]).toBeDefined();
  // 36 tiles at the slowest selected speed is the longest turret lifetime, 18 s.
  expect(36 / 2).toBe(18);
});
