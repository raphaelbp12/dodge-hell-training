import { expect, test } from "vitest";
import { pathPoseAtAge } from "../simulation/path-motion";
import { encounterConfigOf } from "./encounter";
import { AUTHORED_APPEARANCES, AUTHORED_ARCHETYPES, AUTHORED_ARENAS, AUTHORED_PROJECTILES } from "./data";

// Plan V61 Value Sheet (DC-V61-1 to DC-V61-18). Bearings: 0 east, 90 south, y points south.
const STEP = 1 / 60;
// A shot hits while it is within hitSquareHalfTiles of the player on both axes, so the player is a point against a shot this wide.
const HIT_WIDTH = 2 * encounterConfigOf("switchyard").player.hitSquareHalfTiles;
const BOLT = { w: 0.6, h: 0.3 } as const;
const HEX = (size: number) => ({ w: size, h: size }) as const;

const SHEET = {
  bullets: {
    "switchyard-bolt": { damage: 90, speed: 6, ...BOLT, motion: { kind: "linear", rangeTiles: 18 } },
    "switchyard-turntable": {
      damage: 100,
      speed: 6,
      ...HEX(0.45),
      motion: {
        kind: "path",
        legs: [{ seconds: 0.5 }, { seconds: 6, turnDegrees: 90, speedTilesPerSecond: 2.0944, turnRateDegreesPerSecond: 40 }],
      },
    },
    "switchyard-iris": {
      damage: 90,
      speed: 8.2492,
      ...HEX(0.5),
      motion: { kind: "path", legs: [{ seconds: 5, turnRateDegreesPerSecond: 60, endSpeedTilesPerSecond: 0.6 }] },
    },
    "switchyard-spur": {
      damage: 60,
      speed: 4.5,
      ...HEX(0.4),
      conditions: [{ key: "bleeding", seconds: 3, tickDamageHp: 20 }],
      motion: {
        kind: "path",
        legs: [{ seconds: 3, turnRateDegreesPerSecond: 35, endSpeedTilesPerSecond: 1.2 }, { seconds: 3 }],
      },
    },
    "switchyard-points-left": {
      damage: 90,
      speed: 4,
      ...BOLT,
      motion: { kind: "path", legs: [{ seconds: 1.2 }, { seconds: 3, turnDegrees: -60 }] },
    },
    "switchyard-points-right": {
      damage: 90,
      speed: 4,
      ...BOLT,
      motion: { kind: "path", legs: [{ seconds: 1.2 }, { seconds: 3, turnDegrees: 60 }] },
    },
    "switchyard-peg": {
      damage: 80,
      speed: 0,
      ...HEX(0.45),
      motion: {
        kind: "accelerating",
        rangeTiles: 12.5,
        delaySeconds: 3,
        accelerationTilesPerSecondSquared: 5,
        finalSpeedTilesPerSecond: 5,
      },
    },
    "switchyard-wagon-shot": { damage: 90, speed: 3.5, ...HEX(0.6), motion: { kind: "linear", rangeTiles: 22 } },
    "switchyard-rail": { damage: 100, speed: 6, ...BOLT, motion: { kind: "linear", rangeTiles: 22 } },
    "switchyard-flare": {
      damage: 80,
      speed: 5,
      ...HEX(0.45),
      motion: { kind: "wavy", rangeTiles: 18, amplitudeTiles: 0.6, frequencyHz: 0.8 },
    },
  },
  crate: { damage: 120, travelSeconds: 1.2, rangeTiles: 0, detonationRadiusTiles: 1.3 },
  palette: ["#14171c", "#6c7785", "#dce6ee", "#6fe0c0", "#ffd27a"],
  platforms: [
    { id: "platform-west", x: -4.7631, y: -2.75 },
    { id: "platform-east", x: 4.7631, y: -2.75 },
    { id: "platform-south", x: 0, y: 5.5 },
  ],
  shunter: [
    { id: "phase-1-marshalling", telegraph: 2, colour: "amber", strike: 2 },
    { id: "phase-2-signals", telegraph: 2, colour: "cyan", strike: undefined },
    { id: "phase-3-points", telegraph: 2, colour: "red", strike: 2 },
    { id: "phase-4-night-freight", telegraph: 3, colour: "white", strike: undefined },
  ],
  signal: [
    { id: "circuit", enter: 1, exit: null },
    { id: "shuttle", enter: 0.5, exit: null },
  ],
  post: [
    { id: "upper-run", enter: 1, exit: 3 },
    { id: "upper", enter: 1, exit: null },
    { id: "lower-run", enter: 0.5, exit: 3 },
    { id: "lower", enter: 0.5, exit: null },
  ],
} as const;

const SHUNTER = AUTHORED_ARCHETYPES["switchyard-shunter"];
const SIGNAL = AUTHORED_ARCHETYPES["switchyard-signal"];
const WAGON = AUTHORED_ARCHETYPES["switchyard-wagon"];
const POST = AUTHORED_ARCHETYPES["switchyard-post"];
const ALL = [SHUNTER, SIGNAL, WAGON, POST];

const attacksOf = (archetype: typeof SHUNTER) =>
  Object.fromEntries(
    archetype.phases.flatMap((phase) =>
      [phase, ...(phase.subPhases ?? [])].flatMap((scope) => scope.attacks.map((attack) => [attack.id, attack] as const)),
    ),
  );
const ATTACKS = Object.assign({}, ...ALL.map(attacksOf)) as ReturnType<typeof attacksOf>;

/** The fixed-cooldown cadence every attack of the sheet but the fan, which also has a ramp, uses. */
const fixed = (id: string) => ATTACKS[id].cadence as unknown as { initialDelaySeconds: number; cooldownAfterLastShotSeconds: number };

const bullet = (id: string) => {
  const projectile = AUTHORED_PROJECTILES[id];
  if (projectile.type !== "bullet") throw new Error(`${id} is a bullet`);
  return projectile;
};

test.each(Object.entries(SHEET.bullets))("%s loads with the sheet's values", (id, row) => {
  const projectile = bullet(id);
  expect(projectile.source).toBe("trainer-authored, plan V61");
  expect(projectile.damageHp).toBe(row.damage);
  expect(projectile.speedTilesPerSecond).toBe(row.speed);
  expect(projectile.armorPiercing).toBe(false);
  expect(projectile.conditions).toEqual("conditions" in row ? row.conditions : []);
  expect(projectile.expiration).toBe("lifetime-only");
  expect(projectile.hitPolicy).toBe("once-per-shard");
  expect(projectile.motion).toEqual(row.motion);
});

test("switchyard-crate is a bomb with no range that lands after 1.2 s in a 1.3-tile radius", () => {
  const crate = AUTHORED_PROJECTILES["switchyard-crate"];
  expect(crate.type).toBe("bomb");
  if (crate.type !== "bomb") return;
  expect(crate).toMatchObject({
    source: "trainer-authored, plan V61",
    damageHp: SHEET.crate.damage,
    armorPiercing: false,
    conditions: [],
    expiration: "lifetime-only",
    hitPolicy: "once-per-shard",
    rangeTiles: SHEET.crate.rangeTiles,
    travelSeconds: SHEET.crate.travelSeconds,
    detonationRadiusTiles: SHEET.crate.detonationRadiusTiles,
  });
});

test("the eleven projectiles are the only ones of the sheet", () => {
  expect(Object.keys(AUTHORED_PROJECTILES).filter((id) => id.startsWith("switchyard-")).sort()).toEqual(
    [...Object.keys(SHEET.bullets), "switchyard-crate"].sort(),
  );
});

test.each([...Object.keys(SHEET.bullets), "switchyard-crate"])("%s has an appearance in the sheet's colours", (id) => {
  const appearance = AUTHORED_APPEARANCES.appearances[id];
  expect(AUTHORED_PROJECTILES[id].appearance).toBe(id);
  expect(appearance.source).toBe("trainer-authored, plan V61");
  for (const colour of Object.values(appearance.palette)) expect(SHEET.palette).toContain(colour.toLowerCase());
  if ("bodyColor" in appearance) expect(appearance.bodyColor).toBe("#FFD27A");
});

test.each(Object.entries(SHEET.bullets))("%s is drawn at about the sheet size", (id, row) => {
  const appearance = AUTHORED_APPEARANCES.appearances[id];
  const template = AUTHORED_APPEARANCES.templates[appearance.templateId];
  if (template.kind !== "pixels") throw new Error("a bullet appearance has pixel rows");
  expect(appearance.pixelsPerTile).toBe(9);
  expect(Math.abs(template.widthPixels / appearance.pixelsPerTile - row.w)).toBeLessThan(0.1);
  expect(Math.abs(template.heightPixels / appearance.pixelsPerTile - row.h)).toBeLessThan(0.1);
});

test("switchyard-octagon is an octagon 11.5 tiles to a flat with no hazards", () => {
  expect(AUTHORED_ARENAS["switchyard-octagon"]).toEqual({
    shape: { kind: "octagon", centerTiles: { x: 0, y: 0 }, flatHalfWidthTiles: 11.5, cornerSumTiles: 16 },
    hazards: [],
  });
});

test("the four enemies have no health and never hurt or block the player", () => {
  const bodies = [
    [SHUNTER, { shape: "beveled-octagon", widthTiles: 1.8, heightTiles: 1.8 }],
    [SIGNAL, { shape: "beveled-octagon", widthTiles: 0.8, heightTiles: 0.8 }],
    [WAGON, { shape: "beveled-octagon", widthTiles: 1, heightTiles: 1 }],
    [POST, { shape: "rectangle", widthTiles: 3e-13, heightTiles: 3e-13 }],
  ] as const;
  for (const [archetype, body] of bodies) {
    expect(archetype.body).toEqual(body);
    expect(archetype.health).toBeUndefined();
    expect(archetype.contactDamageHp).toBe(0);
    expect(archetype.contactConditions).toEqual([]);
    expect(archetype.contactCooldownSeconds).toBe(1);
    expect(archetype.blocksPlayer).toBe(false);
    expect(archetype.spawnTiles).toEqual({ x: 0, y: 0 });
  }
  expect(POST.drawAs).toBe("hidden");
  for (const archetype of [SHUNTER, SIGNAL, WAGON]) expect(archetype.drawAs).toBeUndefined();
  expect(SIGNAL.phases.flatMap((phase) => [phase, ...(phase.subPhases ?? [])]).flatMap((scope) => scope.attacks)).toEqual([]);
});

test("the Shunter has the sheet's four phases, each ending 60 s of the clock after it began", () => {
  expect(
    SHUNTER.phases.map((phase) => ({
      id: phase.id,
      telegraph: phase.telegraphSeconds,
      colour: phase.telegraphColor,
      strike: phase.strikeClockMultiplier,
    })),
  ).toEqual(SHEET.shunter.map(({ id, telegraph, colour, strike }) => ({ id, telegraph, colour, strike })));
  for (const phase of SHUNTER.phases) {
    expect(phase).toMatchObject({ enterAtHpFraction: 1, exitAfterSeconds: null, exitAfterClockSeconds: 60, invulnerableOnEnterSeconds: 0 });
  }
});

test("phases 2 and 4 make the player Sick, phase 2 hurts on contact, and the others set nothing", () => {
  expect(SHUNTER.phases.map((phase) => phase.playerConditions)).toEqual([undefined, ["sick"], undefined, ["sick"]]);
  expect(SHUNTER.phases.map((phase) => phase.contactDamageHp)).toEqual([undefined, 200, undefined, undefined]);
});

test("phases 1 and 3 travel between three platforms in three sub-phases of 6 s, phases 2 and 4 walk to one point", () => {
  for (const index of [0, 2]) {
    const subs = SHUNTER.phases[index].subPhases!;
    expect(subs.map((sub) => sub.id)).toEqual(SHEET.platforms.map((platform) => platform.id));
    expect(SHUNTER.phases[index].attacks.length).toBeGreaterThan(0);
    subs.forEach((sub, at) => {
      expect(sub).toMatchObject({ durationSeconds: 6, telegraphSeconds: 0, invulnerableOnEnterSeconds: 0, attacks: [] });
      expect(sub.movement).toEqual({
        kind: "move-to-point",
        target: { x: SHEET.platforms[at].x, y: SHEET.platforms[at].y },
        speedTilesPerSecond: 4,
      });
    });
  }
  expect(SHUNTER.phases[1].movement).toEqual({ kind: "move-to-point", target: "arena-center", speedTilesPerSecond: 4 });
  expect(SHUNTER.phases[3].movement).toEqual({ kind: "move-to-point", target: { x: 0, y: -8 }, speedTilesPerSecond: 4 });
  expect(SHUNTER.phases[1].subPhases).toBeNull();
  expect(SHUNTER.phases[3].subPhases).toBeNull();
});

test("the Shunter reaches each platform within 2.4 s, before the first attack of the stop", () => {
  const platforms = SHEET.platforms;
  const hop = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
  // A phase starts wherever the Shunter was: the centre after phase 2, the last platform after phase 1.
  const hops = [
    hop({ x: 0, y: 0 }, platforms[0]),
    hop(platforms[0], platforms[1]),
    hop(platforms[1], platforms[2]),
    hop(platforms[2], platforms[0]),
  ];
  for (const tiles of hops) expect(tiles / 4).toBeLessThan(fixed("turntable").initialDelaySeconds);
  expect(hops[1]).toBeCloseTo(9.5263, 3);
});

const MINION_ROWS = [
  ["the lamp", SIGNAL, SHEET.signal],
  ["a post", POST, SHEET.post],
] as const;

test.each(MINION_ROWS)("%s has the sheet's phases", (_name, archetype, rows) => {
  expect(archetype.phases.map((phase) => ({ id: phase.id, enter: phase.enterAtHpFraction, exit: phase.exitAfterSeconds }))).toEqual(
    rows.map((row) => ({ id: row.id, enter: row.enter, exit: row.exit })),
  );
  for (const phase of archetype.phases) {
    expect(phase.telegraphSeconds).toBe(0);
    expect(phase.invulnerableOnEnterSeconds).toBe(0);
    for (const sub of phase.subPhases ?? []) expect([sub.telegraphSeconds, sub.invulnerableOnEnterSeconds]).toEqual([0, 0]);
  }
});

const walks = (phase: (typeof SIGNAL.phases)[number]) =>
  (phase.subPhases ?? []).map((sub) => ({
    id: sub.id,
    seconds: sub.durationSeconds,
    movement: sub.movement,
  }));
const toPoint = (x: number, y: number, speed: number) => ({ kind: "move-to-point", target: { x, y }, speedTilesPerSecond: speed });

test("the lamp walks a circuit of four 6 s stops in phase 2 and shuttles between two 7.5 s stops in phase 4", () => {
  expect(walks(SIGNAL.phases[0])).toEqual([
    { id: "south", seconds: 6, movement: toPoint(0, 6, 2) },
    { id: "west", seconds: 6, movement: toPoint(-6, 0, 2) },
    { id: "north", seconds: 6, movement: toPoint(0, -6, 2) },
    { id: "east", seconds: 6, movement: toPoint(6, 0, 2) },
  ]);
  expect(walks(SIGNAL.phases[1])).toEqual([
    { id: "east", seconds: 7.5, movement: toPoint(6, 0, 2) },
    { id: "west", seconds: 7.5, movement: toPoint(-6, 0, 2) },
  ]);
  // It arrives with time to rest: the walk from the previous stop (a side of 8.4853 tiles, the shuttle 12) is shorter than the stop.
  for (const phase of SIGNAL.phases.slice(0, 2)) {
    const subs = phase.subPhases ?? [];
    const stops = subs.map((sub) => sub.movement as { target: { x: number; y: number }; speedTilesPerSecond: number });
    subs.forEach((sub, index) => {
      const from = stops[(index + stops.length - 1) % stops.length].target;
      const walkSeconds = Math.hypot(stops[index].target.x - from.x, stops[index].target.y - from.y) / stops[index].speedTilesPerSecond;
      expect(walkSeconds).toBeLessThan(sub.durationSeconds);
    });
  }
});

test("the wagon orbits at radius 9, 15 degrees a second counter-clockwise", () => {
  expect(WAGON.phases).toHaveLength(1);
  expect(WAGON.phases[0]).toMatchObject({ id: "sole", enterAtHpFraction: 1, exitAfterSeconds: null, telegraphSeconds: 0, invulnerableOnEnterSeconds: 0 });
  expect(WAGON.phases[0].movement).toEqual({
    kind: "orbit",
    radiusTiles: 9,
    degreesPerSecond: 15,
    direction: "ccw",
    approachSpeedTilesPerSecond: 5,
  });
});

test("a post runs to its line in 3 s, then slides 4 tiles along it in two 5 s sub-phases", () => {
  expect(POST.phases.map((phase) => phase.movement)).toEqual([
    toPoint(-10.9, -5, 8),
    { kind: "stationary" },
    toPoint(-10.9, 1, 8),
    { kind: "stationary" },
  ]);
  expect(walks(POST.phases[1])).toEqual([
    { id: "south", seconds: 5, movement: toPoint(-10.9, -1, 0.8) },
    { id: "north", seconds: 5, movement: toPoint(-10.9, -5, 0.8) },
  ]);
  expect(walks(POST.phases[3])).toEqual([
    { id: "south", seconds: 5, movement: toPoint(-10.9, 5, 0.8) },
    { id: "north", seconds: 5, movement: toPoint(-10.9, 1, 0.8) },
  ]);
  for (const phase of [POST.phases[0], POST.phases[2]]) expect(phase.attacks).toEqual([]);
});

test("a post reaches its place within the 3 s it waits, from any platform", () => {
  const farthest = Math.max(
    ...SHEET.platforms.flatMap((platform) => [-5, 1].map((y) => Math.hypot(platform.x + 10.9, platform.y - y))),
  );
  expect(farthest).toBeCloseTo(16.1, 1);
  expect(farthest / 8).toBeLessThan(3);
});

test("the lamp's line at y 0 is always inside the band between the two rails", () => {
  const lines = (phase: (typeof POST.phases)[number], runTarget: number) => {
    const ys: number[] = [];
    let y = runTarget;
    for (let seconds = 0; seconds <= 20; seconds += 0.1) {
      const subs = phase.subPhases!;
      const cycle = subs.reduce((sum, sub) => sum + sub.durationSeconds, 0);
      let left = seconds % cycle;
      let at = runTarget;
      for (const sub of subs) {
        const move = sub.movement;
        if (move?.kind !== "move-to-point" || move.target === "arena-center") throw new Error("a rail post walks to a point");
        const step = Math.min(Math.abs(move.target.y - at), move.speedTilesPerSecond * Math.min(left, sub.durationSeconds));
        at += Math.sign(move.target.y - at) * step;
        if (left <= sub.durationSeconds) break;
        left -= sub.durationSeconds;
      }
      y = at;
      ys.push(y);
    }
    return ys;
  };
  const upper = lines(POST.phases[1], -5);
  const lower = lines(POST.phases[3], 1);
  upper.forEach((top, index) => {
    expect(top).toBeLessThan(0);
    expect(lower[index]).toBeGreaterThan(0);
    expect(lower[index] - top).toBeCloseTo(6, 6);
  });
});

test("each phase of the Shunter spawns at most 3 minions at once, on the Shunter, and they leave with the phase", () => {
  for (const phase of SHUNTER.phases)
    expect((phase.spawns ?? []).reduce((sum, spawn) => sum + spawn.count, 0)).toBeLessThanOrEqual(3);
  expect(SHUNTER.phases[0].spawns).toBeNull();
  expect(SHUNTER.phases[2].spawns).toBeNull();
  const point = (orbitPhaseDegrees?: number) => ({
    offsetTiles: { x: 0, y: 0 },
    headingDegrees: 0,
    ...(orbitPhaseDegrees === undefined ? {} : { orbitPhaseDegrees }),
  });
  const spawn = (archetype: string, startPhaseIndex: number, instances: readonly ReturnType<typeof point>[]) => ({
    archetype,
    count: instances.length,
    despawnOnExit: true,
    startPhaseIndex,
    placement: { kind: "offsets-from-owner", instances },
  });
  expect(SHUNTER.phases[1].spawns).toEqual([
    spawn("switchyard-signal", 0, [point()]),
    spawn("switchyard-wagon", 0, [point(0), point(180)]),
  ]);
  expect(SHUNTER.phases[3].spawns).toEqual([
    spawn("switchyard-signal", 1, [point()]),
    spawn("switchyard-post", 0, [point()]),
    spawn("switchyard-post", 2, [point()]),
  ]);
});

const CADENCE = (first: number, every: number, shots = 1, interval = 0.1) => ({
  shotsPerBurst: shots,
  shotIntervalSeconds: interval,
  cooldownAfterLastShotSeconds: every,
  initialDelaySeconds: first,
});
const SPREAD = (shots: number, arc: number, radius: number, aim: object = { aim: "player" }) => ({
  kind: "spread",
  shots,
  arcDegrees: arc,
  emitterRadiusTiles: radius,
  ...aim,
});
const FIXED = (fixedBearingDegrees: number) => ({ aim: "fixed", fixedBearingDegrees });
const RING = (arms: number, radius: number, phase: number, extra: object = {}) => ({
  kind: "ring",
  arms,
  emitterRadiusTiles: radius,
  initialPhaseDegrees: phase,
  clockwiseDegreesPerSecond: 0,
  ...extra,
});
const ORIGINS = (positionsTiles: readonly { x: number; y: number }[], extra: object = {}) => ({
  positionsTiles,
  jitterTiles: 0,
  jitterSteps: 1,
  ...extra,
});
const CRATE_GRID = [-6, -2, 2, 6].flatMap((x) => [-6, -2, 2, 6].map((y) => ({ x, y })));
const BLAST_ORIGINS = [-8, -4, 0, 4, 8].map((x) => ({ x, y: 0 }));
const WALL_ORIGINS = Array.from({ length: 30 }, (_, index) => ({ x: -10.875 + 0.75 * index, y: -11 }));
const without = (...ranges: readonly (readonly [number, number])[]) =>
  WALL_ORIGINS.map((_, index) => index).filter((index) => !ranges.some(([from, to]) => index >= from && index <= to));

test.each([
  ["turntable", "switchyard-turntable", RING(24, 0, 0, { gapSectorsDegrees: [[-37.5, 22.5]] }), CADENCE(2.5, 6)],
  ["marshal-fan", "switchyard-bolt", SPREAD(3, 40, 0.9), CADENCE(1, 2)],
  ["edge-burst", "switchyard-peg", RING(8, 0.4, 22.5), CADENCE(4, 6)],
  ["spurs", "switchyard-spur", RING(6, 0.9, 0, { perBurstAdvanceDegrees: 25 }), CADENCE(2, 1)],
  ["wall", "switchyard-wagon-shot", SPREAD(1, 0, 0, FIXED(90)), CADENCE(5, 8)],
  ["wagon-ring", "switchyard-bolt", RING(6, 0.5, 0, { perBurstAdvanceDegrees: 30 }), CADENCE(3, 3)],
  ["points-left", "switchyard-points-left", SPREAD(3, 30, 0.9), CADENCE(1, 2)],
  ["points-right", "switchyard-points-right", SPREAD(3, 30, 0.9), CADENCE(1, 2)],
  ["pegs", "switchyard-peg", SPREAD(1, 0, 0), CADENCE(0.2, 6, 7, 0.3)],
  ["rail", "switchyard-rail", SPREAD(1, 0, 0, FIXED(0)), CADENCE(0, 0.1)],
  ["freight-blast", "switchyard-crate", SPREAD(1, 0, 0, FIXED(0)), CADENCE(0, 1.5)],
  ["freight-spray", "switchyard-bolt", RING(4, 0, 45), CADENCE(1.2, 1.5)],
] as const)("%s fires %s as the sheet says", (id, projectile, pattern, cadence) => {
  const attack = ATTACKS[id];
  expect(attack.projectile).toBe(projectile);
  expect(attack.tuningSource).toBe("trainer-authored");
  expect(attack.pattern).toEqual(pattern);
  expect(attack.cadence).toEqual(cadence);
});

test("the iris is one of three rings turned 120 degrees apart, each with a five-arm opening", () => {
  const iris = ATTACKS["iris"];
  expect(iris.projectile).toBe("switchyard-iris");
  expect(iris.cadence).toEqual(CADENCE(1, 8));
  expect(iris.pattern).toEqual({
    kind: "one-of",
    patterns: [0, 120, 240].map((phase) =>
      RING(36, 8, phase, { shotHeadingOffsetDegrees: 100.043, gapSectorsDegrees: [[-25, 25]] }),
    ),
  });
});

test("the freight fan's fire rate rises from 10 s, by 0.05 s every second, up to 1.2 s", () => {
  expect(ATTACKS["freight-fan"]).toMatchObject({ projectile: "switchyard-flare", pattern: SPREAD(3, 36, 0.9) });
  expect(ATTACKS["freight-fan"].cadence).toEqual({
    ...CADENCE(0, 2.4),
    cooldownRamp: { startSeconds: 10, shortenSecondsPerSecond: 0.05, maxShortenSeconds: 1.2 },
  });
});

test("origins: the edge burst warns 1.5 s ahead, the wall leaves one of three gaps, the blasts walk the band", () => {
  expect(ATTACKS["edge-burst"].volleyOrigins).toEqual(
    ORIGINS([{ x: 7, y: 7 }, { x: -7, y: 7 }, { x: -7, y: -7 }, { x: 7, y: -7 }], { warningSeconds: 1.5 }),
  );
  expect(ATTACKS["wall"].volleyOrigins).toEqual(
    ORIGINS(WALL_ORIGINS, {
      randomSets: [without([5, 8]), without([13, 16]), without([21, 24])].map((indices) => ({ weight: 1, indices })),
    }),
  );
  for (const id of ["freight-blast", "freight-spray"]) expect(ATTACKS[id].volleyOrigins).toEqual(ORIGINS(BLAST_ORIGINS));
});

test("the crates are marked bombs dropped on a grid of sixteen places, at random, every 0.8 s from 2 s", () => {
  expect(ATTACKS["crates"]).toMatchObject({
    projectile: "switchyard-crate",
    tuningSource: "trainer-authored",
    pattern: SPREAD(1, 0, 0, FIXED(0)),
    marks: { bursts: [[2]], periodSeconds: 0.8 },
    volleyOrigins: ORIGINS(CRATE_GRID, { selection: "random" }),
  });
  expect(ATTACKS["crates"].cadence).toBeUndefined();
  expect(SHUNTER.phases[2].attacks.map((attack) => attack.id)).toEqual(["points-left", "points-right", "pegs", "crates"]);
});

test("the rail is authored on both sliding phases and nowhere else", () => {
  expect(POST.phases.map((phase) => phase.attacks.map((attack) => attack.id))).toEqual([[], ["rail"], [], ["rail"]]);
  expect(POST.phases[1].attacks[0]).toEqual(POST.phases[3].attacks[0]);
});

test("which attack lives where", () => {
  expect(SHUNTER.phases.map((phase) => phase.attacks.map((attack) => attack.id))).toEqual([
    ["turntable", "marshal-fan", "edge-burst"],
    ["iris", "spurs", "wall"],
    ["points-left", "points-right", "pegs", "crates"],
    ["freight-fan", "freight-blast", "freight-spray"],
  ]);
  expect(WAGON.phases[0].attacks.map((attack) => attack.id)).toEqual(["wagon-ring"]);
});

test("every attack of the sheet is authored once and none is left over", () => {
  expect(Object.keys(ATTACKS).sort()).toEqual(
    [
      "turntable", "marshal-fan", "edge-burst", "iris", "spurs", "wall", "wagon-ring", "points-left", "points-right",
      "pegs", "crates", "rail", "freight-fan", "freight-blast", "freight-spray",
    ].sort(),
  );
});

// What the sheet claims about the paths, computed from the data and not copied.

const circuitRadius = (speed: number, degreesPerSecond: number) => speed / ((degreesPerSecond * Math.PI) / 180);
const distance = (point: { x: number; y: number }, centre = { x: 0, y: 0 }) => Math.hypot(point.x - centre.x, point.y - centre.y);

test("the turntable flies 3 tiles out, then circles the platform at radius 3", () => {
  const { legs } = bullet("switchyard-turntable").motion as Extract<ReturnType<typeof bullet>["motion"], { kind: "path" }>;
  const [out, circle] = legs;
  expect(out.seconds * bullet("switchyard-turntable").speedTilesPerSecond).toBe(3);
  expect(circuitRadius(circle.speedTilesPerSecond!, circle.turnRateDegreesPerSecond!)).toBeCloseTo(3, 3);
  for (let age = out.seconds + STEP; age <= out.seconds + circle.seconds; age += 0.25) {
    const pose = pathPoseAtAge(legs, 6, { x: 0, y: 0 }, 0, age);
    expect(distance(pose.positionTiles)).toBeCloseTo(3, 2);
  }
});

/** Arms of a ring left out by its gap sector, counted as the pattern does: an arm inside it, bound included. */
function removedArms(ring: { arms: number; gapSectorsDegrees?: readonly (readonly [number, number])[] }) {
  const [from, to] = ring.gapSectorsDegrees![0];
  const step = 360 / ring.arms;
  return Array.from({ length: ring.arms }, (_, arm) => arm * step).filter((angle) => [angle, angle - 360].some((a) => a >= from && a <= to)).length;
}
const chord = (radius: number, arms: number, steps: number) => 2 * radius * Math.sin((Math.PI * steps) / arms);

test("the turntable's bodies are closer than the player and its opening is at least 2 tiles", () => {
  const ring = ATTACKS["turntable"].pattern as unknown as { arms: number; gapSectorsDegrees: [[number, number]] };
  const width = HIT_WIDTH;
  expect(removedArms(ring)).toBe(4);
  expect(chord(3, ring.arms, 1) - width).toBeLessThan(0);
  expect(chord(3, ring.arms, removedArms(ring) + 1) - width).toBeGreaterThanOrEqual(2);
});

test("the iris spirals from radius 8 to about 1.5 and never grows", () => {
  const iris = ATTACKS["iris"].pattern as unknown as { patterns: { arms: number; emitterRadiusTiles: number; shotHeadingOffsetDegrees: number; gapSectorsDegrees: [[number, number]] }[] };
  const ring = iris.patterns[0];
  const { legs } = bullet("switchyard-iris").motion as Extract<ReturnType<typeof bullet>["motion"], { kind: "path" }>;
  const speed = bullet("switchyard-iris").speedTilesPerSecond;
  const heading = (ring.shotHeadingOffsetDegrees * Math.PI) / 180;
  const radii: number[] = [];
  for (let age = 0; age <= legs[0].seconds + 1e-9; age += STEP)
    radii.push(distance(pathPoseAtAge(legs, speed, { x: ring.emitterRadiusTiles, y: 0 }, heading, age).positionTiles));
  expect(radii[0]).toBeCloseTo(8, 6);
  expect(radii.at(-1)!).toBeGreaterThan(1.4);
  expect(radii.at(-1)!).toBeLessThan(1.6);
  radii.slice(1).forEach((radius, index) => expect(radius).toBeLessThanOrEqual(radii[index] + 1e-9));
});

test("the iris is closed to the 1-tile hit square from radius 5.7 inwards, with an opening of at least 2 tiles to radius 3.5", () => {
  const ring = (ATTACKS["iris"].pattern as unknown as { patterns: { arms: number; gapSectorsDegrees: [[number, number]] }[] }).patterns[0];
  const width = HIT_WIDTH;
  expect(removedArms(ring)).toBe(5);
  for (const radius of [5.7, 3.5, 1.5]) expect(chord(radius, ring.arms, 1) - width).toBeLessThan(0);
  for (const radius of [6, 3.5]) expect(chord(radius, ring.arms, removedArms(ring) + 1) - width).toBeGreaterThanOrEqual(2);
});

// FINDING (one-hitbox change): with 36 arms the gap between neighbouring shots at radius 6 is +0.046 tiles (closed from radius 5.7
// inwards, -0.739 at 1.5), so the iris is not closed at radius 6. See docs/mechanics.md; owner decision pending (retune or accept).
test.fails("the iris is closed to the 1-tile hit square already at radius 6", () => {
  const ring = (ATTACKS["iris"].pattern as unknown as { patterns: { arms: number }[] }).patterns[0];
  expect(chord(6, ring.arms, 1) - HIT_WIDTH).toBeLessThan(0);
});

test("the wall's bodies are closer than the player and each of its three gaps is at least 2 tiles", () => {
  const width = HIT_WIDTH;
  const spacing = 0.75;
  expect(spacing - width).toBeLessThan(0);
  for (const set of ATTACKS["wall"].volleyOrigins!.randomSets!) {
    const left = WALL_ORIGINS.map((_, index) => index).filter((index) => !set.indices.includes(index));
    expect(left).toHaveLength(4);
    expect(left.every((index, at) => at === 0 || index === left[at - 1] + 1)).toBe(true);
    expect((left.length + 1) * spacing - width).toBeGreaterThanOrEqual(2);
  }
});

test("the spurs curve while slowing, then fly straight; the points bend after a delay", () => {
  const spur = bullet("switchyard-spur").motion as Extract<ReturnType<typeof bullet>["motion"], { kind: "path" }>;
  expect(spur.legs[0].endSpeedTilesPerSecond).toBeLessThan(bullet("switchyard-spur").speedTilesPerSecond);
  expect(spur.legs[1].turnRateDegreesPerSecond).toBeUndefined();
  const left = bullet("switchyard-points-left").motion as Extract<ReturnType<typeof bullet>["motion"], { kind: "path" }>;
  const right = bullet("switchyard-points-right").motion as Extract<ReturnType<typeof bullet>["motion"], { kind: "path" }>;
  expect(left.legs[1].turnDegrees).toBe(-right.legs[1].turnDegrees!);
  expect(left.legs[0]).toEqual(right.legs[0]);
});

test("freight-spray starts one crate flight after freight-blast and shares its origins and rhythm", () => {
  const blast = ATTACKS["freight-blast"];
  const spray = ATTACKS["freight-spray"];
  const crate = AUTHORED_PROJECTILES["switchyard-crate"];
  if (crate.type !== "bomb") throw new Error("the crate is a bomb");
  expect(fixed("freight-spray").initialDelaySeconds - fixed("freight-blast").initialDelaySeconds).toBeCloseTo(crate.travelSeconds, 9);
  expect(spray.volleyOrigins).toEqual(blast.volleyOrigins);
  expect(fixed("freight-spray").cooldownAfterLastShotSeconds).toBe(fixed("freight-blast").cooldownAfterLastShotSeconds);
});

test("the crate's flight and the blast's cadence are whole numbers of fixed steps", () => {
  const crate = AUTHORED_PROJECTILES["switchyard-crate"];
  if (crate.type !== "bomb") throw new Error("the crate is a bomb");
  expect(crate.travelSeconds / STEP).toBeCloseTo(72, 9);
  expect(fixed("freight-blast").cooldownAfterLastShotSeconds / STEP).toBeCloseTo(90, 9);
});
