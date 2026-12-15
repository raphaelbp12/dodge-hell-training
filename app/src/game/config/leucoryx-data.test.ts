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

// Every value comes from docs/leucoryx-encounter.md v6. Seconds are steps / 60 (sheet section 1).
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

// Sheet section 5: row-major j = -1..3 outer, i = -6..6 inner.
const portalPattern = (phase: number) => {
  const positions: { x: number; y: number }[] = [];
  for (let j = -1; j <= 3; j++)
    for (let i = -6; i <= 6; i++)
      positions.push({ x: 2 * i, y: CYLINDER_HOME.y + 6 * j + 2 * phase });
  return positions;
};
const PORTAL_PATTERNS = [0, 1, 2].map(portalPattern);

test("identity, arena, player, capacity and session match sheet section 2", () => {
  const entry = encounterData.encounters.leucoryx;
  expect(entry.rulesVersion).toBe("leucoryx-paladin-v6");
  expect(entry.displayName).toBe("O3: Leucoryx counter");
  expect(entry.primaryArchetype).toBe("leucoryx-cylinder");
  expect(entry.arenaId).toBe("leucoryx-rectangle");
  expect(entry.playerSpawnTiles).toEqual({ x: -3, y: -0.4375 });
  expect(entry.playerSpawnTiles).toEqual(tiles(1440, 1508));
  expect(entry.maxConcurrentMinions).toBe(236);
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
  expect(CONFIG.rulesVersion).toBe("leucoryx-paladin-v6");
  expect(CONFIG.maxConcurrentMinions).toBe(236);
  expect(CONFIG.surviveSeconds).toBe(60);
  expect(CONFIG.player.spawnTiles).toEqual({ x: -3, y: -0.4375 });
  expect(CONFIG.arena.shape).toMatchObject({
    kind: "rectangle",
    centerTiles: { x: 0, y: 0 },
    halfWidthTiles: 12.5,
    halfHeightTiles: 18,
  });
  expect(CONFIG.arena.hazards).toEqual([]);
  expect(fingerprint.leucoryx.rulesVersion).toBe("leucoryx-paladin-v6");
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
  expect(PORTAL.body).toEqual({ shape: "rectangle", widthTiles: 2, heightTiles: 2 });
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

test("the cylinder's single spawn wave cycles three 65-position portal patterns endlessly at 1 s intervals", () => {
  expect(CYLINDER.spawnWaves).toHaveLength(1);
  const [wave] = CYLINDER.spawnWaves ?? [];
  expect(wave).toMatchObject({
    archetype: "leucoryx-portal",
    firstSpawnSeconds: 1,
    everySeconds: 1,
    maxConcurrent: 195,
    patternSelection: "cycle",
  });
  expect(wave).not.toHaveProperty("maxWaves");
  expect(wave.patterns).toEqual(PORTAL_PATTERNS);
  expect(wave.patterns.map((pattern) => pattern.length)).toEqual([65, 65, 65]);
  for (const [phase, pattern] of PORTAL_PATTERNS.entries()) {
    expect(pattern).toHaveLength(65);
    expect(pattern.map((point) => point.x).slice(0, 13)).toEqual(
      [-12, -10, -8, -6, -4, -2, 0, 2, 4, 6, 8, 10, 12],
    );
    expect([...new Set(pattern.map((point) => point.y))]).toEqual(
      [-1, 0, 1, 2, 3].map((j) => CYLINDER_HOME.y + 6 * j + 2 * phase),
    );
  }
  // Each wave's rows sit 2 tiles south of the previous wave's: the rows sweep south.
  for (const phase of [1, 2])
    expect(PORTAL_PATTERNS[phase].map((point) => point.y)).toEqual(
      PORTAL_PATTERNS[phase - 1].map((point) => point.y + 2),
    );
  // The three phases' rows and the 13 columns sit one 2-tile body apart, so together they
  // cover y -17.5..12.5 wall to wall with no lane a player can stand in forever (v5 had one).
  const rows = [...new Set(PORTAL_PATTERNS.flat().map((point) => point.y))].sort((a, b) => a - b);
  expect(rows).toEqual(Array.from({ length: 15 }, (_, index) => -16.5 + 2 * index));
  expect(PORTAL.body.widthTiles).toBe(2);
  expect(PORTAL.body.heightTiles).toBe(2);
  const runtime = CONFIG.archetypes["leucoryx-cylinder"].spawnWaves?.[0];
  expect(runtime).toMatchObject({
    archetypeId: "leucoryx-portal",
    firstSpawnSeconds: 1,
    everySeconds: 1,
    maxConcurrent: 195,
    patternSelection: "cycle",
  });
  expect(runtime).not.toHaveProperty("maxWaves");
  expect(runtime?.patterns).toEqual(PORTAL_PATTERNS);
  // 65 portals per wave, at most three waves live at once: 195 portals.
  expect(3 * 65).toBe(195);
  expect(16 + 25 + 195).toBe(236);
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
  // The source damaging mask is 128 x 128 px: a 2-tile square, as wide as the column pitch.
  expect(PORTAL.body).toEqual({
    shape: "rectangle",
    widthTiles: 128 / 64,
    heightTiles: 128 / 64,
  });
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
      source: "docs/leucoryx-encounter.md v6",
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
    expect(appearance.source, id).toContain("docs/leucoryx-encounter.md v6");
  }
  expect(AUTHORED_PROJECTILES["leucoryx-tank"].damageHp).toBeCloseTo((5 * 775) / 20, 12);
  expect(AUTHORED_PROJECTILES["leucoryx-gun-bullet"].damageHp).toBeCloseTo((2 * 775) / 20, 12);
});
