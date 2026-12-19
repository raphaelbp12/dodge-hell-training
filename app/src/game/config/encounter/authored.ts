import {
  AUTHORED_APPEARANCES,
  AUTHORED_ARCHETYPES,
  AUTHORED_ENCOUNTER_DATA,
  AUTHORED_PROJECTILES,
  loadOutline,
} from "../data";
import type {
  AuthoredAppearance,
  AuthoredAppearanceTemplate,
  AuthoredArchetype,
  AuthoredAttack,
  AuthoredBody,
  AuthoredBullet,
  AuthoredPhase,
  AuthoredPhaseSpawn,
  AuthoredProjectile,
  AuthoredSubPhase,
} from "../data";
import type {
  AttackPattern,
  AttackSpec,
  EncounterConfig,
  EnemyArchetype,
  OneOfPattern,
  PhaseSpawnSpec,
  PhaseSpec,
  ProjectileAppearanceSpec,
  ProjectileSpec,
  SubPhaseSpec,
} from "./types";
import {
  ENCOUNTER_CONFIG,
  authoredGoldenAngleDegrees,
  degreesToRadians,
  resolveArena,
  resolveSpawnPlacementRule,
  scaleBody,
} from "./build";
import type { Vector2 } from "../../models";
import { transformBodyParts, transformBodyVertices } from "../../simulation/geometry";

/**
 * Maps an authored attack pattern to its runtime shape (K14/F5): identical
 * field-for-field except `ring`'s phase, authored in degrees like every other
 * authored angle, converted once here to the radians the simulation uses.
 */
function patternFromAuthored(pattern: AuthoredAttack["pattern"]): AttackPattern {
  if (pattern.kind === "one-of")
    return Object.freeze({
      kind: "one-of",
      patterns: Object.freeze(
        pattern.patterns.map(
          (entry) => patternFromAuthored(entry) as Exclude<AttackPattern, OneOfPattern>,
        ),
      ),
    });
  if (pattern.kind !== "ring") return pattern;
  const { initialPhaseDegrees, ...rest } = pattern;
  return Object.freeze({
    ...rest,
    initialPhaseRadians: degreesToRadians(initialPhaseDegrees),
  });
}

export function attackSpecFromAuthored(attack: AuthoredAttack): AttackSpec {
  return Object.freeze({
    id: attack.id,
    projectileId: attack.projectile ?? attack.projectileChoices[0],
    ...(attack.projectileChoices === undefined
      ? {}
      : { projectileChoiceIds: attack.projectileChoices }),
    ...(attack.speedChoicesTilesPerSecond === undefined
      ? {}
      : { speedChoicesTilesPerSecond: attack.speedChoicesTilesPerSecond }),
    tuningSource: attack.tuningSource,
    pattern: patternFromAuthored(attack.pattern),
    ...(attack.marks === undefined
      ? { cadence: attack.cadence }
      : { marks: attack.marks }),
    ...(attack.target === undefined ? {} : { target: attack.target }),
    ...(attack.minimumOwnerDistanceTiles === undefined
      ? {}
      : { minimumOwnerDistanceTiles: attack.minimumOwnerDistanceTiles }),
    ...(attack.volleyOrigins === undefined ? {} : { volleyOrigins: attack.volleyOrigins }),
    ...(attack.playerWithinDegrees === undefined ? {} : { playerWithinDegrees: attack.playerWithinDegrees }),
  });
}

function phaseSpawnFromAuthored(spawn: AuthoredPhaseSpawn): PhaseSpawnSpec {
  return Object.freeze({
    archetypeId: spawn.archetype,
    count: spawn.count,
    despawnOnExit: spawn.despawnOnExit,
    ...(spawn.staysThroughSubPhases === undefined ? {} : { staysThroughSubPhases: spawn.staysThroughSubPhases }),
    startPhaseIndex: spawn.startPhaseIndex,
    placement: spawn.placement,
  });
}

function subPhaseSpecFromAuthored(subPhase: AuthoredSubPhase): SubPhaseSpec {
  return Object.freeze({
    id: subPhase.id,
    durationSeconds: subPhase.durationSeconds,
    telegraphSeconds: subPhase.telegraphSeconds,
    invulnerableOnEnterSeconds: subPhase.invulnerableOnEnterSeconds,
    movement: subPhase.movement,
    attacks: Object.freeze(subPhase.attacks.map(attackSpecFromAuthored)),
    spawns: subPhase.spawns
      ? Object.freeze(subPhase.spawns.map(phaseSpawnFromAuthored))
      : null,
  });
}

function phaseSpecFromAuthored(phase: AuthoredPhase): PhaseSpec {
  return Object.freeze({
    id: phase.id,
    enterAtHpFraction: phase.enterAtHpFraction,
    exitAfterSeconds: phase.exitAfterSeconds,
    ...(phase.exitAfterClockSeconds === undefined ? {} : { exitAfterClockSeconds: phase.exitAfterClockSeconds }),
    ...(phase.strikeClockMultiplier === undefined ? {} : { strikeClockMultiplier: phase.strikeClockMultiplier }),
    ...(phase.playerConditions === undefined ? {} : { playerConditions: phase.playerConditions }),
    ...(phase.exitWhenSpawnsDestroyed === undefined ? {} : { exitWhenSpawnsDestroyed: phase.exitWhenSpawnsDestroyed }),
    ...(phase.restSeconds === undefined ? {} : { restSeconds: phase.restSeconds }),
    telegraphSeconds: phase.telegraphSeconds,
    invulnerableOnEnterSeconds: phase.invulnerableOnEnterSeconds,
    telegraphColor: phase.telegraphColor,
    movement: phase.movement,
    progression: phase.progression,
    attacks: Object.freeze(phase.attacks.map(attackSpecFromAuthored)),
    subPhases: phase.subPhases
      ? Object.freeze(phase.subPhases.map(subPhaseSpecFromAuthored))
      : null,
    spawns: phase.spawns
      ? Object.freeze(phase.spawns.map(phaseSpawnFromAuthored))
      : null,
    ...(phase.contactDamageHp === undefined ? {} : { contactDamageHp: phase.contactDamageHp }),
    ...(phase.contactCooldownSeconds === undefined
      ? {}
      : { contactCooldownSeconds: phase.contactCooldownSeconds }),
  });
}

/**
 * Maps any authored archetype to its runtime shape as authored, with no
 * debug-slider overrides - the generalization the single Crystal Worm debug
 * path (`buildEncounterConfig`, above) never needed until a second, static
 * encounter existed (F5).
 */
export function archetypeFromAuthored(authored: AuthoredArchetype): EnemyArchetype {
  const outline = loadOutline(authored.body.shape);
  return Object.freeze({
    id: authored.id,
    spawnTiles: authored.spawnTiles,
    verticesTiles: scaleBody(
      outline,
      authored.body.widthTiles,
      authored.body.heightTiles,
    ),
    ...(authored.body.offsetYTiles === undefined
      ? {}
      : { bodyOffsetYTiles: authored.body.offsetYTiles }),
    ...(authored.body.ignoresWalls === true ? { ignoresWalls: true as const } : {}),
    ...(authored.health ? { health: authored.health } : {}),
    contactDamageHp: authored.contactDamageHp,
    contactConditions: authored.contactConditions,
    contactArmorPiercing: authored.contactArmorPiercing,
    contactCooldownSeconds: authored.contactCooldownSeconds,
    blocksPlayer: authored.blocksPlayer,
    ...(authored.initialHeadingDegrees === undefined
      ? {}
      : { initialHeadingDegrees: authored.initialHeadingDegrees }),
    ...(authored.spawnWaves === undefined
      ? {}
      : {
          spawnWaves: Object.freeze(
            authored.spawnWaves.map((wave) =>
              Object.freeze({
                archetypeId: wave.archetype,
                firstSpawnSeconds: wave.firstSpawnSeconds,
                everySeconds: wave.everySeconds,
                patterns: wave.patterns,
                maxConcurrent: wave.maxConcurrent,
                ...(wave.patternSelection === undefined
                  ? {}
                  : { patternSelection: wave.patternSelection }),
              }),
            ),
          ),
        }),
    ...(authored.despawnAfterSeconds === undefined
      ? {}
      : { despawnAfterSeconds: authored.despawnAfterSeconds }),
    ...(authored.drawAs === undefined ? {} : { drawAs: authored.drawAs }),
    phases: Object.freeze(authored.phases.map(phaseSpecFromAuthored)),
  });
}

const projectileBombBodyTiles = 0.6;

function boundingRectangleVertices(
  widthTiles: number,
  heightTiles: number,
): readonly Vector2[] {
  const halfWidth = widthTiles / 2;
  const halfHeight = heightTiles / 2;
  return Object.freeze([
    { x: -halfWidth, y: -halfHeight },
    { x: halfWidth, y: -halfHeight },
    { x: halfWidth, y: halfHeight },
    { x: -halfWidth, y: halfHeight },
  ]);
}

function rectanglePart(
  leftTiles: number,
  topTiles: number,
  widthTiles: number,
  heightTiles: number,
): readonly Vector2[] {
  return Object.freeze([
    { x: leftTiles, y: topTiles },
    { x: leftTiles + widthTiles, y: topTiles },
    { x: leftTiles + widthTiles, y: topTiles + heightTiles },
    { x: leftTiles, y: topTiles + heightTiles },
  ]);
}

function appearancePixels(
  template: Extract<AuthoredAppearanceTemplate, { kind: "pixels" }>,
  palette: Readonly<Record<string, string>>,
): readonly (readonly (string | null)[])[] {
  return Object.freeze(
    template.rows.map((row) =>
      Object.freeze(
        [...row].map((character) => (character === "." ? null : palette[character])),
      ),
    ),
  );
}

/**
 * Converts one opaque horizontal run into a collision rectangle. The union of
 * every run is the exact visible silhouette, which is why the same pixel grid
 * drives drawing and collision (P03/P05).
 */
function appearanceParts(
  pixels: readonly (readonly (string | null)[])[],
  pixelsPerTile: number,
  widthPixels: number,
  heightPixels: number,
): readonly (readonly Vector2[])[] {
  const parts: (readonly Vector2[])[] = [];
  pixels.forEach((row, rowIndex) => {
    let runStart = -1;
    for (let column = 0; column <= row.length; column++) {
      const opaque = column < row.length && row[column] !== null;
      if (opaque && runStart < 0) runStart = column;
      if (!opaque && runStart >= 0) {
        const leftTiles = (runStart - widthPixels / 2) / pixelsPerTile;
        const topTiles = (rowIndex - heightPixels / 2) / pixelsPerTile;
        parts.push(
          rectanglePart(
            leftTiles,
            topTiles,
            (column - runStart) / pixelsPerTile,
            1 / pixelsPerTile,
          ),
        );
        runStart = -1;
      }
    }
  });
  return Object.freeze(parts);
}

function appearanceFromAuthored(
  id: string,
  authored: AuthoredAppearance,
  template: AuthoredAppearanceTemplate,
): ProjectileAppearanceSpec {
  // An appearance's tile size is gridPixels / (pixelsPerTile * sourceUpscale):
  // the hive grids are authored as a 4x render, so a sourceUpscale of 4
  // shrinks them back to their measured world size (P37). This is the one
  // place a resolved grid becomes visualWidthTiles/visualHeightTiles/
  // partsTiles, so collision parts always scale by the same divisor as the
  // visual extent.
  const effectivePixelsPerTile = authored.pixelsPerTile * authored.sourceUpscale;
  if (template.kind === "bomb") {
    if (!authored.bodyColor)
      throw new RangeError(`Appearance ${id} is missing its bomb body colour`);
    return Object.freeze({
      id,
      nativeWidthPixels: 0,
      nativeHeightPixels: 0,
      pixels: Object.freeze([]),
      palette: authored.palette,
      pixelsPerTile: effectivePixelsPerTile,
      visualWidthTiles: projectileBombBodyTiles,
      visualHeightTiles: projectileBombBodyTiles,
      partsTiles: Object.freeze([]),
      source: authored.source,
      bomb: Object.freeze({
        frameOuterPixels: template.frameOuterPixels,
        borderPixels: template.borderPixels,
        bodyColor: authored.bodyColor,
      }),
    });
  }
  const pixels = appearancePixels(template, authored.palette);
  return Object.freeze({
    id,
    nativeWidthPixels: template.widthPixels,
    nativeHeightPixels: template.heightPixels,
    pixels,
    palette: authored.palette,
    pixelsPerTile: effectivePixelsPerTile,
    visualWidthTiles: template.widthPixels / effectivePixelsPerTile,
    visualHeightTiles: template.heightPixels / effectivePixelsPerTile,
    partsTiles: appearanceParts(
      pixels,
      effectivePixelsPerTile,
      template.widthPixels,
      template.heightPixels,
    ),
    source: authored.source,
    ...(authored.rotationOffsetDegrees === undefined
      ? {}
      : { rotationOffsetDegrees: authored.rotationOffsetDegrees }),
    ...(authored.rotatesWithHeading === undefined
      ? {}
      : { rotatesWithHeading: authored.rotatesWithHeading }),
    ...(authored.tintCycle === undefined ? {} : { tintCycle: authored.tintCycle }),
    ...(authored.tintChoices === undefined ? {} : { tintChoices: authored.tintChoices }),
    ...(authored.spinDegreesPerSecond === undefined ? {} : { spinDegreesPerSecond: authored.spinDegreesPerSecond }),
  });
}

const STATIC_APPEARANCES: Readonly<Record<string, ProjectileAppearanceSpec>> =
  Object.freeze(
    Object.fromEntries(
      Object.entries(AUTHORED_APPEARANCES.appearances).map(([id, authored]) => {
        const template = AUTHORED_APPEARANCES.templates[authored.templateId];
        if (!template)
          throw new RangeError(`Appearance ${id} names an unknown template`);
        return [id, appearanceFromAuthored(id, authored, template)];
      }),
    ),
  );

/**
 * The resolved sprite-level appearance catalog, exactly the 19 authored
 * entries. Exported for the research tagger, which lists these ids
 * rather than deriving or grouping its own sprite list (plan V8 T20). Nothing
 * under `game/` reads from `research/`; this is a one-way outward view.
 */
export const PROJECTILE_APPEARANCES = STATIC_APPEARANCES;

/** The area of a point shot as a body. It never decides a hit: it keeps the bounding radii true and is drawn when there is no sprite. */
function pointBodyOf({ hitSquareHalfTiles: half, hitCircleRadiusTiles: radius }: AuthoredBullet): AuthoredBody | undefined {
  // For a circle, the square inside it: its corners lie on the circle.
  const side = half !== undefined ? 2 * half : radius !== undefined ? radius * Math.SQRT2 : undefined;
  return side === undefined ? undefined : { shape: "rectangle", widthTiles: side, heightTiles: side };
}

/** Exported so a test can build a shot from authored data it has changed. */
export function projectileFromAuthored(authored: AuthoredProjectile): ProjectileSpec {
  const appearance = authored.appearance
    ? STATIC_APPEARANCES[authored.appearance]
    : null;
  if (authored.appearance && !appearance)
    throw new RangeError(`Unknown projectile appearance: ${authored.appearance}`);
  const pointBody = authored.type === "bullet" ? pointBodyOf(authored) : undefined;
  const body = authored.body ?? (appearance ? undefined : pointBody);
  if (!appearance && !body)
    throw new RangeError(`Projectile ${authored.id} has no body or appearance`);
  if (
    appearance?.rotatesWithHeading === false &&
    !(authored.type === "bullet" && authored.motion.kind === "staged")
  )
    throw new RangeError(
      `Projectile ${authored.id} can hit, so its sprite cannot ignore the heading its hitbox turns with`,
    );

  let verticesTiles: readonly Vector2[];
  let collisionPartsTiles: readonly (readonly Vector2[])[];
  if (appearance && !body) {
    if (appearance.bomb) {
      const bombBody = scaleBody(
        loadOutline("beveled-octagon"),
        projectileBombBodyTiles,
        projectileBombBodyTiles,
      );
      verticesTiles = bombBody;
      collisionPartsTiles = Object.freeze([bombBody]);
    } else {
      verticesTiles = boundingRectangleVertices(
        appearance.visualWidthTiles,
        appearance.visualHeightTiles,
      );
      collisionPartsTiles = appearance.partsTiles;
      // The sprite is drawn turned from the heading by this much, so its hitbox is too.
      if (appearance.rotationOffsetDegrees !== undefined) {
        const offsetRadians = degreesToRadians(appearance.rotationOffsetDegrees);
        verticesTiles = transformBodyVertices(verticesTiles, { x: 0, y: 0 }, offsetRadians);
        collisionPartsTiles = transformBodyParts(collisionPartsTiles, { x: 0, y: 0 }, offsetRadians);
      }
    }
  } else {
    const outline = loadOutline(body!.shape);
    verticesTiles = scaleBody(
      outline,
      body!.widthTiles,
      body!.heightTiles,
    );
    collisionPartsTiles = Object.freeze([verticesTiles]);
  }
  if (pointBody)
    collisionPartsTiles = Object.freeze([scaleBody(loadOutline("rectangle"), pointBody.widthTiles, pointBody.heightTiles)]);

  const common = {
    id: authored.id,
    damageHp: authored.damageHp,
    armorPiercing: authored.armorPiercing,
    conditions: authored.conditions,
    verticesTiles,
    collisionPartsTiles,
    appearance,
    expiration: authored.expiration,
    hitPolicy: authored.hitPolicy,
  };
  if (authored.type === "bomb")
    return Object.freeze({
      ...common,
      type: "bomb",
      rangeTiles: authored.rangeTiles,
      travelSeconds: authored.travelSeconds,
      detonationRadiusTiles: authored.detonationRadiusTiles,
    });
  return Object.freeze({
    ...common,
    type: "bullet",
    speedTilesPerSecond: authored.speedTilesPerSecond,
    motion: authored.motion,
    ...(authored.hitSquareHalfTiles === undefined ? {} : { hitSquareHalfTiles: authored.hitSquareHalfTiles }),
    ...(authored.hitCircleRadiusTiles === undefined ? {} : { hitCircleRadiusTiles: authored.hitCircleRadiusTiles }),
  });
}

/** Every archetype and projectile, converted once and shared by every static (non-debug-tunable) encounter. */
const STATIC_ARCHETYPES: Readonly<Record<string, EnemyArchetype>> =
  Object.freeze(
    Object.fromEntries(
      Object.entries(AUTHORED_ARCHETYPES).map(([id, archetype]) => [
        id,
        archetypeFromAuthored(archetype),
      ]),
    ),
  );
const STATIC_PROJECTILES: Readonly<Record<string, ProjectileSpec>> =
  Object.freeze(
    Object.fromEntries(
      Object.entries(AUTHORED_PROJECTILES).map(([id, projectile]) => [
        id,
        projectileFromAuthored(projectile),
      ]),
    ),
  );

/** Builds a non-debug-tunable encounter's runtime config straight from its authored entry (K14). */
function buildStaticEncounterConfig(
  entryId: string,
): EncounterConfig {
  const entry = AUTHORED_ENCOUNTER_DATA.encounters[entryId];
  const arena = resolveArena(entry);
  return {
    rulesVersion: entry.rulesVersion,
    ...(entry.permanentConditions === undefined
      ? {}
      : { permanentConditions: entry.permanentConditions }),
    ...(entry.surviveZone === undefined ? {} : { surviveZone: entry.surviveZone }),
    ...(entry.surviveSeconds === undefined ? {} : { surviveSeconds: entry.surviveSeconds }),
    spawns: {
      archetypeId: entry.spawns.archetype,
      firstSpawnSeconds: entry.spawns.firstSpawnSeconds,
      everySeconds: entry.spawns.everySeconds,
      maxConcurrent: entry.spawns.maxConcurrent,
      goldenAngleRadians: degreesToRadians(
        authoredGoldenAngleDegrees(entry.spawns.placement),
      ),
      placement: resolveSpawnPlacementRule(entry.spawns.placement, arena.shape),
    },
    maxConcurrentMinions:
      entry.maxConcurrentMinions ?? AUTHORED_ENCOUNTER_DATA.maxConcurrentMinions,
    simulation: AUTHORED_ENCOUNTER_DATA.simulation,
    arena,
    player: {
      spawnTiles: entry.playerSpawnTiles ?? AUTHORED_ENCOUNTER_DATA.player.spawnTiles,
      weapon: AUTHORED_ENCOUNTER_DATA.player.weapon,
      verticesTiles: scaleBody(
        loadOutline(AUTHORED_ENCOUNTER_DATA.player.body.shape),
        AUTHORED_ENCOUNTER_DATA.player.body.widthTiles,
        AUTHORED_ENCOUNTER_DATA.player.body.heightTiles,
      ),
    },
    primaryArchetypeId: entry.primaryArchetype,
    archetypes: STATIC_ARCHETYPES,
    projectiles: STATIC_PROJECTILES,
    camera: AUTHORED_ENCOUNTER_DATA.camera,
    session: entry.session,
    presentation: AUTHORED_ENCOUNTER_DATA.presentation,
  };
}

/** One runtime config per authored encounter (K14); the Crystal Worm keeps its debug-tunable build. */
export const ENCOUNTER_CONFIGS: Readonly<Record<string, EncounterConfig>> =
  Object.freeze(
    Object.fromEntries(
      Object.keys(AUTHORED_ENCOUNTER_DATA.encounters).map((id) => [
        id,
        id === "crystal-worm" ? ENCOUNTER_CONFIG : buildStaticEncounterConfig(id),
      ]),
    ),
  );

export const DEFAULT_ENCOUNTER_ID = AUTHORED_ENCOUNTER_DATA.defaultEncounter;

/** The Home screen's selectable list (K14): one entry per encounter, in authored order. */
export const ENCOUNTER_LIST: readonly Readonly<{
  id: string;
  displayName: string;
}>[] = Object.freeze(
  Object.entries(AUTHORED_ENCOUNTER_DATA.encounters).map(([id, entry]) => ({
    id,
    displayName: entry.displayName,
  })),
);

/** Resolves an encounter id to its runtime config, rejecting an unknown one. */
export function encounterConfigOf(id: string): EncounterConfig {
  const config = ENCOUNTER_CONFIGS[id];
  if (!config) throw new RangeError(`Unknown encounter: ${id}`);
  return config;
}
