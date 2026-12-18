import { expect, test } from "vitest";
import { AUTHORED_APPEARANCES, AUTHORED_ARCHETYPES, AUTHORED_ARENAS, AUTHORED_PROJECTILES } from "./data";

// Plan V60 Value Sheet (DC-V60-1 to DC-V60-14). Bearings: 0 east, 90 south, y points south.
const SHEET = {
  projectiles: {
    "foundry-cog": { damage: 90, speed: 4, range: 11, shape: "shard-hexagon", w: 0.45, h: 0.45 },
    "foundry-rivet": { damage: 100, speed: 6, range: 14, shape: "rectangle", w: 0.6, h: 0.3 },
    "foundry-ember": { damage: 80, speed: 3, range: 8, shape: "shard-hexagon", w: 0.45, h: 0.45 },
  },
  slag: { damage: 120, travelSeconds: 1.2, rangeTiles: 0, detonationRadiusTiles: 1.5 },
  crucibleHealth: 36000,
  furnaceHealth: 3000,
  furnaceOffsets: [
    { x: 0, y: 7.5 },
    { x: -6.4952, y: -3.75 },
    { x: 6.4952, y: -3.75 },
  ],
  crucible: [
    { id: "phase-1-bellows", enter: 1, exit: null, telegraph: 2, invulnerable: 2, colour: "amber" },
    { id: "phase-2-pendulum", enter: 0.65, exit: null, telegraph: 0, invulnerable: 0, colour: "cyan" },
    { id: "phase-3-furnaces", enter: 0.35, exit: 36, telegraph: 2, invulnerable: 36, colour: "red" },
    { id: "phase-4-last-heat", enter: 0.35, exit: null, telegraph: 2, invulnerable: 2, colour: "white" },
  ],
  furnace: [
    { id: "stoking", enter: 1, exit: 36, telegraph: 2, invulnerable: 2, colour: "amber" },
    { id: "roaring", enter: 1, exit: null, telegraph: 2, invulnerable: 0, colour: "red" },
  ],
} as const;

const CRUCIBLE = AUTHORED_ARCHETYPES["foundry-crucible"];
const FURNACE = AUTHORED_ARCHETYPES["foundry-furnace"];

const attacksOf = (archetype: typeof CRUCIBLE) =>
  Object.fromEntries(
    archetype.phases.flatMap((phase) =>
      [phase, ...(phase.subPhases ?? [])].flatMap((scope) => scope.attacks.map((attack) => [attack.id, attack] as const)),
    ),
  );
const ATTACKS = { ...attacksOf(CRUCIBLE), ...attacksOf(FURNACE) };

test.each(Object.entries(SHEET.projectiles))("%s loads with the sheet's values", (id, row) => {
  const projectile = AUTHORED_PROJECTILES[id];
  expect(projectile.type).toBe("bullet");
  if (projectile.type !== "bullet") return;
  expect(projectile.source).toBe("trainer-authored, plan V60");
  expect(projectile.damageHp).toBe(row.damage);
  expect(projectile.speedTilesPerSecond).toBe(row.speed);
  expect(projectile.armorPiercing).toBe(false);
  expect(projectile.conditions).toEqual([]);
  expect(projectile.expiration).toBe("lifetime-only");
  expect(projectile.hitPolicy).toBe("once-per-shard");
  expect(projectile.motion).toEqual({ kind: "linear", rangeTiles: row.range });
  expect(projectile.body).toEqual({ shape: row.shape, widthTiles: row.w, heightTiles: row.h });
});

test("foundry-slag is a targeted bomb that lands after 1.2 s and detonates in a 1.5-tile radius", () => {
  const slag = AUTHORED_PROJECTILES["foundry-slag"];
  expect(slag.type).toBe("bomb");
  if (slag.type !== "bomb") return;
  expect(slag.source).toBe("trainer-authored, plan V60");
  expect(slag.damageHp).toBe(SHEET.slag.damage);
  expect(slag.armorPiercing).toBe(false);
  expect(slag.conditions).toEqual([]);
  expect(slag.expiration).toBe("lifetime-only");
  expect(slag.hitPolicy).toBe("once-per-shard");
  expect(slag.rangeTiles).toBe(SHEET.slag.rangeTiles);
  expect(slag.travelSeconds).toBe(SHEET.slag.travelSeconds);
  expect(slag.detonationRadiusTiles).toBe(SHEET.slag.detonationRadiusTiles);
});

test.each(["foundry-cog", "foundry-rivet", "foundry-ember", "foundry-slag"])("%s has its own template and appearance", (id) => {
  expect(AUTHORED_PROJECTILES[id].appearance).toBe(id);
  expect(AUTHORED_APPEARANCES.templates[id]).toBeDefined();
  expect(AUTHORED_APPEARANCES.appearances[id].templateId).toBe(id);
  expect(AUTHORED_APPEARANCES.appearances[id].source).toBe("trainer-authored, plan V60");
});

test.each(Object.entries(SHEET.projectiles))("%s is drawn at about the size of its body", (id, row) => {
  const appearance = AUTHORED_APPEARANCES.appearances[id];
  const template = AUTHORED_APPEARANCES.templates[appearance.templateId];
  if (template.kind !== "pixels") throw new Error("a bullet appearance has pixel rows");
  expect(Math.abs(template.widthPixels / appearance.pixelsPerTile - row.w)).toBeLessThan(0.1);
  expect(Math.abs(template.heightPixels / appearance.pixelsPerTile - row.h)).toBeLessThan(0.1);
});

test("foundry-octagon is an octagon 12.5 tiles to a flat with no hazards", () => {
  expect(AUTHORED_ARENAS["foundry-octagon"]).toEqual({
    shape: { kind: "octagon", centerTiles: { x: 0, y: 0 }, flatHalfWidthTiles: 12.5, cornerSumTiles: 17 },
    hazards: [],
  });
});

test("both enemies are bodies that never hurt or block the player", () => {
  for (const [archetype, size, health] of [
    [CRUCIBLE, 2.4, SHEET.crucibleHealth],
    [FURNACE, 1.6, SHEET.furnaceHealth],
  ] as const) {
    expect(archetype.health?.maxHealthHp).toBe(health);
    expect(archetype.body).toEqual({ shape: "beveled-octagon", widthTiles: size, heightTiles: size });
    expect(archetype.contactDamageHp).toBe(0);
    expect(archetype.contactConditions).toEqual([]);
    expect(archetype.blocksPlayer).toBe(false);
    expect(archetype.drawAs).toBeUndefined();
    for (const phase of archetype.phases) expect(phase.movement).toEqual({ kind: "stationary" });
  }
  expect(CRUCIBLE.spawnTiles).toEqual({ x: 0, y: 0 });
});

test.each([
  ["the Crucible", CRUCIBLE, SHEET.crucible],
  ["a furnace", FURNACE, SHEET.furnace],
] as const)("%s has the sheet's phase table", (_name, archetype, rows) => {
  expect(
    archetype.phases.map((phase) => ({
      id: phase.id,
      enter: phase.enterAtHpFraction,
      exit: phase.exitAfterSeconds,
      telegraph: phase.telegraphSeconds,
      invulnerable: phase.invulnerableOnEnterSeconds,
      colour: phase.telegraphColor,
    })),
  ).toEqual(rows);
});

test("phase 3 spawns three furnaces at radius 7.5 and ends when they are destroyed", () => {
  const phase = CRUCIBLE.phases[2];
  expect(phase.exitWhenSpawnsDestroyed).toBe(true);
  expect(CRUCIBLE.phases.filter((p) => p.exitWhenSpawnsDestroyed)).toHaveLength(1);
  expect(phase.spawns).toHaveLength(1);
  const spawn = phase.spawns![0];
  expect(spawn).toMatchObject({ archetype: "foundry-furnace", count: 3, despawnOnExit: false, startPhaseIndex: 0 });
  if (spawn.placement.kind !== "offsets-from-owner") throw new Error("furnaces are placed by offsets");
  expect(spawn.placement.instances.map((instance) => instance.offsetTiles)).toEqual(SHEET.furnaceOffsets);
  for (const { x, y } of SHEET.furnaceOffsets) expect(Math.hypot(x, y)).toBeCloseTo(7.5, 3);
});

test("phase 2 swings out and back in two 5 s sub-phases", () => {
  const [out, back] = CRUCIBLE.phases[1].subPhases!;
  expect([out.id, back.id]).toEqual(["swing-out", "swing-back"]);
  for (const sub of [out, back]) expect(sub).toMatchObject({ durationSeconds: 5, telegraphSeconds: 1, invulnerableOnEnterSeconds: 0 });
});

test("swing-back starts at the angle where swing-out ends and turns the other way", () => {
  const [out, back] = CRUCIBLE.phases[1].subPhases!;
  const outPattern = ATTACKS["swing-out-wheel"].pattern;
  const backPattern = ATTACKS["swing-back-wheel"].pattern;
  if (outPattern.kind !== "ring" || backPattern.kind !== "ring") throw new Error("both wheels are rings");
  const turningSeconds = out.durationSeconds - out.telegraphSeconds;
  const endAngle = outPattern.initialPhaseDegrees + outPattern.clockwiseDegreesPerSecond * turningSeconds;
  expect(endAngle).toBe(128);
  expect(backPattern.initialPhaseDegrees).toBe(endAngle);
  expect(backPattern.clockwiseDegreesPerSecond).toBe(-outPattern.clockwiseDegreesPerSecond);
  expect(back.durationSeconds - back.telegraphSeconds).toBe(turningSeconds);
  expect(backPattern.initialPhaseDegrees + backPattern.clockwiseDegreesPerSecond * turningSeconds).toBe(outPattern.initialPhaseDegrees);
});

const CADENCE = (initialDelaySeconds: number, cooldownAfterLastShotSeconds: number) => ({
  shotsPerBurst: 1,
  initialDelaySeconds,
  cooldownAfterLastShotSeconds,
});
const RING = (arms: number, emitterRadiusTiles: number, initialPhaseDegrees: number, clockwiseDegreesPerSecond: number) => ({
  kind: "ring",
  arms,
  emitterRadiusTiles,
  initialPhaseDegrees,
  clockwiseDegreesPerSecond,
});
const SPREAD = (shots: number, arcDegrees: number, emitterRadiusTiles: number) => ({
  kind: "spread",
  shots,
  arcDegrees,
  aim: "player",
  emitterRadiusTiles,
});
const SLAG_SHOT = { kind: "spread", shots: 1, arcDegrees: 0, aim: "player", emitterRadiusTiles: 0 };

test.each([
  ["bellows-wheel", "foundry-cog", RING(4, 1.2, 0, 30), CADENCE(0, 0.25)],
  ["bellows-fan", "foundry-rivet", SPREAD(3, 40, 1.2), CADENCE(1, 2)],
  ["swing-out-wheel", "foundry-cog", RING(5, 1.2, 0, 32), CADENCE(0, 0.25)],
  ["swing-back-wheel", "foundry-cog", RING(5, 1.2, 128, -32), CADENCE(0, 0.25)],
  ["furnace-guard", "foundry-rivet", SPREAD(5, 60, 1.2), CADENCE(1, 2.4)],
  ["furnace-breath", "foundry-ember", { ...RING(8, 0.8, 0, 0), perBurstAdvanceDegrees: 22.5 }, CADENCE(0, 1.6)],
  ["furnace-roar", "foundry-rivet", SPREAD(3, 30, 0.8), CADENCE(1, 2)],
  ["heat-wheel", "foundry-cog", RING(3, 1.2, 0, 40), CADENCE(0, 0.25)],
  ["heat-counter-wheel", "foundry-ember", RING(3, 1.2, 60, -25), CADENCE(0, 0.6)],
] as const)("%s fires %s as the sheet says", (id, projectile, pattern, cadence) => {
  const attack = ATTACKS[id];
  expect(attack.projectile).toBe(projectile);
  expect(attack.tuningSource).toBe("trainer-authored");
  expect(attack.pattern).toEqual(pattern);
  expect(attack.cadence).toMatchObject(cadence);
});

test("the slag attacks are targeted bombs, one on marks that keep time and one on a cadence", () => {
  expect(ATTACKS["pendulum-slag"]).toMatchObject({
    projectile: "foundry-slag",
    target: "player",
    pattern: SLAG_SHOT,
    marks: { bursts: [[2]], periodSeconds: 2.5 },
  });
  expect(ATTACKS["heat-slag"]).toMatchObject({
    projectile: "foundry-slag",
    target: "player",
    pattern: SLAG_SHOT,
    cadence: CADENCE(2, 3),
  });
  // Phase-level marks keep counting from the phase's entry; a sub-phase's would restart (plan V60 Attacks).
  expect(CRUCIBLE.phases[1].attacks.map((attack) => attack.id)).toEqual(["pendulum-slag"]);
});

test("every attack of the sheet is authored once and none is left over", () => {
  expect(Object.keys(ATTACKS).sort()).toEqual(
    [
      "bellows-wheel",
      "bellows-fan",
      "swing-out-wheel",
      "swing-back-wheel",
      "pendulum-slag",
      "furnace-guard",
      "furnace-breath",
      "furnace-roar",
      "heat-wheel",
      "heat-counter-wheel",
      "heat-slag",
    ].sort(),
  );
});
