import {
  AUTHORED_ARCHETYPES,
  AUTHORED_ARENAS,
  AUTHORED_ENCOUNTER,
  AUTHORED_PROJECTILES,
  loadOutline,
} from "../data";
import type { AuthoredBody, AuthoredEncounterEntry, AuthoredSpawnPlacementRule } from "../data";
import type { Arena, ArenaShape, Vector2 } from "../../models";
import type {
  EncounterConfig,
  EnemyArchetype,
  ProjectileSpec,
  SpawnRule,
} from "./types";
import { arenaInradiusTiles, constrainBodyToArena } from "../../simulation/geometry";
import { shortestCooldownSeconds } from "./bounds";

// Approved encounter geometry. Authored values live in `../data` and are
// validated at the boundary by `./data`; this module only derives runtime
// configuration from them. Provenance: docs/mechanics.md step 8.2.
/** Resolves an encounter entry's named arena, rejecting an unknown id at load (W05). */
export function resolveArena(entry: AuthoredEncounterEntry): Arena {
  const arena = AUTHORED_ARENAS[entry.arenaId];
  if (!arena) throw new RangeError(`Unknown arena: ${entry.arenaId}`);
  return arena;
}

const ARENA = resolveArena(AUTHORED_ENCOUNTER);
// The debug panel's sliders assume a circular arena (a radial spawn ring and
// a radius-based clamp); the debug-tunable encounter must author one.
if (ARENA.shape.kind !== "circle")
  throw new RangeError("The debug-tunable encounter must use a circular arena");
const ARENA_SHAPE = ARENA.shape;

export const RULES_VERSION = AUTHORED_ENCOUNTER.rulesVersion;
/** The only encounter the debug panel ever tunes (K12); its id in `ENCOUNTER_CONFIGS`. */
export const DEBUG_TUNABLE_ENCOUNTER_ID = "crystal-worm";
export const PRIMARY_ARCHETYPE_ID = AUTHORED_ENCOUNTER.primaryArchetype;

const authoredPrimary = AUTHORED_ARCHETYPES[PRIMARY_ARCHETYPE_ID];
// The debug panel is not phase-aware; it tunes the single phase the shipped
// primary archetype authors.
if (authoredPrimary.phases.length !== 1)
  throw new RangeError("The debug-tunable archetype must author exactly one phase");
const authoredPrimaryPhase = authoredPrimary.phases[0];
// The debug panel tunes exactly one attack; later steps that add a second
// attack to any archetype must not route sliders through this index.
const authoredPrimaryAttack = authoredPrimaryPhase.attacks[0];
if (authoredPrimaryAttack.cadence === undefined || authoredPrimaryAttack.cadence.kind === "probabilistic")
  throw new RangeError("The debug-tunable attack must have a fixed or list cadence");
if (authoredPrimaryAttack.projectile === undefined)
  throw new RangeError("The debug-tunable attack must author a singular projectile");
// The debug panel only ever tunes a ring-kind attack (the shipped Crystal
// Worm spiral); a `spread` attack is additive and not yet debug-tunable.
if (authoredPrimaryAttack.pattern.kind !== "ring")
  throw new RangeError("The debug-tunable attack must use a ring pattern");
const authoredPrimaryPattern = authoredPrimaryAttack.pattern;
// The debug panel only ever tunes a `chase` speed; later archetypes may use
// another movement kind, but the shipped primary never does.
if (authoredPrimaryPhase.movement.kind !== "chase")
  throw new RangeError("The debug-tunable archetype must use chase movement");
const authoredPrimaryMovement = authoredPrimaryPhase.movement;
const AUTHORED_PROJECTILE_ID = authoredPrimaryAttack.projectile;
const authoredProjectile = AUTHORED_PROJECTILES[AUTHORED_PROJECTILE_ID];
// The debug panel only ever tunes the shipped, boomerang-kind shard (G: 19.3
// adds `linear` to the catalog type, but not to any debug-tunable projectile).
if (authoredProjectile.type !== "bullet" || authoredProjectile.motion.kind !== "boomerang")
  throw new RangeError("The debug-tunable projectile must use boomerang motion");
const authoredBoomerangMotion = authoredProjectile.motion;

export function scaleBody(
  vertices: readonly Vector2[],
  width: number,
  height: number,
): readonly Vector2[] {
  const sourceWidth = bodyExtentTiles(vertices, "x");
  const sourceHeight = bodyExtentTiles(vertices, "y");
  if (sourceWidth === width && sourceHeight === height) return vertices;
  return vertices.map((vertex) => ({
    x: (vertex.x / sourceWidth) * width,
    y: (vertex.y / sourceHeight) * height,
  }));
}

/** Span of a body on one axis, in tiles. One definition for all callers. */
export function bodyExtentTiles(
  vertices: readonly Vector2[],
  axis: "x" | "y",
): number {
  return (
    Math.max(...vertices.map((vertex) => vertex[axis])) -
    Math.min(...vertices.map((vertex) => vertex[axis]))
  );
}

export const degreesToRadians = (degrees: number): number =>
  (degrees * Math.PI) / 180;

/**
 * The golden angle (~137.5deg) seeds the per-spawn bearing offset that fans
 * minions out across successive spawn waves (`phases.ts`'s `resolveSpawn`
 * and `simulation.ts`'s `spawnEnemy`), independent of the encounter's own
 * opening-spawn placement rule. `arena-center` (step 40.1) authors no
 * `goldenAngleDegrees` of its own, so this constant - the same 137.5 value
 * every encounter already used - keeps that fan-out unchanged rather than
 * collapsing it to zero.
 */
const GOLDEN_ANGLE_DEGREES = 137.5;

export function authoredGoldenAngleDegrees(
  placement: AuthoredSpawnPlacementRule,
): number {
  return placement.rule === "farthest-from-player"
    ? placement.goldenAngleDegrees
    : GOLDEN_ANGLE_DEGREES;
}

/** Resolves an authored opening-spawn placement rule to its runtime form (step 40.1). */
export function resolveSpawnPlacementRule(
  placement: AuthoredSpawnPlacementRule,
  arenaShape: ArenaShape,
): SpawnRule["placement"] {
  return placement.rule === "farthest-from-player"
    ? {
        rule: "farthest-from-player" as const,
        ringRadiusTiles:
          placement.ringRadiusFraction * arenaInradiusTiles(arenaShape),
      }
    : placement.rule === "arena-offset"
      ? { rule: "arena-offset" as const, offsetTiles: placement.offsetTiles }
      : { rule: "arena-center" as const };
}

export function bodyVertices(body: AuthoredBody): readonly Vector2[] {
  return scaleBody(loadOutline(body.shape), body.widthTiles, body.heightTiles);
}

/**
 * The flat tuning surface. These are the values the debug panel edits and the
 * authored data supplies, and `buildEncounterConfig` is the single mapping from
 * them to a runtime config - used by both the shipped and the debug path, so
 * there is no second builder to drift (G: F2, F3).
 */
export type TuningValues = Readonly<{
  headWidth: number;
  headHeight: number;
  playerWidth: number;
  playerHeight: number;
  enemySpeedTilesPerSecond: number;
  spawnX: number;
  spawnY: number;
  emitterCount: number;
  emitterRadiusTiles: number;
  initialPhaseDegrees: number;
  rotationDegreesPerSecond: number;
  shotsPerEmitter: number;
  shotIntervalSeconds: number;
  cooldownSeconds: number;
  initialCooldownSeconds: number;
  projectileDamageHp: number;
  projectileSpeedTilesPerSecond: number;
  reversalSeconds: number;
  lifetimeSeconds: number;
  projectileWidth: number;
  projectileHeight: number;
  spawnRingFraction: number;
}>;

export const AUTHORED_TUNING: TuningValues = Object.freeze({
  headWidth: authoredPrimary.body.widthTiles,
  headHeight: authoredPrimary.body.heightTiles,
  playerWidth: AUTHORED_ENCOUNTER.player.body.widthTiles,
  playerHeight: AUTHORED_ENCOUNTER.player.body.heightTiles,
  enemySpeedTilesPerSecond: authoredPrimaryMovement.speedTilesPerSecond,
  spawnX: authoredPrimary.spawnTiles.x,
  spawnY: authoredPrimary.spawnTiles.y,
  emitterCount: authoredPrimaryPattern.arms,
  emitterRadiusTiles: authoredPrimaryPattern.emitterRadiusTiles,
  initialPhaseDegrees: authoredPrimaryPattern.initialPhaseDegrees,
  rotationDegreesPerSecond:
    authoredPrimaryPattern.clockwiseDegreesPerSecond,
  shotsPerEmitter: authoredPrimaryAttack.cadence.shotsPerBurst,
  shotIntervalSeconds: authoredPrimaryAttack.cadence.shotIntervalSeconds,
  cooldownSeconds: shortestCooldownSeconds(authoredPrimaryAttack.cadence),
  initialCooldownSeconds: authoredPrimaryAttack.cadence.initialDelaySeconds,
  projectileDamageHp: authoredProjectile.damageHp,
  projectileSpeedTilesPerSecond: authoredProjectile.speedTilesPerSecond,
  reversalSeconds: authoredBoomerangMotion.reversalAgeSeconds,
  lifetimeSeconds: authoredBoomerangMotion.lifetimeSeconds,
  projectileWidth: authoredProjectile.body!.widthTiles,
  projectileHeight: authoredProjectile.body!.heightTiles,
  // The debug-tunable encounter is hardwired to the Crystal Worm, which
  // keeps the approved farthest-from-player rule unchanged (step 40.1).
  spawnRingFraction:
    AUTHORED_ENCOUNTER.spawns.placement.rule === "farthest-from-player"
      ? AUTHORED_ENCOUNTER.spawns.placement.ringRadiusFraction
      : 0,
});

/**
 * The debug panel's "load selected values" preset: the screenshot-selected
 * head, emitter, burst and projectile values only. Deliberately a subset -
 * enemy speed, spawn position and player size are omitted so the preset does
 * not clobber them. Values are projected from AUTHORED_TUNING, so there is
 * still only one copy of each number.
 */
const selectedKeys = [
  "headWidth",
  "headHeight",
  "emitterCount",
  "emitterRadiusTiles",
  "initialPhaseDegrees",
  "rotationDegreesPerSecond",
  "shotsPerEmitter",
  "shotIntervalSeconds",
  "cooldownSeconds",
  "initialCooldownSeconds",
  "projectileDamageHp",
  "projectileSpeedTilesPerSecond",
  "reversalSeconds",
  "lifetimeSeconds",
  "projectileWidth",
  "projectileHeight",
] as const satisfies readonly (keyof TuningValues)[];

export const SELECTED_ENCOUNTER_VALUES: Readonly<
  Pick<TuningValues, (typeof selectedKeys)[number]>
> = Object.freeze(
  Object.fromEntries(
    selectedKeys.map((key) => [key, AUTHORED_TUNING[key]]),
  ) as Pick<TuningValues, (typeof selectedKeys)[number]>,
);

const headOutline = loadOutline(authoredPrimary.body.shape);
const playerOutline = loadOutline(AUTHORED_ENCOUNTER.player.body.shape);
const shardOutline = loadOutline(authoredProjectile.body!.shape);

export type BuildOptions = Readonly<{
  rulesVersion: string;
  /** Copies head size onto the player instead of using its authored size. */
  matchPlayerToHead: boolean;
}>;

export function buildEncounterConfig(
  values: TuningValues,
  options: BuildOptions,
): EncounterConfig {
  const verticesTiles = scaleBody(
    headOutline,
    values.headWidth,
    values.headHeight,
  );
  const archetype: EnemyArchetype = Object.freeze({
    id: PRIMARY_ARCHETYPE_ID,
    // The spawn inputs can reach past the arena wall, so clamp here and keep
    // every config valid by construction.
    spawnTiles: constrainBodyToArena(
      verticesTiles,
      { x: values.spawnX, y: values.spawnY },
      ARENA,
    ),
    verticesTiles,
    ...(authoredPrimary.health ? { health: authoredPrimary.health } : {}),
    contactDamageHp: authoredPrimary.contactDamageHp,
    contactConditions: authoredPrimary.contactConditions,
    contactArmorPiercing: authoredPrimary.contactArmorPiercing,
    contactCooldownSeconds: authoredPrimary.contactCooldownSeconds,
    blocksPlayer: authoredPrimary.blocksPlayer,
    phases: Object.freeze([
      Object.freeze({
        id: authoredPrimaryPhase.id,
        enterAtHpFraction: authoredPrimaryPhase.enterAtHpFraction,
        exitAfterSeconds: authoredPrimaryPhase.exitAfterSeconds,
        telegraphSeconds: authoredPrimaryPhase.telegraphSeconds,
        invulnerableOnEnterSeconds:
          authoredPrimaryPhase.invulnerableOnEnterSeconds,
        telegraphColor: authoredPrimaryPhase.telegraphColor,
        movement: Object.freeze({
          kind: "chase",
          speedTilesPerSecond: values.enemySpeedTilesPerSecond,
        }),
        progression: null,
        subPhases: null,
        spawns: null,
        attacks: Object.freeze([
          Object.freeze({
            id: authoredPrimaryAttack.id,
            projectileId: AUTHORED_PROJECTILE_ID,
            tuningSource: authoredPrimaryAttack.tuningSource,
            pattern: Object.freeze({
              kind: "ring",
              arms: values.emitterCount,
              emitterRadiusTiles: values.emitterRadiusTiles,
              initialPhaseRadians: degreesToRadians(values.initialPhaseDegrees),
              clockwiseDegreesPerSecond: values.rotationDegreesPerSecond,
            }),
            cadence: Object.freeze({
              shotsPerBurst: values.shotsPerEmitter,
              shotIntervalSeconds: values.shotIntervalSeconds,
              cooldownAfterLastShotSeconds: values.cooldownSeconds,
              initialDelaySeconds: values.initialCooldownSeconds,
            }),
          }),
        ]),
      }),
    ]),
  });
  const projectileVerticesTiles = scaleBody(
    shardOutline,
    values.projectileWidth,
    values.projectileHeight,
  );
  const projectile: ProjectileSpec = Object.freeze({
    type: "bullet",
    id: AUTHORED_PROJECTILE_ID,
    damageHp: values.projectileDamageHp,
    speedTilesPerSecond: values.projectileSpeedTilesPerSecond,
    armorPiercing: authoredProjectile.armorPiercing,
    conditions: authoredProjectile.conditions,
    verticesTiles: projectileVerticesTiles,
    appearance: null,
    expiration: authoredProjectile.expiration,
    hitPolicy: authoredProjectile.hitPolicy,
    motion: Object.freeze({
      kind: "boomerang",
      reversalAgeSeconds: values.reversalSeconds,
      lifetimeSeconds: values.lifetimeSeconds,
    }),
  });
  return {
    rulesVersion: options.rulesVersion,
    spawns: {
      archetypeId: AUTHORED_ENCOUNTER.spawns.archetype,
      // The spawn schedule is authored, not tunable (DC-V34-8, plan V34).
      firstSpawnSeconds: AUTHORED_ENCOUNTER.spawns.firstSpawnSeconds,
      everySeconds: AUTHORED_ENCOUNTER.spawns.everySeconds,
      maxConcurrent: AUTHORED_ENCOUNTER.spawns.maxConcurrent,
      goldenAngleRadians: degreesToRadians(
        authoredGoldenAngleDegrees(AUTHORED_ENCOUNTER.spawns.placement),
      ),
      // The debug-tunable encounter is hardwired to the Crystal Worm, which
      // keeps the approved farthest-from-player rule unchanged (step 40.1).
      placement: {
        rule: "farthest-from-player",
        // Clamp like the spawn point above: in the 4.3225-tile arena (plan V35)
        // a large head on a wide ring would otherwise cross the wall.
        ringRadiusTiles: Math.min(
          values.spawnRingFraction * ARENA_SHAPE.radiusTiles,
          ARENA_SHAPE.radiusTiles -
            Math.max(...verticesTiles.map((vertex) => Math.hypot(vertex.x, vertex.y))),
        ),
      },
    },
    maxConcurrentMinions: AUTHORED_ENCOUNTER.maxConcurrentMinions,
    simulation: AUTHORED_ENCOUNTER.simulation,
    arena: ARENA,
    player: {
      spawnTiles: AUTHORED_ENCOUNTER.player.spawnTiles,
      weapon: AUTHORED_ENCOUNTER.player.weapon,
      hitSquareHalfTiles: AUTHORED_ENCOUNTER.player.hitSquareHalfTiles,
      verticesTiles: options.matchPlayerToHead
        ? scaleBody(playerOutline, values.headWidth, values.headHeight)
        : scaleBody(playerOutline, values.playerWidth, values.playerHeight),
    },
    primaryArchetypeId: PRIMARY_ARCHETYPE_ID,
    archetypes: Object.freeze({ [PRIMARY_ARCHETYPE_ID]: archetype }),
    projectiles: Object.freeze({ [AUTHORED_PROJECTILE_ID]: projectile }),
    camera: AUTHORED_ENCOUNTER.camera,
    session: AUTHORED_ENCOUNTER.session,
    presentation: AUTHORED_ENCOUNTER.presentation,
  };
}

export const ENCOUNTER_CONFIG = buildEncounterConfig(AUTHORED_TUNING, {
  rulesVersion: RULES_VERSION,
  // The player uses its own authored size; coupling to the head is a debug
  // override, not the shipped default (G08).
  matchPlayerToHead: false,
});
