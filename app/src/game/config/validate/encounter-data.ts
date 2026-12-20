import { validateBody } from "./body";
import type { AuthoredBody } from "./body";
import type { ConditionKey, Vector2 } from "../../models";
import { validatePermanentConditions } from "./projectile";
import type { SurviveZone } from "../encounter/types";
import {
  finiteNumber,
  zoneMultiplier,
  nonnegativeNumber,
  optionalField,
  positiveNumber,
  readPoint,
  record,
  reject,
  ringRadiusFraction,
  safeCount,
  text,
} from "./primitives";

export type AuthoredSpawns = Readonly<{
  archetype: string;
  firstSpawnSeconds: number;
  /** `null` means the opening spawn is never repeated (K10: a single boss). */
  everySeconds: number | null;
  maxConcurrent: number;
  placement: AuthoredSpawnPlacementRule;
}>;

/** The fields one encounter entry owns: everything else in `encounter.json` is shared (K14). */
export type AuthoredEncounterEntry = Readonly<{
  rulesVersion: string;
  displayName: string;
  primaryArchetype: string;
  arenaId: string;
  /** This encounter's own minion cap; absent means the shared `maxConcurrentMinions`. */
  maxConcurrentMinions?: number;
  /** Where this encounter's player starts; absent means the shared `player.spawnTiles`. */
  playerSpawnTiles?: Vector2;
  /** Conditions the player keeps until death; absent means none. */
  permanentConditions?: readonly ConditionKey[];
  /** Plan V59: speeds the survive clock near a designated enemy. */
  surviveZone?: SurviveZone;
  /** DC-V59-25: the normal fight is cleared when the survive clock reaches it; absent means endless. */
  surviveSeconds?: number;
  spawns: AuthoredSpawns;
  session: Readonly<{
    startCountdownSeconds: number;
    retryCountdownSeconds: number;
    historyLimit: number;
  }>;
}>;

/**
 * Width of the player's weapon hit zone, in tiles, shared by every weapon
 * (D-31-8). Source: placeholder, user approval pending tuning (D-31-10).
 */
export const WEAPON_HIT_ZONE_WIDTH_TILES = 0.5;

/** The player's weapon (plan V31 D-31-8): inline on the player, no weapon table. */
export type AuthoredWeapon = Readonly<{
  /** Weapon kind label; only "sword" is authored (D-31-9). */
  type: string;
  /** Hit zone length from the player centre, in tiles. Placeholder until approved (D-31-10). */
  lengthTiles: number;
  /** Damage dealt to each overlapped enemy, in HP per second. */
  dpsHpPerSecond: number;
}>;

function validateWeapon(value: unknown, path: string): AuthoredWeapon {
  const weapon = record(value, path);
  return Object.freeze({
    type: text(weapon.type, `${path}.type`),
    lengthTiles: positiveNumber(weapon.lengthTiles, `${path}.lengthTiles`),
    dpsHpPerSecond: positiveNumber(
      weapon.dpsHpPerSecond,
      `${path}.dpsHpPerSecond`,
    ),
  });
}

export type AuthoredEncounterData = Readonly<{
  /** Caps phase/sub-phase-driven minions; a phase spawns fewer than its count rather than exceed it. */
  maxConcurrentMinions: number;
  simulation: Readonly<{ fixedStepSeconds: number; maxStepsPerUpdate: number }>;
  player: Readonly<{
    spawnTiles: Vector2;
    /** What the arena walls, blocking enemies and enemy contact touch. Shots use `hitSquareHalfTiles`. */
    body: AuthoredBody;
    /** A shot hits while its centre is less than this far from the player's position on both arena axes. */
    hitSquareHalfTiles: number;
    weapon: AuthoredWeapon;
  }>;
  camera: Readonly<{
    cssPixelsPerTile: number;
    defaultZoom: number;
    minZoom: number;
    maxZoom: number;
    zoomStep: number;
  }>;
  presentation: Readonly<{ lobTelegraphSeconds: number }>;
  defaultEncounter: string;
  encounters: Readonly<Record<string, AuthoredEncounterEntry>>;
}>;

/**
 * The encounter-level opening spawn's placement rule (step 40.1), distinct
 * from `AuthoredSpawnPlacement`'s per-phase minion placements above: this
 * picks where the encounter's own primary enemy first appears.
 * `farthest-from-player` is the approved ring (unchanged); `arena-center`
 * (the Killer Bee Queen, so her phase-3 drill no longer walks in from
 * 16.2 tiles out) must carry neither ring field, so a leftover value can
 * never look meaningful.
 */
export type AuthoredSpawnPlacementRule =
  | Readonly<{
      rule: "farthest-from-player";
      ringRadiusFraction: number;
      goldenAngleDegrees: number;
    }>
  | Readonly<{ rule: "arena-center" }>
  | Readonly<{ rule: "arena-offset"; offsetTiles: Vector2 }>;

function validateSpawnPlacementRule(
  value: unknown,
  path: string,
): AuthoredSpawnPlacementRule {
  const placement = record(value, path);
  if (placement.rule !== "arena-offset" && placement.offsetTiles !== undefined)
    reject(
      `${path}.offsetTiles`,
      'must only be present when rule is "arena-offset"',
    );
  if (placement.rule === "arena-offset") {
    if (placement.ringRadiusFraction !== undefined)
      reject(
        `${path}.ringRadiusFraction`,
        'must not be present when rule is "arena-offset"',
      );
    if (placement.goldenAngleDegrees !== undefined)
      reject(
        `${path}.goldenAngleDegrees`,
        'must not be present when rule is "arena-offset"',
      );
    return Object.freeze({
      rule: "arena-offset",
      offsetTiles: readPoint(placement.offsetTiles, `${path}.offsetTiles`),
    });
  }
  if (placement.rule === "arena-center") {
    if (placement.ringRadiusFraction !== undefined)
      reject(
        `${path}.ringRadiusFraction`,
        'must not be present when rule is "arena-center"',
      );
    if (placement.goldenAngleDegrees !== undefined)
      reject(
        `${path}.goldenAngleDegrees`,
        'must not be present when rule is "arena-center"',
      );
    return Object.freeze({ rule: "arena-center" });
  }
  if (placement.rule === "farthest-from-player") {
    return Object.freeze({
      rule: "farthest-from-player",
      ringRadiusFraction: ringRadiusFraction(
        placement.ringRadiusFraction,
        `${path}.ringRadiusFraction`,
      ),
      goldenAngleDegrees: finiteNumber(
        placement.goldenAngleDegrees,
        `${path}.goldenAngleDegrees`,
      ),
    });
  }
  reject(`${path}.rule`, 'must be "farthest-from-player", "arena-center" or "arena-offset"');
}

function validateSpawns(value: unknown, path: string): AuthoredSpawns {
  const spawns = record(value, path);
  const placement = validateSpawnPlacementRule(
    spawns.placement,
    `${path}.placement`,
  );
  return Object.freeze({
    archetype: text(spawns.archetype, `${path}.archetype`),
    firstSpawnSeconds: nonnegativeNumber(
      spawns.firstSpawnSeconds,
      `${path}.firstSpawnSeconds`,
    ),
    everySeconds:
      spawns.everySeconds === null
        ? null
        : positiveNumber(spawns.everySeconds, `${path}.everySeconds`),
    maxConcurrent: safeCount(spawns.maxConcurrent, `${path}.maxConcurrent`),
    placement,
  });
}

function onlyTrue(value: unknown, path: string): true {
  if (value !== true) reject(path, "must be true when present");
  return true;
}

function validateOuter(value: unknown, path: string, innerRadius: number, innerMultiplier: number): NonNullable<SurviveZone["outer"]> {
  const outer = record(value, path);
  const radiusTiles = positiveNumber(outer.radiusTiles, `${path}.radiusTiles`);
  if (radiusTiles <= innerRadius) reject(`${path}.radiusTiles`, "must exceed the zone's radiusTiles");
  const multiplier = zoneMultiplier(outer.clockMultiplier, `${path}.clockMultiplier`);
  if (multiplier >= innerMultiplier) reject(`${path}.clockMultiplier`, "must be below the zone's clockMultiplier");
  return Object.freeze({ radiusTiles, clockMultiplier: multiplier });
}

function validateSurviveZone(value: unknown, path: string): SurviveZone {
  const zone = record(value, path);
  const chargeSeconds = positiveNumber(zone.chargeSeconds, `${path}.chargeSeconds`);
  const maxChargeSeconds = positiveNumber(zone.maxChargeSeconds, `${path}.maxChargeSeconds`);
  if (maxChargeSeconds < chargeSeconds)
    reject(`${path}.maxChargeSeconds`, "must be at least chargeSeconds");
  const radiusTiles = positiveNumber(zone.radiusTiles, `${path}.radiusTiles`);
  const multiplier = zoneMultiplier(zone.clockMultiplier, `${path}.clockMultiplier`);
  if (zone.sickBlocksHealing !== undefined && zone.healHpPerSecond === undefined)
    reject(`${path}.sickBlocksHealing`, "needs healHpPerSecond");
  return Object.freeze({
    archetype: text(zone.archetype, `${path}.archetype`),
    radiusTiles,
    chargeSeconds,
    maxChargeSeconds,
    clockMultiplier: multiplier,
    ...optionalField(zone, "outer", path, (outer, outerPath) => validateOuter(outer, outerPath, radiusTiles, multiplier)),
    ...optionalField(zone, "healHpPerSecond", path, positiveNumber),
    ...optionalField(zone, "sickBlocksHealing", path, onlyTrue),
    ...optionalField(zone, "curesBleeding", path, onlyTrue),
  });
}

function validateEncounterEntry(
  value: unknown,
  id: string,
): AuthoredEncounterEntry {
  const path = `encounter.encounters.${id}`;
  const data = record(value, path);
  const session = record(data.session, `${path}.session`);
  return Object.freeze({
    rulesVersion: text(data.rulesVersion, `${path}.rulesVersion`),
    displayName: text(data.displayName, `${path}.displayName`),
    primaryArchetype: text(data.primaryArchetype, `${path}.primaryArchetype`),
    arenaId: text(data.arenaId, `${path}.arenaId`),
    ...optionalField(data, "maxConcurrentMinions", path, safeCount),
    ...optionalField(data, "playerSpawnTiles", path, readPoint),
    ...optionalField(data, "permanentConditions", path, validatePermanentConditions),
    ...optionalField(data, "surviveZone", path, validateSurviveZone),
    ...optionalField(data, "surviveSeconds", path, positiveNumber),
    spawns: validateSpawns(data.spawns, `${path}.spawns`),
    session: Object.freeze({
      startCountdownSeconds: nonnegativeNumber(
        session.startCountdownSeconds,
        `${path}.session.startCountdownSeconds`,
      ),
      retryCountdownSeconds: nonnegativeNumber(
        session.retryCountdownSeconds,
        `${path}.session.retryCountdownSeconds`,
      ),
      historyLimit: safeCount(
        session.historyLimit,
        `${path}.session.historyLimit`,
      ),
    }),
  });
}

export function validateEncounterData(value: unknown): AuthoredEncounterData {
  const data = record(value, "encounter");
  const simulation = record(data.simulation, "encounter.simulation");
  const player = record(data.player, "encounter.player");
  const camera = record(data.camera, "encounter.camera");
  const presentation = record(data.presentation, "encounter.presentation");
  const minZoom = positiveNumber(camera.minZoom, "encounter.camera.minZoom");
  const maxZoom = positiveNumber(camera.maxZoom, "encounter.camera.maxZoom");
  const defaultZoom = positiveNumber(
    camera.defaultZoom,
    "encounter.camera.defaultZoom",
  );
  if (minZoom > maxZoom || defaultZoom < minZoom || defaultZoom > maxZoom)
    reject("encounter.camera.defaultZoom", "must be within ordered zoom bounds");
  const encountersRecord = record(data.encounters, "encounter.encounters");
  const encounterIds = Object.keys(encountersRecord);
  if (encounterIds.length === 0)
    reject("encounter.encounters", "must define at least one encounter");
  const encounters = Object.freeze(
    Object.fromEntries(
      encounterIds.map((id) => [
        id,
        validateEncounterEntry(encountersRecord[id], id),
      ]),
    ),
  );
  const defaultEncounter = text(
    data.defaultEncounter,
    "encounter.defaultEncounter",
  );
  if (!encounters[defaultEncounter])
    reject(
      "encounter.defaultEncounter",
      "must name an encounter defined in encounter.encounters",
    );
  return Object.freeze({
    maxConcurrentMinions: safeCount(
      data.maxConcurrentMinions,
      "encounter.maxConcurrentMinions",
    ),
    simulation: Object.freeze({
      fixedStepSeconds:
        1 / safeCount(simulation.fixedStepHz, "encounter.simulation.fixedStepHz"),
      maxStepsPerUpdate: safeCount(
        simulation.maxStepsPerUpdate,
        "encounter.simulation.maxStepsPerUpdate",
      ),
    }),
    player: Object.freeze({
      spawnTiles: readPoint(player.spawnTiles, "encounter.player.spawnTiles"),
      body: validateBody(player.body, "encounter.player.body"),
      hitSquareHalfTiles: positiveNumber(player.hitSquareHalfTiles, "encounter.player.hitSquareHalfTiles"),
      weapon: validateWeapon(player.weapon, "encounter.player.weapon"),
    }),
    camera: Object.freeze({
      cssPixelsPerTile: positiveNumber(
        camera.cssPixelsPerTile,
        "encounter.camera.cssPixelsPerTile",
      ),
      defaultZoom,
      minZoom,
      maxZoom,
      zoomStep: positiveNumber(camera.zoomStep, "encounter.camera.zoomStep"),
    }),
    presentation: Object.freeze({
      lobTelegraphSeconds: positiveNumber(
        presentation.lobTelegraphSeconds,
        "encounter.presentation.lobTelegraphSeconds",
      ),
    }),
    defaultEncounter,
    encounters,
  });
}
