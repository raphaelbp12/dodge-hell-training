import { expect, test } from "vitest";
import {
  AUTHORED_APPEARANCES,
  AUTHORED_ARCHETYPES,
  AUTHORED_PROJECTILES,
  type AuthoredAttack,
} from "./data";
import { encounterConfigOf } from "./encounter";
import { PLAYLISTS } from "./playlists";
import arenaData from "../data/arena.json";
import difficultiesData from "../data/difficulties.json";
import encounterData from "../data/encounter.json";
import fingerprint from "./rules-fingerprint.json";

// Every value comes from docs/leucoryx-encounter.md v7. Seconds are steps / 60 (sheet section 1).
// Raw pixel positions use the playable floor rectangle x 832..2432, y 384..2688, centre (1632, 1536), 64 px per tile.
const sec = (steps: number) => steps / 60;
const tiles = (rawX: number, rawY: number) => ({
  x: (rawX - 1632) / 64,
  y: (rawY - 1536) / 64,
});
const CONFIG = encounterConfigOf("leucoryx");
const CYLINDER_HOME = { x: 0, y: -10.5 };
const CYLINDER = AUTHORED_ARCHETYPES["leucoryx-cylinder"];
const GUN = AUTHORED_ARCHETYPES["leucoryx-gun"];
const COLUMN = AUTHORED_ARCHETYPES["leucoryx-tank-column"];
const PORTAL = AUTHORED_ARCHETYPES["leucoryx-portal"];
const attacksOf = (archetype: typeof GUN) =>
  archetype.phases[0].attacks as readonly AuthoredAttack[];

// Sheet section 3: raw gun positions and headings in table order.
const RAW_GUNS = [
  [864, 832, 0],
  [864, 704, 0],
  [864, 576, 0],
  [864, 448, 0],
  [2400, 896, 180],
  [2400, 768, 180],
  [2400, 640, 180],
  [2400, 512, 180],
  [864, 2560, 0],
  [864, 2432, 0],
  [864, 2304, 0],
  [864, 2176, 0],
  [2400, 2624, 180],
  [2400, 2496, 180],
  [2400, 2368, 180],
  [2400, 2240, 180],
] as const;
const GUNS = RAW_GUNS.map(([rawX, rawY, heading]) => {
  const arena = tiles(rawX, rawY);
  return {
    arena,
    offsetTiles: {
      x: arena.x - CYLINDER_HOME.x,
      y: arena.y - CYLINDER_HOME.y,
    },
    headingDegrees: heading,
  };
});

// Sheet section 5: three 25-bit tank templates, indexed i + 12 for i = -12..12.
const TANK_TEMPLATES = [
  "1 1 1 1 1 1 0 0 1 1 1 0 0 0 1 1 1 0 0 1 1 1 1 1 1",
  "1 1 0 0 0 0 0 1 1 1 1 1 1 1 1 1 1 1 0 0 0 0 0 1 1",
  "0 0 0 1 1 1 1 1 0 0 1 1 1 1 1 0 0 1 1 1 1 1 0 0 0",
].map((row) => row.split(" ").map(Number));
const columnTemplates = (index: number) =>
  TANK_TEMPLATES.flatMap((template, templateIndex) =>
    template[index] === 1 ? [templateIndex] : [],
  );

// Sheet section 5 (v7): a 17 x 24 grid, columns x = -11.76 + 1.47i (two decimals as authored;
// `+ 0` turns -0 into 0), rows y = -17.25 + 1.5k; phase p takes rows k mod 3 = p, row-major.
const PORTAL_COLUMNS = Array.from({ length: 17 }, (_, i) => Number((-11.76 + 1.47 * i).toFixed(2)) + 0);
const PORTAL_ROWS = Array.from({ length: 24 }, (_, k) => -17.25 + 1.5 * k);
const portalPattern = (phase: number) =>
  PORTAL_ROWS.filter((_, k) => k % 3 === phase).flatMap((y) => PORTAL_COLUMNS.map((x) => ({ x, y })));
const PORTAL_PATTERNS = [0, 1, 2].map(portalPattern);

test("identity, arena, player, capacity and session match sheet section 2", () => {
  const entry = encounterData.encounters.leucoryx;
  expect(entry.rulesVersion).toBe("leucoryx-paladin-v7");
  expect(entry.displayName).toBe("O3: Leucoryx counter");
  expect(entry.primaryArchetype).toBe("leucoryx-cylinder");
  expect(entry.arenaId).toBe("leucoryx-rectangle");
  expect(entry.playerSpawnTiles).toEqual({ x: -3, y: -0.4375 });
  expect(entry.playerSpawnTiles).toEqual(tiles(1440, 1508));
  expect(entry.maxConcurrentMinions).toBe(449);
  expect(entry.surviveSeconds).toBe(60);
  expect(entry.session).toEqual({
    startCountdownSeconds: 3,
    retryCountdownSeconds: 0,
    historyLimit: 100,
  });
  expect(entry.spawns).toMatchObject({
    archetype: "leucoryx-cylinder",
    firstSpawnSeconds: 0,
    everySeconds: null,
    maxConcurrent: 1,
    placement: { rule: "arena-offset", offsetTiles: CYLINDER_HOME },
  });
  expect(Object.keys(entry).sort()).toEqual(
    [
      "arenaId",
      "displayName",
      "maxConcurrentMinions",
      "playerSpawnTiles",
      "primaryArchetype",
      "rulesVersion",
      "session",
      "spawns",
      "surviveSeconds",
    ].sort(),
  );
  const arena = arenaData.arenas["leucoryx-rectangle" as keyof typeof arenaData.arenas];
  expect(arena).toEqual({
    kind: "rectangle",
    centerTiles: { x: 0, y: 0 },
    halfWidthTiles: 12.5,
    halfHeightTiles: 18,
    hazards: [],
  });
  // The playable floor is 25 x 36 tiles, not the 50 x 50-tile source room.
  expect(12.5 * 2).toBe(25);
  expect(18 * 2).toBe(36);
  expect(CONFIG.rulesVersion).toBe("leucoryx-paladin-v7");
  expect(CONFIG.maxConcurrentMinions).toBe(449);
  expect(CONFIG.surviveSeconds).toBe(60);
  expect(CONFIG.player.spawnTiles).toEqual({ x: -3, y: -0.4375 });
  expect(CONFIG.arena.shape).toMatchObject({
    kind: "rectangle",
    centerTiles: { x: 0, y: 0 },
    halfWidthTiles: 12.5,
    halfHeightTiles: 18,
  });
  expect(CONFIG.arena.hazards).toEqual([]);
  expect(fingerprint.leucoryx.rulesVersion).toBe("leucoryx-paladin-v7");
  // Authored because the validator requires one, but not in any Challenge playlist.
  expect(
    (difficultiesData.encounters as Record<string, unknown>).leucoryx,
  ).toBeDefined();
  for (const playlist of PLAYLISTS)
    expect(
      playlist.entries.some((entry) => entry.encounterId === "leucoryx"),
      playlist.id,
    ).toBe(false);
});

test("the four unkillable, harmless, non-blocking archetypes match sheet sections 2, 3 and 8", () => {
  expect(
    Object.keys(AUTHORED_ARCHETYPES)
      .filter((id) => id.startsWith("leucoryx-"))
      .sort(),
  ).toEqual([
    "leucoryx-cylinder",
    "leucoryx-gun",
    "leucoryx-portal",
    "leucoryx-tank-column",
  ]);
  for (const id of [
    "leucoryx-cylinder",
    "leucoryx-gun",
    "leucoryx-portal",
    "leucoryx-tank-column",
  ]) {
    const archetype = AUTHORED_ARCHETYPES[id];
    expect(archetype.health, id).toBeUndefined();
    expect(archetype.contactDamageHp, id).toBe(0);
    expect(archetype.contactConditions, id).toEqual([]);
    expect(archetype.contactArmorPiercing, id).toBe(false);
    expect(archetype.blocksPlayer, id).toBe(false);
    expect(archetype.phases, id).toHaveLength(
      id === "leucoryx-portal" ? 3 : id === "leucoryx-tank-column" ? 6 : 1,
    );
    for (const phase of archetype.phases)
      expect(phase.movement, id).toEqual({ kind: "stationary" });
  }
  expect(CYLINDER.body).toEqual({
    shape: "beveled-octagon",
    widthTiles: 2,
    heightTiles: 2,
  });
  expect(CYLINDER.drawAs).toBeUndefined();
  expect(CYLINDER.phases[0].attacks).toEqual([]);
  expect(CYLINDER.phases[0].progression).toBeNull();
  expect(CYLINDER.phases[0].exitAfterSeconds).toBeNull();
  expect(GUN.body).toEqual({
    shape: "beveled-octagon",
    widthTiles: 1,
    heightTiles: 1,
  });
  expect(GUN.drawAs).toBeUndefined();
  expect(GUN.despawnAfterSeconds).toBeUndefined();
  expect(COLUMN.body).toEqual({
    shape: "rectangle",
    widthTiles: 3e-13,
    heightTiles: 3e-13,
  });
  expect(COLUMN.drawAs).toBe("hidden");
  expect(COLUMN.despawnAfterSeconds).toBeUndefined();
  expect(COLUMN.phases[0].movement).toEqual({ kind: "stationary" });
  expect(PORTAL.body).toEqual({ shape: "beveled-octagon", widthTiles: 1.35, heightTiles: 1.35 });
  expect(PORTAL.drawAs).toBe("ground-hazard");
  expect(PORTAL.contactCooldownSeconds).toBe(0.5);
  expect(PORTAL.despawnAfterSeconds).toBeCloseTo(sec(132), 12);
});

/** The cylinder's tank column spawn instances in spawn order, with the phase each starts in. */
function spawnedTankColumns() {
  const spawns = CYLINDER.phases[0].spawns ?? [];
  return spawns
    .filter((spawn) => spawn.archetype === "leucoryx-tank-column")
    .flatMap((spawn) => {
      if (spawn.placement.kind !== "offsets-from-owner") throw new Error("offsets expected");
      expect(spawn.count).toBe(spawn.placement.instances.length);
      return spawn.placement.instances.map((instance) => ({
        instance,
        startPhaseIndex: spawn.startPhaseIndex,
      }));
    });
}

test("the cylinder spawns 16 guns at the exact arena offsets and headings, then 25 tank columns at (i, 0)", () => {
  const spawns = CYLINDER.phases[0].spawns ?? [];
  const [gunSpawn, ...columnSpawns] = spawns;
  expect([gunSpawn.archetype, gunSpawn.count, gunSpawn.startPhaseIndex, gunSpawn.despawnOnExit]).toEqual([
    "leucoryx-gun",
    16,
    0,
    false,
  ]);
  if (gunSpawn.placement.kind !== "offsets-from-owner") throw new Error("offsets expected");
  expect(gunSpawn.placement.instances).toHaveLength(16);
  expect(gunSpawn.placement.instances).toEqual(
    GUNS.map(({ offsetTiles, headingDegrees }) => ({ offsetTiles, headingDegrees })),
  );
  expect(GUNS[0].offsetTiles).toEqual({ x: -12, y: -0.5 });
  expect(GUNS[4].offsetTiles).toEqual({ x: 12, y: 0.5 });
  expect(GUNS[12].offsetTiles).toEqual({ x: 12, y: 27.5 });
  for (const spawn of columnSpawns) {
    expect(spawn.archetype).toBe("leucoryx-tank-column");
    expect(spawn.despawnOnExit).toBe(false);
    expect(spawn.startPhaseIndex).toBeGreaterThanOrEqual(0);
    expect(spawn.startPhaseIndex).toBeLessThan(COLUMN.phases.length);
  }
  const columns = spawnedTankColumns();
  expect(columns).toHaveLength(25);
  expect(columns.map(({ instance }) => instance.offsetTiles)).toEqual(
    Array.from({ length: 25 }, (_, index) => ({ x: index - 12, y: 0 })),
  );
  // Every gun offset is arena position minus the cylinder at (0, -10.5).
  for (const gun of GUNS) {
    expect(CYLINDER_HOME.x + gun.offsetTiles.x).toBe(gun.arena.x);
    expect(CYLINDER_HOME.y + gun.offsetTiles.y).toBe(gun.arena.y);
  }
});

test("the cylinder's single spawn wave cycles three 136-position sweeping row patterns endlessly at 1 s intervals", () => {
  expect(CYLINDER.spawnWaves).toHaveLength(1);
  const [wave] = CYLINDER.spawnWaves ?? [];
  expect(wave).toMatchObject({
    archetype: "leucoryx-portal",
    firstSpawnSeconds: 1,
    everySeconds: 1,
    maxConcurrent: 408,
    patternSelection: "cycle",
  });
  expect(wave).not.toHaveProperty("maxWaves");
  expect(wave.patterns).toEqual(PORTAL_PATTERNS);
  expect(wave.patterns.map((pattern) => pattern.length)).toEqual([136, 136, 136]);
  expect(PORTAL_COLUMNS.slice(0, 3)).toEqual([-11.76, -10.29, -8.82]);
  expect(PORTAL_COLUMNS[8]).toBe(0);
  // Each wave's rows sit 1.5 tiles south of the previous wave's: the rows sweep south.
  for (const phase of [1, 2])
    expect(PORTAL_PATTERNS[phase].map((point) => point.y)).toEqual(
      PORTAL_PATTERNS[phase - 1].map((point) => point.y + 1.5),
    );
  // Circular portals that never overlap, drawn or hit-tested, and stay inside the walls
  // unclamped: the 1.35-tile beveled octagon fits the 1.47 x 1.5 pitch, and so does the
  // equal-area circle it is drawn as (the outline's area is 0.92 of its box).
  const width = PORTAL.body.widthTiles;
  expect(PORTAL.body).toEqual({ shape: "beveled-octagon", widthTiles: 1.35, heightTiles: 1.35 });
  const drawnDiameter = 2 * Math.sqrt((0.92 * width ** 2) / Math.PI);
  expect(drawnDiameter).toBeLessThan(1.47);
  expect(width).toBeLessThan(1.47);
  expect(Math.max(...PORTAL_COLUMNS) + width / 2).toBeLessThan(12.5);
  expect(Math.max(...PORTAL_ROWS) + width / 2).toBeLessThan(18);
  const runtime = CONFIG.archetypes["leucoryx-cylinder"].spawnWaves?.[0];
  expect(runtime).toMatchObject({
    archetypeId: "leucoryx-portal",
    firstSpawnSeconds: 1,
    everySeconds: 1,
    maxConcurrent: 408,
    patternSelection: "cycle",
  });
  expect(runtime).not.toHaveProperty("maxWaves");
  expect(runtime?.patterns).toEqual(PORTAL_PATTERNS);
  // 136 portals per wave, at most three waves live at once: 408 portals.
  expect(3 * 136).toBe(408);
  expect(16 + 25 + 408).toBe(449);
});

const attackDelays = (attacks: readonly AuthoredAttack[]) =>
  attacks
    .map((attack) => (attack.cadence as { initialDelaySeconds: number }).initialDelaySeconds)
    .sort((a, b) => a - b);

test("the tank row attacks are fixed-bearing south single shots on a 3 s cadence, one per template subset", () => {
  expect(COLUMN.phases).toHaveLength(6);
  const subsets: number[][] = [];
  for (const phase of COLUMN.phases) {
    const attacks = phase.attacks as readonly AuthoredAttack[];
    expect(attacks.length).toBeGreaterThan(0);
    const delays = attackDelays(attacks);
    expect(new Set(delays).size).toBe(delays.length);
    subsets.push(delays);
    attacks.forEach((attack, index) => {
      expect(attack.tuningSource).toBe("encounter-sheet");
      expect(attack.projectile).toBe("leucoryx-tank");
      expect(attack.pattern).toEqual({
        kind: "spread",
        shots: 1,
        arcDegrees: 0,
        aim: "fixed",
        fixedBearingDegrees: 90,
        emitterRadiusTiles: 0,
      });
      expect(attack.cadence).toEqual({
        shotsPerBurst: 1,
        shotIntervalSeconds: 0.1,
        cooldownAfterLastShotSeconds: 3,
        initialDelaySeconds: delays[index],
      });
      expect([1, 2, 3]).toContain(delays[index]);
    });
  }
  const expectedSubsets = [
    ...new Set(
      Array.from({ length: 25 }, (_, columnIndex) =>
        JSON.stringify(
          TANK_TEMPLATES.flatMap((template, templateIndex) =>
            template[columnIndex] === 1 ? [templateIndex + 1] : [],
          ),
        ),
      ),
    ),
  ];
  expect(subsets.map((delays) => JSON.stringify(delays)).sort()).toEqual(expectedSubsets.sort());
});

test("each tank column starts in the phase whose attack set is only the templates that select it", () => {
  const columns = spawnedTankColumns();
  expect(columns).toHaveLength(25);
  columns.forEach(({ instance, startPhaseIndex }, index) => {
    const attacks = (COLUMN.phases[startPhaseIndex]?.attacks ?? []) as readonly AuthoredAttack[];
    const expectedDelays = columnTemplates(index).map((templateIndex) => templateIndex + 1);
    expect(instance.offsetTiles, `column ${index - 12}`).toEqual({ x: index - 12, y: 0 });
    expect(attackDelays(attacks), `column ${index - 12}`).toEqual(expectedDelays);
  });
});

test("the gun fires one front shot at step 1 and every 38 steps on a one-shot cadence", () => {
  const attacks = attacksOf(GUN);
  expect(attacks).toHaveLength(1);
  const [shot] = attacks;
  expect(shot.tuningSource).toBe("encounter-sheet");
  expect(shot.projectile).toBe("leucoryx-gun-bullet");
  expect(shot.pattern).toEqual({
    kind: "spread",
    shots: 1,
    arcDegrees: 0,
    aim: "front",
    offsetDegrees: 0,
    emitterRadiusTiles: 0,
  });
  expect(shot.cadence).toEqual({
    shotsPerBurst: 1,
    shotIntervalSeconds: 0.1,
    cooldownAfterLastShotSeconds: sec(38),
    initialDelaySeconds: sec(1),
  });
  expect(GUN.initialHeadingDegrees).toBe(0);
});

test("the portal is idle 85 steps, damaging 10 at 232.5 HP, fading 37, then despawns at 132 steps", () => {
  expect(PORTAL.health).toBeUndefined();
  expect(PORTAL.blocksPlayer).toBe(false);
  expect(PORTAL.contactDamageHp).toBe(0);
  expect(PORTAL.contactConditions).toEqual([]);
  expect(PORTAL.contactArmorPiercing).toBe(false);
  expect(PORTAL.contactCooldownSeconds).toBe(0.5);
  expect(PORTAL.despawnAfterSeconds).toBeCloseTo(sec(132), 12);
  expect(PORTAL.drawAs).toBe("ground-hazard");
  // Circular by owner requirement: drawn as the equal-area circle, sized to the 1.47-tile pitch.
  expect(PORTAL.body).toEqual({ shape: "beveled-octagon", widthTiles: 1.35, heightTiles: 1.35 });
  expect(PORTAL.phases.map((phase) => [phase.id, phase.contactDamageHp])).toEqual([
    ["idle", undefined],
    ["damaging", 232.5],
    ["fading", undefined],
  ]);
  const durations = [85, 10, 37];
  PORTAL.phases.forEach((phase, index) => {
    expect(phase.exitAfterSeconds, phase.id).toBeCloseTo(sec(durations[index]), 12);
  });
  expect(sec(85) + sec(10) + sec(37)).toBeCloseTo(sec(132), 12);
  for (const phase of PORTAL.phases) {
    expect(phase.attacks).toEqual([]);
    expect(phase.movement).toEqual({ kind: "stationary" });
  }
  // The 0.5 s contact cooldown exceeds the 10-step damaging window, so a portal hits at most once.
  expect(PORTAL.contactCooldownSeconds).toBeGreaterThan(sec(10));
});

test("the two projectiles match sheet section 7 and have authored appearances", () => {
  const expected = {
    "leucoryx-tank": {
      damageHp: 193.75,
      speedTilesPerSecond: 5.5,
      rangeTiles: 27.5,
      conditions: [{ key: "paralyzed", seconds: 0.4 }],
    },
    "leucoryx-gun-bullet": {
      damageHp: 77.5,
      speedTilesPerSecond: 8,
      rangeTiles: 40,
      conditions: [],
    },
  };
  for (const [id, value] of Object.entries(expected)) {
    expect(AUTHORED_PROJECTILES[id], id).toMatchObject({
      source: "docs/leucoryx-encounter.md v7",
      damageHp: value.damageHp,
      speedTilesPerSecond: value.speedTilesPerSecond,
      expiration: "lifetime-only",
      hitPolicy: "once-per-shard",
      armorPiercing: false,
      motion: { kind: "linear", rangeTiles: value.rangeTiles },
      appearance: id,
    });
    expect(AUTHORED_PROJECTILES[id].conditions, id).toEqual(value.conditions);
    const appearance = AUTHORED_APPEARANCES.appearances[id];
    expect(appearance, id).toBeDefined();
    expect(appearance.templateId in AUTHORED_APPEARANCES.templates, id).toBe(true);
    expect(appearance.source, id).toContain("docs/leucoryx-encounter.md v7");
  }
  expect(AUTHORED_PROJECTILES["leucoryx-tank"].damageHp).toBeCloseTo((5 * 775) / 20, 12);
  expect(AUTHORED_PROJECTILES["leucoryx-gun-bullet"].damageHp).toBeCloseTo((2 * 775) / 20, 12);
});
