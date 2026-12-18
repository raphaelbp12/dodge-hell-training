import { expect, test } from "vitest";
import arenaData from "../data/arena.json";
import encounterData from "../data/encounter.json";
import { AUTHORED_APPEARANCES, AUTHORED_ARCHETYPES, AUTHORED_MONSTER_FILES, AUTHORED_ARENAS, AUTHORED_PROJECTILES, validateAppearances, validateArchetypes, validateArenaMap, loadOutline, validateEncounterData, AUTHORED_ENCOUNTER_DATA } from "./data";
import { rejection } from "./validate/test-support";

test("both authored arenas load with their approved values (W05)", () => {
  expect(AUTHORED_ARENAS["crystal-worm-circle"]).toEqual({
    shape: {
      kind: "circle",
      centerTiles: { x: 0, y: 0 },
      radiusTiles: 4.3225,
    },
    hazards: [],
  });
  const nest = AUTHORED_ARENAS["nest-boss-room"];
  expect(nest.shape).toEqual({
    kind: "octagon",
    centerTiles: { x: 0, y: 0 },
    flatHalfWidthTiles: 9.5,
    cornerSumTiles: 14.25,
  });
  expect(nest.hazards).toEqual([
    { kind: "honey", region: { shape: "diamond", halfDiagonalTiles: 3.5 } },
    {
      kind: "honey",
      region: { shape: "annulus", innerRadiusTiles: 7.5, outerRadiusTiles: 9.5 },
    },
  ]);
});

test("authored data names the offending path when it rejects", () => {
  expect(() =>
    validateArenaMap({
      arenas: {
        a: {
          kind: "circle",
          centerTiles: { x: 0, y: 0 },
          radiusTiles: 0,
          hazards: [],
        },
      },
    }),
  ).toThrow(/radiusTiles/);
  expect(() => loadOutline("missing")).toThrow(/missing/);
});

test("the projectile catalog contains the shipped crystal worm shard", () => {
  expect(AUTHORED_PROJECTILES["crystal-worm-child-shard"]).toBeDefined();
  expect(
    AUTHORED_ARCHETYPES["crystal-worm-child-head"].phases[0].attacks[0]
      .projectile,
  ).toBe("crystal-worm-child-shard");
});

test("the appearance catalog covers 64 families with 43 templates at 9.0 pixels per tile", () => {
  expect(AUTHORED_APPEARANCES.pixelsPerTile).toBe(9.0);
  expect(Object.keys(AUTHORED_APPEARANCES.appearances)).toHaveLength(64);
  expect(Object.keys(AUTHORED_APPEARANCES.templates)).toHaveLength(43);
});

test("sourceUpscale defaults to 1 on every appearance, including the original-sprite hives", () => {
  for (const id of Object.keys(AUTHORED_APPEARANCES.appearances)) {
    expect(AUTHORED_APPEARANCES.appearances[id]!.sourceUpscale).toBe(1);
  }
});

test("every Killer Bee Queen projectile names an appearance, and the Crystal Worm keeps its body", () => {
  const queenIds = Object.keys(AUTHORED_PROJECTILES).filter(
    (id) => id !== "crystal-worm-child-shard" && !id.startsWith("loom-") && !id.startsWith("miasma-") && !id.startsWith("patience-") && !id.startsWith("celestial-") && !id.startsWith("orrery-") && !id.startsWith("umi-") && !id.startsWith("leucoryx-") && !id.startsWith("foundry-"),
  );
  expect(queenIds).toHaveLength(47);
  for (const id of queenIds) {
    expect(AUTHORED_PROJECTILES[id]!.appearance).toBeDefined();
    expect(AUTHORED_PROJECTILES[id]!.body).toBeUndefined();
  }
  expect(AUTHORED_PROJECTILES["crystal-worm-child-shard"]!.appearance).toBeUndefined();
  expect(AUTHORED_PROJECTILES["crystal-worm-child-shard"]!.body).toEqual({
    shape: "shard-hexagon",
    widthTiles: 1.45,
    heightTiles: 0.65,
  });
});

const EXPECTED_APPEARANCE_BY_PROJECTILE: Readonly<Record<string, string>> = {
  "red-stinger-small": "red-stinger-small",
  "red-killer-bee-stinger": "minion-red-stinger-small",
  "red-stinger-large-v1": "red-stinger-large",
  "red-stinger-large-v2": "red-stinger-large",
  "red-stinger-large-v3": "red-stinger-large",
  "beehemoth-red-stinger-large": "minion-red-stinger-large",
  "yellow-stinger-small-v1": "yellow-stinger-small",
  "yellow-stinger-small-v2": "yellow-stinger-small",
  "yellow-killer-bee-stinger": "minion-yellow-stinger-small",
  "yellow-stinger-large": "yellow-stinger-large",
  "beehemoth-yellow-stinger-large": "minion-yellow-stinger-large",
  "blue-stinger-small-v1": "blue-stinger-small",
  "blue-stinger-small-v2": "blue-stinger-small",
  "blue-killer-bee-stinger": "minion-blue-stinger-small",
  "blue-stinger-large": "blue-stinger-large",
  "beehemoth-blue-stinger-large": "minion-blue-stinger-large",
  "red-ball": "red-ball",
  "beehemoth-red-ball": "red-ball",
  "nest-red-ball": "red-ball",
  "yellow-ball-v1": "yellow-ball",
  "yellow-ball-v2": "yellow-ball",
  "nest-yellow-ball": "yellow-ball",
  "blue-ball-v1": "blue-ball",
  "blue-ball-v2": "blue-ball",
  "blue-ball-v3": "blue-ball",
  "nest-blue-ball": "blue-ball",
  "red-glaive-v1": "red-glaive",
  "red-glaive-v2": "red-glaive",
  "yellow-glaive-v1": "yellow-glaive",
  "beehemoth-yellow-glaive": "yellow-glaive",
  "blue-glaive-v1": "blue-glaive",
  "beehemoth-blue-glaive": "blue-glaive",
  "hive-spiral-shot-v1": "hive-spiral-shot",
  "nest-hive-spiral-shot-red": "hive-spiral-shot",
  "hive-range-shot-v1": "hive-range-shot",
  "nest-hive-range-shot-blue": "hive-range-shot",
  "hive-shot-v1": "hive-shot",
  "nest-hive-shot-yellow": "hive-shot",
  "bee-shot": "bee-shot",
  "red-bomb-v1": "red-bomb",
  "red-bomb-v2": "red-bomb",
  "white-bomb-v1": "white-bomb",
  "white-bomb-v2": "white-bomb",
  "white-bomb-v3": "white-bomb",
  "white-bomb-targeted-v61": "white-bomb",
  "red-bomb-unstable-v61": "red-bomb",
  "blue-bomb": "blue-bomb",
};

test.each(Object.entries(EXPECTED_APPEARANCE_BY_PROJECTILE))(
  "%s is linked to the %s appearance",
  (id, appearance) => {
    expect(AUTHORED_PROJECTILES[id]!.appearance).toBe(appearance);
  },
);

test("the appearance loader rejects malformed catalogs", () => {
  const clone = () =>
    JSON.parse(JSON.stringify(AUTHORED_APPEARANCES)) as Record<string, any>;
  const cases: [string, (catalog: Record<string, any>) => void][] = [
    [
      "an unknown template",
      (catalog) => {
        catalog.appearances["red-stinger-small"].template = "missing";
      },
    ],
    [
      "a row with the wrong width",
      (catalog) => {
        catalog.templates["stinger-small"].rows[0] = "AA";
      },
    ],
    [
      "an invalid palette colour",
      (catalog) => {
        catalog.appearances["red-stinger-small"].palette.A = "red";
      },
    ],
    [
      "an empty source",
      (catalog) => {
        catalog.appearances["red-stinger-small"].source = " ";
      },
    ],
    [
      "a missing family",
      (catalog) => {
        delete catalog.appearances["blue-bomb"];
      },
    ],
    [
      "a bomb without its fill colour",
      (catalog) => {
        delete catalog.appearances["red-bomb"].palette.B;
      },
    ],
  ];
  for (const [, mutate] of cases) {
    const catalog = clone();
    mutate(catalog);
    expect(() => validateAppearances(catalog)).toThrow(RangeError);
  }
});

test("the shipped paladin weapon is a sword with 375 HP per second", () => {
  expect(AUTHORED_ENCOUNTER_DATA.player.weapon).toMatchObject({
    type: "sword",
    dpsHpPerSecond: 375,
  });
});

const MONSTER_FILE_TEXT = import.meta.glob("../data/enemies/*.json", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

test("every authored monster has one file named for its id, in canonical text", () => {
  const ids = Object.keys(AUTHORED_MONSTER_FILES);
  expect(ids).toHaveLength(Object.keys(AUTHORED_ARCHETYPES).length);
  expect(Object.keys(MONSTER_FILE_TEXT)).toHaveLength(ids.length);
  for (const id of ids) {
    const text = MONSTER_FILE_TEXT[`../data/enemies/${id}.json`];
    expect(text).toBe(
      `${JSON.stringify(AUTHORED_MONSTER_FILES[id], null, 2)}\n`,
    );
    expect(AUTHORED_ARCHETYPES[id]).toBeDefined();
  }
});

// Survivor-driven tests (plan V22 step 94.2). Each case breaks exactly one field
// of the shipped data and names the exact rejection, so a removed or loosened
// guard cannot hide behind a later, unrelated RangeError.
type Json = Record<string, any>;

const clone = <T>(value: T): T => structuredClone(value) as T;

function encounterWith(edit: (data: Json) => void) {
  const data = clone(encounterData) as Json;
  edit(data);
  return () => validateEncounterData(data);
}

function arenasWith(edit: (nest: Json) => void) {
  const data = clone(arenaData) as Json;
  edit(data.arenas["nest-boss-room"]);
  return () => validateArenaMap(data);
}

// Validated under the Queen's cap of 12; the Miasma and Patience files carry their own larger cap and are checked in miasma-data.test.ts and patience-data.test.ts.
function archetypesWith(edit: (files: Json) => void) {
  const files = clone(AUTHORED_MONSTER_FILES) as Json;
  for (const id of Object.keys(files)) if (id.startsWith("miasma-") || id.startsWith("patience-") || id.startsWith("celestial-") || id.startsWith("orrery-") || id.startsWith("leucoryx-")) delete files[id];
  edit(files);
  return () =>
    validateArchetypes({ archetypes: files }, new Set(Object.keys(AUTHORED_PROJECTILES)), 12);
}

const NEST = "enemies.archetypes.killer-bee-nest-red";

const QUEEN = "enemies.archetypes.killer-bee-queen";

test.each([
  [
    "a default zoom above the maximum",
    encounterWith((d) => (d.camera.defaultZoom = d.camera.maxZoom + 0.5)),
    rejection("encounter.camera.defaultZoom", "must be within ordered zoom bounds"),
  ],
  [
    "a default zoom below the minimum",
    encounterWith((d) => (d.camera.defaultZoom = d.camera.minZoom / 2)),
    rejection("encounter.camera.defaultZoom", "must be within ordered zoom bounds"),
  ],
  [
    "no encounters",
    encounterWith((d) => (d.encounters = {})),
    rejection("encounter.encounters", "must define at least one encounter"),
  ],
  [
    "an unknown default encounter",
    encounterWith((d) => (d.defaultEncounter = "no-such-encounter")),
    rejection("encounter.defaultEncounter", "must name an encounter defined in encounter.encounters"),
  ],
  [
    "a spawn ring on the arena wall",
    encounterWith((d) => (d.encounters["crystal-worm"].spawns.placement.ringRadiusFraction = 1)),
    rejection("encounter.encounters.crystal-worm.spawns.placement.ringRadiusFraction", "must be inside the arena, below 1"),
  ],
  [
    "a non-object arena map",
    () => validateArenaMap({ arenas: [] }),
    rejection("arena.arenas", "must be an object of named arenas"),
  ],
  [
    "a non-object arena",
    () => validateArenaMap({ arenas: { x: 3 } }),
    rejection("arena.arenas.x", "must be an object"),
  ],
  [
    "an unknown arena kind",
    arenasWith((nest) => (nest.kind = "hexagon")),
    rejection("arena.arenas.nest-boss-room.kind", 'must be "circle", "octagon", "square" or "rectangle"'),
  ],
  [
    "a zero-width octagon",
    arenasWith((nest) => (nest.flatHalfWidthTiles = 0)),
    rejection("arena.arenas.nest-boss-room.flatHalfWidthTiles", "must be a positive number of tiles"),
  ],
  [
    "hazards that are not an array",
    arenasWith((nest) => (nest.hazards = {})),
    rejection("arena.arenas.nest-boss-room.hazards", "must be an array of hazards"),
  ],
  [
    "a hazard that is not honey",
    arenasWith((nest) => (nest.hazards[0].kind = "lava")),
    rejection("arena.arenas.nest-boss-room.hazards[0].kind", 'must be "honey"'),
  ],
  [
    "an unknown hazard region shape",
    arenasWith((nest) => (nest.hazards[0].region.shape = "square")),
    rejection("arena.arenas.nest-boss-room.hazards[0].region.shape", 'must be "diamond" or "annulus"'),
  ],
  [
    "a negative annulus inner radius",
    arenasWith((nest) => (nest.hazards[1].region.innerRadiusTiles = -1)),
    rejection("arena.arenas.nest-boss-room.hazards[1].region.innerRadiusTiles", "must be nonnegative"),
  ],
  [
    // Corner-limited octagon: its inradius is cornerSum / sqrt 2 = 8.49 tiles,
    // below the 9.5-tile flats, so a 9-tile annulus leaves the floor.
    "an annulus wider than a corner-limited octagon's inradius",
    arenasWith((nest) => {
      nest.cornerSumTiles = 12;
      nest.hazards[1].region.outerRadiusTiles = 9;
    }),
    rejection("arena.arenas.nest-boss-room.hazards[1].region.outerRadiusTiles", "must not exceed the arena's own inradius"),
  ],
  [
    "more spawned minions than the encounter allows",
    archetypesWith((f) => (f["killer-bee-nest-red"].phases[0].spawns[0].count = 13)),
    rejection(`${NEST}.phases[0].spawns[0].count`, "must not exceed encounter.maxConcurrentMinions"),
  ],
  [
    "an unknown spawn placement",
    archetypesWith((f) => (f["killer-bee-nest-red"].phases[0].spawns[0].placement.kind = "corner")),
    rejection(`${NEST}.phases[0].spawns[0].placement.kind`, 'must be "ring-around-owner" or "arena-ring"'),
  ],
  [
    "an arena-ring spawn on the wall",
    archetypesWith((f) => (f["killer-bee-nest-red"].phases[0].spawns[0].placement = { kind: "arena-ring", ringRadiusFraction: 1 })),
    rejection(`${NEST}.phases[0].spawns[0].placement.ringRadiusFraction`, "must be inside the arena, below 1"),
  ],
  [
    "an empty offsets list",
    archetypesWith((f) => { f["killer-bee-nest-red"].phases[0].spawns[0].placement = { kind: "offsets-from-owner", instances: [] }; }),
    rejection(`${NEST}.phases[0].spawns[0].placement.instances`, "must be a non-empty array"),
  ],
  [
    "a non-finite offset",
    archetypesWith((f) => { f["killer-bee-nest-red"].phases[0].spawns[0].placement = { kind: "offsets-from-owner", instances: [{ offsetTiles: { x: null, y: 0 } }] }; f["killer-bee-nest-red"].phases[0].spawns[0].count = 1; }),
    rejection(`${NEST}.phases[0].spawns[0].placement.instances[0].offsetTiles.x`, "must be a finite number"),
  ],
  [
    "a non-finite heading",
    archetypesWith((f) => { f["killer-bee-nest-red"].phases[0].spawns[0].placement = { kind: "offsets-from-owner", instances: [{ offsetTiles: { x: 1, y: 0 }, headingDegrees: "up" }] }; f["killer-bee-nest-red"].phases[0].spawns[0].count = 1; }),
    rejection(`${NEST}.phases[0].spawns[0].placement.instances[0].headingDegrees`, "must be a finite number"),
  ],
  [
    "an offsets count that differs from its instances",
    archetypesWith((f) => { f["killer-bee-nest-red"].phases[0].spawns[0].placement = { kind: "offsets-from-owner", instances: [{ offsetTiles: { x: 1, y: 0 } }] }; f["killer-bee-nest-red"].phases[0].spawns[0].count = 2; }),
    rejection(`${NEST}.phases[0].spawns[0].count`, "must equal the number of placement instances"),
  ],
  [
    "spawns that are not an array",
    archetypesWith((f) => (f["killer-bee-nest-red"].phases[0].spawns = {})),
    rejection(`${NEST}.phases[0].spawns`, "must be an array of spawns"),
  ],
  [
    "an empty spawn list",
    archetypesWith((f) => (f["killer-bee-nest-red"].phases[0].spawns = [])),
    rejection(`${NEST}.phases[0].spawns`, "must define at least one spawn"),
  ],
  [
    "a spawn of an unknown archetype",
    archetypesWith((f) => (f["killer-bee-nest-red"].phases[0].spawns[0].archetype = "no-such-bee")),
    rejection(`${NEST}.phases[0].spawns`, "archetype must name an archetype defined in game/data/enemies/"),
  ],
  [
    "a spawn starting past the spawned archetype's phases",
    archetypesWith((f) => (f["killer-bee-nest-red"].phases[0].spawns[0].startPhaseIndex = 5)),
    rejection(`${NEST}.phases[0].spawns`, "startPhaseIndex must be within the spawned archetype's phase count"),
  ],
  [
    "phase attacks that are not an array",
    archetypesWith((f) => (f["killer-bee-queen"].phases[0].attacks = {})),
    rejection(`${QUEEN}.phases[0].attacks`, "must be an array of attacks"),
  ],
  [
    "a phase entering above full health",
    archetypesWith((f) => (f["killer-bee-queen"].phases[0].enterAtHpFraction = 1.5)),
    rejection(`${QUEEN}.phases[0].enterAtHpFraction`, "must be in the range (0, 1]"),
  ],
  [
    "a phase entering at zero health",
    archetypesWith((f) => (f["killer-bee-queen"].phases[1].enterAtHpFraction = 0)),
    rejection(`${QUEEN}.phases[1].enterAtHpFraction`, "must be in the range (0, 1]"),
  ],
  [
    "phases that are not an array",
    archetypesWith((f) => (f["killer-bee-queen"].phases = {})),
    rejection(`${QUEEN}.phases`, "must be an array of phases"),
  ],
  [
    "sub-phases that are not an array",
    archetypesWith((f) => (f["killer-bee-queen"].phases[0].subPhases = {})),
    rejection(`${QUEEN}.phases[0].subPhases`, "must be an array of sub-phases"),
  ],
  [
    "an empty sub-phase list",
    archetypesWith((f) => (f["killer-bee-queen"].phases[0].subPhases = [])),
    rejection(`${QUEEN}.phases[0].subPhases`, "must define at least one sub-phase"),
  ],
  [
    "sub-phase attacks that are not an array",
    archetypesWith((f) => {
      f["killer-bee-queen"].phases[0].subPhases = [
        {
          id: "sub",
          durationSeconds: 1,
          telegraphSeconds: 0,
          invulnerableOnEnterSeconds: 0,
          movement: null,
          attacks: {},
          spawns: null,
        },
      ];
    }),
    rejection(`${QUEEN}.phases[0].subPhases[0].attacks`, "must be an array of attacks"),
  ],
  [
    "no archetypes",
    () => validateArchetypes({ archetypes: {} }, new Set(), 12),
    rejection("enemies.archetypes", "must define at least one archetype"),
  ],
] as const)("rejects %s with its exact message", (_name, load, message) => {
  expect(load).toThrow(message);
});
