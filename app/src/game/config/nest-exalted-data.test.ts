import { expect, test } from "vitest";
import enemySpritesData from "../data/enemy-sprites.json";
import { AUTHORED_APPEARANCES, AUTHORED_PROJECTILES } from "./data";
import { encounterConfigOf, projectileOf } from "./encounter";

// Plan V61 Value Sheet: the original Exalted Sanctum EH King Bee fight.
const config = encounterConfigOf("killer-bee-queen");

const archetype = (id: string) => {
  const found = config.archetypes[id];
  if (!found) throw new Error(`missing archetype ${id}`);
  return found;
};

test("the Nest encounter loads v27 with the 32 minion cap", () => {
  expect(config.rulesVersion).toBe("killer-bee-queen-nest-paladin-v27");
  expect(config.maxConcurrentMinions).toBe(32);
  expect(config.primaryArchetypeId).toBe("killer-bee-queen");
});

const PHASES = [
  { id: "phase-1-honey-pond", enter: 1, telegraph: 4, invuln: 8.2, exit: null, colour: "white", attacks: 5, spawns: 0 },
  { id: "phase-2-color-chase", enter: 0.9, telegraph: 4.6, invuln: 6.6, exit: null, colour: "red", attacks: 11, spawns: 3 },
  { id: "phase-3-pond-barrage", enter: 0.75, telegraph: 2.6, invuln: 4.8, exit: null, colour: "white", attacks: 10, spawns: 0 },
  { id: "phase-4-glaive-circle", enter: 0.6, telegraph: 2.8, invuln: 2.8, exit: null, colour: "amber", attacks: 5, spawns: 0 },
  { id: "phase-5-color-return", enter: 0.45, telegraph: 5, invuln: 5, exit: null, colour: "violet", attacks: 19, spawns: 3 },
  { id: "phase-6-nests", enter: 0.25, telegraph: 0, invuln: 31.4, exit: 31.4, colour: "red", attacks: 6, spawns: 3 },
  { id: "phase-7-beehemoths", enter: 0.25, telegraph: 0, invuln: 5, exit: null, colour: "amber", attacks: 9, spawns: 6 },
  { id: "phase-8-final", enter: 0.125, telegraph: 2, invuln: 2, exit: null, colour: "red", attacks: 5, spawns: 0 },
] as const;

test("the King Bee has the eight folded phases with exact thresholds and timings", () => {
  const queen = archetype("killer-bee-queen");
  expect(queen.health?.maxHealthHp).toBe(112500);
  expect(
    queen.phases.map((phase) => ({
      id: phase.id,
      enter: phase.enterAtHpFraction,
      telegraph: phase.telegraphSeconds,
      invuln: phase.invulnerableOnEnterSeconds,
      exit: phase.exitAfterSeconds,
      colour: phase.telegraphColor,
      attacks: phase.attacks.length,
      spawns: phase.spawns?.length ?? 0,
    })),
  ).toEqual(PHASES);
  expect(queen.phases.every((phase) => phase.subPhases === null)).toBe(true);
});

test("the King Bee movement is the sheet's orbit, chase and move-to-point table", () => {
  const queen = archetype("killer-bee-queen");
  expect(queen.phases.map((phase) => phase.movement)).toEqual([
    { kind: "orbit", radiusTiles: 5.5, degreesPerSecond: 87.486, direction: "ccw", approachSpeedTilesPerSecond: 8.4, startAfterSeconds: 4 },
    { kind: "chase", speedTilesPerSecond: 5, stopWithinTiles: 2 },
    { kind: "move-to-point", target: "arena-center", speedTilesPerSecond: 5.5 },
    { kind: "orbit", radiusTiles: 0.8, degreesPerSecond: 88.808, direction: "ccw", approachSpeedTilesPerSecond: 1.24, startAfterSeconds: 2.8 },
    { kind: "move-to-point", target: "arena-center", speedTilesPerSecond: 3 },
    { kind: "move-to-point", target: "arena-center", speedTilesPerSecond: 5 },
    { kind: "orbit", radiusTiles: 4.6, degreesPerSecond: 43.59, direction: "cw", approachSpeedTilesPerSecond: 3.5 },
    { kind: "move-to-point", target: "arena-center", speedTilesPerSecond: 2 },
  ]);
});

test("Phase 2 is a seeded blue/red variant pair with base attacks and spawns equal to blue", () => {
  const phase = archetype("killer-bee-queen").phases[1]!;
  expect(phase.variants).toHaveLength(2);
  const [blue, red] = phase.variants!;
  expect([blue!.id, red!.id]).toEqual(["blue", "red"]);
  expect([blue!.weight, red!.weight]).toEqual([1, 1]);
  expect([blue!.invulnerableOnEnterSeconds, red!.invulnerableOnEnterSeconds]).toEqual([6.6, 6.2]);
  expect(phase.attacks).toEqual(blue!.attacks);
  expect(phase.spawns).toEqual(blue!.spawns);

  expect(blue!.attacks.map((attack) => attack.id)).toEqual([
    "blue-stinger-large-aimed",
    "blue-stinger-small-fan-0",
    "blue-stinger-small-fan-1",
    "blue-stinger-small-fan-2",
    "blue-stinger-small-fan-3",
    "blue-stinger-small-fan-4",
    "blue-stinger-small-fan-5",
    "blue-stinger-small-fan-6",
    "blue-stinger-small-fan-7",
    "blue-stasis-fan",
    "blue-bomb-ring",
  ]);
  const blueById = Object.fromEntries(blue!.attacks.map((attack) => [attack.id, attack]));
  expect(blueById["blue-stinger-large-aimed"]).toMatchObject({
    projectileId: "blue-stinger-large",
    pattern: { kind: "spread", shots: 9, arcDegrees: 1024, aim: "player" },
    cadence: { initialDelaySeconds: 0, cooldownAfterLastShotSeconds: 1 },
  });
  for (let k = 0; k < 8; k++) {
    const fan = blueById[`blue-stinger-small-fan-${k}`]!;
    expect(fan).toMatchObject({
      projectileId: "blue-stinger-small-v1",
      pattern: { kind: "spread", shots: 3, arcDegrees: 240, aim: "fixed", fixedBearingDegrees: 360 - 15 * k },
    });
    if (fan.cadence === undefined) throw new Error("fan is cadenced");
    expect(fan.cadence.initialDelaySeconds).toBeCloseTo(1.8 + 0.2 * k, 9);
    expect(fan.cadence).toMatchObject({ cooldownAfterLastShotSeconds: 1.6 });
  }
  expect(blueById["blue-stasis-fan"]).toMatchObject({
    projectileId: "blue-ball-v1",
    pattern: { kind: "spread", shots: 12, arcDegrees: 330, aim: "fixed", fixedBearingDegrees: 435 },
    cadence: { initialDelaySeconds: 1.8, cooldownAfterLastShotSeconds: 0.8 },
  });
  expect(blueById["blue-bomb-ring"]).toMatchObject({
    projectileId: "blue-bomb",
    pattern: { kind: "ring", arms: 4, emitterRadiusTiles: 2, clockwiseDegreesPerSecond: 0 },
    cadence: { initialDelaySeconds: 0, cooldownAfterLastShotSeconds: 0.8 },
  });

  expect(red!.attacks.map((attack) => attack.id)).toEqual([
    "red-stinger-small-aimed",
    "red-stinger-large-aimed",
    "red-bomb-ring",
  ]);
  const redById = Object.fromEntries(red!.attacks.map((attack) => [attack.id, attack]));
  expect(redById["red-stinger-small-aimed"]).toMatchObject({
    projectileId: "red-stinger-small",
    pattern: { kind: "spread", shots: 12, arcDegrees: 2618, aim: "player" },
    cadence: { initialDelaySeconds: 1, cooldownAfterLastShotSeconds: 1 },
  });
  expect(redById["red-stinger-large-aimed"]).toMatchObject({
    projectileId: "red-stinger-large-v1",
    pattern: { kind: "spread", shots: 5, arcDegrees: 496, aim: "player" },
    cadence: { initialDelaySeconds: 1, cooldownAfterLastShotSeconds: 1 },
  });
  expect(redById["red-bomb-ring"]).toMatchObject({
    projectileId: "red-bomb-unstable-v61",
    pattern: { kind: "ring", arms: 4, emitterRadiusTiles: 2 },
    cadence: { initialDelaySeconds: 0, cooldownAfterLastShotSeconds: 0.8 },
  });

  const spawnSummary = (
    spawns: readonly {
      archetypeId: string;
      count: number;
      firstSpawnSeconds?: number;
      everySeconds?: number;
      maxConcurrent?: number;
      despawnOnExit: boolean;
    }[] | null,
  ) =>
    (spawns ?? []).map((spawn) => ({
      archetypeId: spawn.archetypeId,
      count: spawn.count,
      first: spawn.firstSpawnSeconds ?? 0,
      every: spawn.everySeconds,
      cap: spawn.maxConcurrent,
      despawn: spawn.despawnOnExit,
    }));
  expect(spawnSummary(blue!.spawns)).toEqual([
    { archetypeId: "blue-killer-bee", count: 4, first: 4.6, every: undefined, cap: 4, despawn: true },
    { archetypeId: "small-worker-bee", count: 3, first: 4.6, every: 2, cap: 3, despawn: false },
    { archetypeId: "blue-killer-bee", count: 1, first: 9.6, every: 5, cap: 4, despawn: true },
  ]);
  expect(spawnSummary(red!.spawns)).toEqual([
    { archetypeId: "red-killer-bee", count: 4, first: 4.6, every: undefined, cap: 4, despawn: true },
    { archetypeId: "small-worker-bee", count: 3, first: 4.6, every: 2, cap: 3, despawn: false },
    { archetypeId: "red-killer-bee", count: 1, first: 9.6, every: 5, cap: 4, despawn: true },
  ]);
});

const BULLETS = [
  ["red-stinger-small", 100, 8.5, 9.503, [], true, "red-stinger-small"],
  ["red-stinger-large-v1", 130, 7.5, 9.75, [["exposed", 4]], true, "red-stinger-large"],
  ["yellow-stinger-small-v1", 100, 7.5, 9.75, [["paralyzed", 1.4]], false, "yellow-stinger-small"],
  ["blue-stinger-small-v1", 100, 8.5, 11.05, [["silenced", 4]], false, "blue-stinger-small"],
  ["blue-stinger-large", 120, 8, 10.4, [["petStasis", 4]], false, "blue-stinger-large"],
  ["red-glaive-v1", 0, 14, 9.8, [["armorBroken", 7]], false, "red-glaive"],
  ["blue-ball-v1", 0, 3, 10.5, [["petStasis", 3]], false, "blue-ball"],
  ["blue-ball-v2", 90, 6, 10.5, [["petStasis", 4]], false, "blue-ball"],
  ["yellow-ball-v1", 90, 4.5, 9, [["paralyzed", 0.8]], false, "yellow-ball"],
  ["yellow-glaive-v1", 70, 2.5, 10.625, [["paralyzed", 0.8], ["dazed", 3]], false, "yellow-glaive"],
  ["red-glaive-v2", 90, 4, 9, [["armorBroken", 3]], true, "red-glaive"],
  ["blue-glaive-v1", 80, 6, 9.54, [["quiet", 2], ["petStasis", 6]], false, "blue-glaive"],
  ["red-ball", 80, 5.5, 11, [["cursed", 3]], false, "red-ball"],
  ["hive-spiral-shot-v1", 200, 8, 9.6, [], true, "hive-spiral-shot"],
  ["red-stinger-large-v2", 130, 3.5, 10.5, [["exposed", 4]], true, "red-stinger-large"],
  ["yellow-stinger-small-v2", 100, 4.5, 9, [["paralyzed", 1.4]], false, "yellow-stinger-small"],
  ["red-stinger-large-v3", 100, 5, 11, [["exposed", 4]], false, "red-stinger-large"],
  ["bee-shot", 80, 5, 10, [["slowed", 0.8]], true, "bee-shot"],
  ["yellow-killer-bee-stinger", 130, 6, 10.5, [], false, "minion-yellow-stinger-small"],
  ["red-killer-bee-stinger", 80, 7, 10.5, [], true, "minion-red-stinger-small"],
  ["blue-killer-bee-stinger", 100, 7.5, 9.75, [["silenced", 3]], false, "minion-blue-stinger-small"],
  ["nest-hive-range-shot-blue", 120, 5.5, 7.15, [["weak", 2]], false, "hive-range-shot"],
  ["nest-hive-spiral-shot-red", 100, 5, 7, [], true, "hive-spiral-shot"],
  ["nest-hive-shot-yellow", 120, 4.5, 6.75, [["dazed", 2]], false, "hive-shot"],
  ["nest-blue-ball", 45, 2.5, 1.875, [["petStasis", 4]], false, "blue-ball"],
  ["nest-red-ball", 45, 2.5, 1.875, [["cursed", 2]], false, "red-ball"],
  ["nest-yellow-ball", 45, 2.5, 1.875, [["dazed", 2]], false, "yellow-ball"],
  ["beehemoth-yellow-stinger-large", 150, 7, 9.8, [["dazed", 2]], false, "minion-yellow-stinger-large"],
  ["beehemoth-yellow-glaive", 80, 5, 8.5, [["paralyzed", 0.8]], false, "yellow-glaive"],
  ["beehemoth-red-stinger-large", 100, 6, 10.5, [["armorBroken", 4]], false, "minion-red-stinger-large"],
  ["beehemoth-red-ball", 60, 7, 10.5, [["cursed", 2]], false, "red-ball"],
  ["beehemoth-blue-stinger-large", 120, 6.5, 9.75, [["weak", 2], ["petStasis", 3]], false, "minion-blue-stinger-large"],
  ["beehemoth-blue-glaive", 60, 7.5, 10.5, [["quiet", 3]], false, "blue-glaive"],
] as const;

test.each(BULLETS)("%s has the sheet's bullet values", (id, damage, speed, range, conditions, ap, appearance) => {
  const projectile = projectileOf(config, id);
  expect(projectile.type).toBe("bullet");
  if (projectile.type !== "bullet") return;
  expect(projectile.damageHp).toBe(damage);
  expect(projectile.speedTilesPerSecond).toBe(speed);
  expect(projectile.motion).toEqual({ kind: "linear", rangeTiles: range });
  expect(projectile.conditions).toEqual(conditions.map(([key, seconds]) => ({ key, seconds })));
  expect(projectile.armorPiercing).toBe(ap);
  expect(projectile.appearance?.id).toBe(appearance);
  expect(projectile.expiration).toBe("lifetime-only");
  expect(projectile.hitPolicy).toBe("once-per-shard");
});

const BOMBS = [
  ["blue-bomb", 80, 2, 0, [["quiet", 1]], "blue-bomb"],
  ["red-bomb-v2", 80, 2, 0, [["armorBroken", 3]], "red-bomb"],
  ["white-bomb-v3", 100, 2.5, 0, [["dazed", 2]], "white-bomb"],
  ["white-bomb-targeted-v61", 120, 3, 1, [["dazed", 2]], "white-bomb"],
  ["red-bomb-unstable-v61", 80, 2, 0, [["unstable", 1]], "red-bomb"],
] as const;

test.each(BOMBS)("%s has the sheet's bomb values", (id, damage, radius, range, conditions, appearance) => {
  const projectile = projectileOf(config, id);
  expect(projectile.type).toBe("bomb");
  if (projectile.type !== "bomb") return;
  expect(projectile.damageHp).toBe(damage);
  expect(projectile.detonationRadiusTiles).toBe(radius);
  expect(projectile.travelSeconds).toBe(1.6);
  expect(projectile.rangeTiles).toBe(range);
  expect(projectile.conditions).toEqual(conditions.map(([key, seconds]) => ({ key, seconds })));
  expect(projectile.armorPiercing).toBe(false);
  expect(projectile.appearance?.id).toBe(appearance);
  expect(projectile.expiration).toBe("lifetime-only");
  expect(projectile.hitPolicy).toBe("once-per-shard");
});

test("bee-shot is the V61 80-damage projectile", () => {
  expect(AUTHORED_PROJECTILES["bee-shot"]).toMatchObject({ damageHp: 80, armorPiercing: true });
  const shot = AUTHORED_PROJECTILES["bee-shot"];
  expect(shot.type).toBe("bullet");
  if (shot.type === "bullet") expect(shot.conditions).toEqual([{ key: "slowed", seconds: 0.8 }]);
});

test.each([
  ["blue", "nest-hive-range-shot-blue"],
  ["red", "nest-hive-spiral-shot-red"],
  ["yellow", "nest-hive-shot-yellow"],
] as const)("the %s hive has 400,000 HP, six fans, breeding and retires at 90%%", (colour, shot) => {
  const hive = archetype(`killer-bee-nest-${colour}`);
  expect(hive.health?.maxHealthHp).toBe(400000);
  expect(hive.contactDamageHp).toBe(0);
  expect(hive.phases.map((phase) => phase.id)).toEqual(["alive", "fallen"]);
  const [alive, fallen] = hive.phases;
  expect(alive).toMatchObject({
    enterAtHpFraction: 1,
    telegraphSeconds: 0,
    invulnerableOnEnterSeconds: 5.2,
    movement: { kind: "stationary" },
  });
  expect(alive!.attacks.map((attack) => attack.id)).toEqual([
    "hive-shot-centre-390",
    "hive-shot-centre-380",
    "hive-shot-centre-370",
    "hive-shot-centre-360",
    "hive-shot-centre-350",
    "hive-shot-centre-340",
  ]);
  alive!.attacks.forEach((attack, index) => {
    expect(attack).toMatchObject({
      projectileId: shot,
      pattern: { kind: "spread", shots: 6, arcDegrees: 300, aim: "fixed", fixedBearingDegrees: 390 - 10 * index },
      cadence: { initialDelaySeconds: 3 + 0.4 * index, cooldownAfterLastShotSeconds: 2.4 },
    });
  });
  expect(alive!.spawns).toHaveLength(1);
  expect(alive!.spawns![0]).toMatchObject({
    archetypeId: "small-worker-bee",
    count: 1,
    despawnOnExit: false,
    firstSpawnSeconds: 0,
    everySeconds: 2,
    maxConcurrent: 1,
    placement: { kind: "offsets-from-owner", instances: [{ offsetTiles: { x: 0, y: 0 } }] },
  });
  expect(fallen).toBeDefined();
  expect(fallen).toMatchObject({
    enterAtHpFraction: 0.9,
    telegraphSeconds: 0,
    movement: { kind: "stationary" },
    retireOnEnter: true,
  });
  expect(fallen!.attacks).toEqual([]);
  expect(fallen!.spawns).toBeNull();
});

test.each([
  ["blue", "nest-blue-ball"],
  ["red", "nest-red-ball"],
  ["yellow", "nest-yellow-ball"],
] as const)("the %s corpse is invincible with the 15-shot fan", (colour, shot) => {
  const corpse = archetype(`killer-bee-nest-corpse-${colour}`);
  expect(corpse.health).toBeUndefined();
  expect(corpse.contactDamageHp).toBe(0);
  expect(corpse.phases).toHaveLength(1);
  const phase = corpse.phases[0]!;
  expect(phase.movement).toEqual({ kind: "stationary" });
  expect(phase.attacks).toHaveLength(1);
  expect(phase.attacks[0]).toMatchObject({
    id: "corpse-ball-fan",
    projectileId: shot,
    pattern: { kind: "spread", shots: 15, arcDegrees: 336, aim: "fixed", fixedBearingDegrees: 90 },
    cadence: { initialDelaySeconds: 1.2, cooldownAfterLastShotSeconds: 0.6 },
  });
});

test("the Small Worker Bee chases at 7.0 with its slowing armour-piercing contact", () => {
  const bee = archetype("small-worker-bee");
  expect(bee.health?.maxHealthHp).toBe(125);
  expect(bee.contactDamageHp).toBe(40);
  expect(bee.contactArmorPiercing).toBe(true);
  expect(bee.contactConditions).toEqual([{ key: "slowed", seconds: 1.6 }]);
  expect(bee.contactCooldownSeconds).toBe(1);
  expect(bee.phases[0]!.movement).toEqual({ kind: "chase", speedTilesPerSecond: 7, stopWithinTiles: 0.4 });
  expect(bee.phases[0]!.attacks).toEqual([]);
});

test.each([
  ["yellow", "yellow-killer-bee-stinger", 1.4],
  ["red", "red-killer-bee-stinger", 1.2],
  ["blue", "blue-killer-bee-stinger", 1.2],
] as const)("the %s Fat Bee fires %s every %s s", (colour, shot, period) => {
  const bee = archetype(`${colour}-killer-bee`);
  expect(bee.health?.maxHealthHp).toBe(400);
  expect(bee.contactDamageHp).toBe(0);
  expect(bee.phases[0]!.movement).toEqual({ kind: "chase", speedTilesPerSecond: 6, stopWithinTiles: 1 });
  expect(bee.phases[0]!.attacks).toHaveLength(1);
  expect(bee.phases[0]!.attacks[0]).toMatchObject({
    id: "single-shot",
    projectileId: shot,
    pattern: { kind: "spread", shots: 1, arcDegrees: 0, aim: "player" },
    cadence: { initialDelaySeconds: 0.2, cooldownAfterLastShotSeconds: period },
  });
});

test.each([
  ["yellow", "beehemoth-yellow-stinger-large", "beehemoth-yellow-glaive"],
  ["red", "beehemoth-red-stinger-large", "beehemoth-red-ball"],
  ["blue", "beehemoth-blue-stinger-large", "beehemoth-blue-glaive"],
] as const)("the %s Beehemoth has self-heal, owner orbit and two aimed fans", (colour, slot0, slot1) => {
  const beehemoth = archetype(`adolescent-${colour}-beehemoth`);
  expect(beehemoth.health?.maxHealthHp).toBe(20000);
  expect(beehemoth.selfHeal).toEqual({ amountHp: 7500, atHpFractions: [0.75, 0.5, 0.25] });
  expect(beehemoth.phases).toHaveLength(1);
  const phase = beehemoth.phases[0]!;
  expect(phase).toMatchObject({
    id: "fighting",
    telegraphSeconds: 3.4,
    invulnerableOnEnterSeconds: 3.4,
    movement: {
      kind: "orbit",
      center: "owner",
      radiusTiles: 4,
      degreesPerSecond: 48.716,
      direction: "cw",
      approachSpeedTilesPerSecond: 3.4,
      startAfterSeconds: 3.4,
    },
  });
  expect(phase.attacks).toHaveLength(2);
  expect(phase.attacks[0]).toMatchObject({
    id: "slot0-fan",
    projectileId: slot0,
    pattern: { kind: "spread", shots: 2, arcDegrees: 15, aim: "player" },
    cadence: { initialDelaySeconds: 0.2, cooldownAfterLastShotSeconds: 2.2 },
  });
  expect(phase.attacks[1]).toMatchObject({
    id: "slot1-fan",
    projectileId: slot1,
    pattern: { kind: "spread", shots: 3, arcDegrees: 20, aim: "player" },
    cadence: { initialDelaySeconds: 1, cooldownAfterLastShotSeconds: 2 },
  });
});

test("Phase 5 Toss spawns four bees per colour at the seeded random cross", () => {
  const phase = archetype("killer-bee-queen").phases[4]!;
  expect(
    phase.spawns!.map((spawn) => ({
      archetypeId: spawn.archetypeId,
      count: spawn.count,
      first: spawn.firstSpawnSeconds,
      placement: spawn.placement,
      despawn: spawn.despawnOnExit,
    })),
  ).toEqual([
    { archetypeId: "yellow-killer-bee", count: 4, first: 5, placement: { kind: "random-cross-around-owner", minRadiusTiles: 0.7, maxRadiusTiles: 2.7 }, despawn: false },
    { archetypeId: "red-killer-bee", count: 4, first: 5.6, placement: { kind: "random-cross-around-owner", minRadiusTiles: 0.7, maxRadiusTiles: 2.7 }, despawn: false },
    { archetypeId: "blue-killer-bee", count: 4, first: 6.2, placement: { kind: "random-cross-around-owner", minRadiusTiles: 0.7, maxRadiusTiles: 2.7 }, despawn: false },
  ]);
});

const HIVE_OFFSETS = {
  blue: { x: 7.492, y: 0.353 },
  red: { x: -3.6, y: 6.58 },
  yellow: { x: -4.14, y: -6.264 },
} as const;

test("Phase 6's early 1/3/5/7/9-shot attacks are finite two-burst cadences and only the late ring is a periodic marked attack", () => {
  const phase = archetype("killer-bee-queen").phases[5]!;
  const expected = [
    ["machine-gun-1-shot", 1, 3.8],
    ["machine-gun-3-shots", 3, 4.2],
    ["machine-gun-5-shots", 5, 4.6],
    ["machine-gun-7-shots", 7, 5.0],
    ["machine-gun-9-shots", 9, 5.4],
  ] as const;
  for (const [id, shots, initialDelaySeconds] of expected) {
    const attack = phase.attacks.find((entry) => entry.id === id)!;
    expect(attack.marks).toBeUndefined();
    expect(attack.cadence).toEqual({
      shotsPerBurst: 2,
      shotIntervalSeconds: 0.2,
      cooldownAfterLastShotSeconds: 100,
      initialDelaySeconds,
    });
    expect(attack.cadence?.kind).toBeUndefined();
    expect(attack.pattern).toMatchObject({
      kind: "ring",
      arms: 2,
      armPattern: { kind: "spread", shots },
    });
    // The cooldown keeps the next burst beyond the phase's 31.4 s timeout.
    const nextBurstSeconds = initialDelaySeconds + 0.2 + 100;
    expect(nextBurstSeconds).toBeGreaterThan(phase.exitAfterSeconds!);
  }
  const late = phase.attacks.find((entry) => entry.id === "machine-gun")!;
  expect(late.cadence).toBeUndefined();
  expect(late.marks).toEqual({ bursts: [[5.8]], periodSeconds: 0.2 });
});

test("Phase 6 spawns the three hives at 2.4 s and exits at two falls plus 2.4 s or 31.4 s", () => {
  const phase = archetype("killer-bee-queen").phases[5]!;
  expect(phase.exitWhenSpawnsDestroyed).toEqual({ count: 2, delaySeconds: 2.4 });
  expect(phase.exitAfterSeconds).toBe(31.4);
  expect(
    phase.spawns!.map((spawn) => ({
      archetypeId: spawn.archetypeId,
      first: spawn.firstSpawnSeconds,
      despawn: spawn.despawnOnExit,
      offset: spawn.placement.kind === "offsets-from-owner" ? spawn.placement.instances[0]?.offsetTiles : null,
    })),
  ).toEqual([
    { archetypeId: "killer-bee-nest-blue", first: 2.4, despawn: true, offset: HIVE_OFFSETS.blue },
    { archetypeId: "killer-bee-nest-red", first: 2.4, despawn: true, offset: HIVE_OFFSETS.red },
    { archetypeId: "killer-bee-nest-yellow", first: 2.4, despawn: true, offset: HIVE_OFFSETS.yellow },
  ]);
});

test("Phase 7 spawns the Beehemoths and corpses at the hive positions and heals 600 per living Beehemoth", () => {
  const phase = archetype("killer-bee-queen").phases[6]!;
  expect(phase.healPerLivingMinion).toEqual({
    archetypeIds: ["adolescent-yellow-beehemoth", "adolescent-red-beehemoth", "adolescent-blue-beehemoth"],
    amountHp: 600,
    firstAfterSeconds: 1,
    everySeconds: 10,
  });
  expect(
    phase.spawns!.map((spawn) => ({
      archetypeId: spawn.archetypeId,
      count: spawn.count,
      despawn: spawn.despawnOnExit,
      offset: spawn.placement.kind === "offsets-from-owner" ? spawn.placement.instances[0]?.offsetTiles : null,
    })),
  ).toEqual([
    { archetypeId: "adolescent-blue-beehemoth", count: 1, despawn: false, offset: HIVE_OFFSETS.blue },
    { archetypeId: "adolescent-red-beehemoth", count: 1, despawn: false, offset: HIVE_OFFSETS.red },
    { archetypeId: "adolescent-yellow-beehemoth", count: 1, despawn: false, offset: HIVE_OFFSETS.yellow },
    { archetypeId: "killer-bee-nest-corpse-blue", count: 1, despawn: false, offset: HIVE_OFFSETS.blue },
    { archetypeId: "killer-bee-nest-corpse-red", count: 1, despawn: false, offset: HIVE_OFFSETS.red },
    { archetypeId: "killer-bee-nest-corpse-yellow", count: 1, despawn: false, offset: HIVE_OFFSETS.yellow },
  ]);
  expect(archetype("killer-bee-queen").phases[7]!.spawns).toBeNull();
});

test("the six minion stinger cells are separate exact original appearances", () => {
  expect(Object.keys(AUTHORED_APPEARANCES.appearances)).toHaveLength(64);
  expect(Object.keys(AUTHORED_APPEARANCES.templates)).toHaveLength(43);
  const expected = [
    ["minion-red-stinger-small", "nest-minion-stinger-small", 6, "EH Red Stinger Small", { A: "#84000b", B: "#f1442d", C: "#ed7842" }],
    ["minion-blue-stinger-small", "nest-minion-stinger-small", 4, "EH Blue Stinger Small", { A: "#00143c", B: "#004f9f", C: "#1ea9a1" }],
    ["minion-yellow-stinger-small", "nest-minion-stinger-small", 8, "EH Yellow Stinger Small", { A: "#ffdf7f", B: "#ffe9aa", C: "#ffffff" }],
    ["minion-red-stinger-large", "nest-minion-stinger-large", 7, "EH Red Stinger Large", { A: "#84000b", B: "#f1442d", C: "#ee773d" }],
    ["minion-blue-stinger-large", "nest-minion-stinger-large", 5, "EH Blue Stinger Large", { A: "#00143c", B: "#004f9f", C: "#1ea9a1" }],
    ["minion-yellow-stinger-large", "nest-minion-stinger-large", 9, "EH Yellow Stinger Large", { A: "#ffdf7f", B: "#ffe9aa", C: "#ffffff" }],
  ] as const;
  for (const [id, templateId, cell, objectId, palette] of expected) {
    const appearance = AUTHORED_APPEARANCES.appearances[id];
    expect(appearance).toBeDefined();
    expect(appearance!.templateId).toBe(templateId);
    expect(appearance!.palette).toEqual(palette);
    expect(appearance!.source).toContain(`epicHiveObjects8x8 cell ${cell} (${objectId})`);
    expect(appearance!.source).toContain("Exalt client build 4cacd81d3");
  }
  expect(AUTHORED_APPEARANCES.templates["nest-minion-stinger-small"]).toEqual({
    kind: "pixels",
    widthPixels: 7,
    heightPixels: 1,
    rows: ["AAAABBC"],
  });
  expect(AUTHORED_APPEARANCES.templates["nest-minion-stinger-large"]).toEqual({
    kind: "pixels",
    widthPixels: 7,
    heightPixels: 5,
    rows: ["AA.....", ".BCAA..", "..BBCAA", ".BCAA..", "AA....."],
  });
  const queenSmall = (proj: string) => projectileOf(config, proj).appearance?.id;
  expect(queenSmall("red-stinger-small")).toBe("red-stinger-small");
  expect(queenSmall("yellow-stinger-small-v1")).toBe("yellow-stinger-small");
  expect(queenSmall("blue-stinger-small-v1")).toBe("blue-stinger-small");
  expect(queenSmall("red-stinger-large-v1")).toBe("red-stinger-large");
  expect(queenSmall("yellow-stinger-large")).toBe("yellow-stinger-large");
  expect(queenSmall("blue-stinger-large")).toBe("blue-stinger-large");
});

test("enemy-sprites.json stores 14 original archetypes with 70 valid pixel-grid frames", () => {
  const doc = enemySpritesData as unknown as {
    pixelsPerTile: number;
    sprites: Record<
      string,
      {
        palette: Record<string, string>;
        frames: Record<string, { widthPixels: number; heightPixels: number; rows: string[] }>;
      }
    >;
  };
  const expectedIds = [
    "killer-bee-queen",
    "small-worker-bee",
    "yellow-killer-bee",
    "red-killer-bee",
    "blue-killer-bee",
    "killer-bee-nest-blue",
    "killer-bee-nest-red",
    "killer-bee-nest-yellow",
    "killer-bee-nest-corpse-blue",
    "killer-bee-nest-corpse-red",
    "killer-bee-nest-corpse-yellow",
    "adolescent-yellow-beehemoth",
    "adolescent-red-beehemoth",
    "adolescent-blue-beehemoth",
  ];
  expect(doc.pixelsPerTile).toBe(9);
  expect(Object.keys(doc.sprites).sort()).toEqual([...expectedIds].sort());
  let totalFrames = 0;
  for (const id of expectedIds) {
    const sprite = doc.sprites[id]!;
    const palette = sprite.palette;
    expect(Object.keys(palette).length).toBeGreaterThan(0);
    for (const colour of Object.values(palette)) expect(colour).toMatch(/^#[0-9a-f]{6}$/);
    expect(Object.keys(sprite.frames)).toEqual(["stand", "walk1", "walk2", "attack1", "attack2"]);
    for (const [role, frame] of Object.entries(sprite.frames)) {
      expect(frame.widthPixels, `${id}.${role}`).toBeGreaterThan(0);
      expect(frame.heightPixels, `${id}.${role}`).toBeGreaterThan(0);
      expect(frame.rows).toHaveLength(frame.heightPixels);
      let opaque = 0;
      for (const row of frame.rows) {
        expect(row).toHaveLength(frame.widthPixels);
        for (const character of row) {
          if (character === ".") continue;
          expect(character in palette, `${id}.${role} palette letter ${character}`).toBe(true);
          opaque++;
        }
      }
      expect(opaque, `${id}.${role}`).toBeGreaterThan(0);
      totalFrames++;
    }
  }
  expect(totalFrames).toBe(70);
});
