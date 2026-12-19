import type {
  EncounterConfig,
  EnemyArchetype,
  HealthSpec,
  MovementSpec,
  PhaseSpawnSpec,
  PhaseSpec,
  Progression,
  SubPhaseSpec,
} from "./types";
import { PALADIN_DERIVED_STATS, assertNonnegative } from "../stats";
import { TELEGRAPH_COLOR_NAMES } from "../data";
import { arenaInradiusTiles, convexBodyFitsArenaShape, transformBodyVertices } from "../../simulation/geometry";
import {
  assertPositive,
  assertPositiveSafeInteger,
  validateAttackSpec,
  validatePoint,
} from "./validate-attack";
import type { Vector2 } from "../../models";
import { validatePermanentConditions } from "../validate/projectile";
import { clockMultiplier } from "../validate/primitives";
import { drawGroupProblem } from "../validate/attack";

function assertBodyInsideArena(
  vertices: Parameters<typeof transformBodyVertices>[0],
  origin: Vector2,
  shape: Parameters<typeof convexBodyFitsArenaShape>[1],
  message: string,
): void {
  if (!convexBodyFitsArenaShape(transformBodyVertices(vertices, origin), shape))
    throw new RangeError(message);
}

/** The archetypes this encounter can spawn: its primary and timed spawns, plus every phase spawn reached from them. */
function reachableArchetypeIds(config: EncounterConfig): Set<string> {
  const seen = new Set<string>();
  const visit = (id: string) => {
    if (seen.has(id)) return;
    seen.add(id);
    for (const phase of config.archetypes[id]?.phases ?? [])
      for (const spawn of [...(phase.spawns ?? []), ...(phase.subPhases ?? []).flatMap((sub) => sub.spawns ?? [])])
        visit(spawn.archetypeId);
  };
  visit(config.primaryArchetypeId);
  visit(config.spawns.archetypeId);
  return seen;
}

/**
 * The loader checks shared archetypes against the largest minion cap of any
 * encounter; this encounter's own cap may be smaller, and a wave over it would
 * silently lose the last positions of every pattern.
 */
export function validateSpawnWaveCaps(config: EncounterConfig): void {
  for (const id of reachableArchetypeIds(config))
    for (const wave of config.archetypes[id]?.spawnWaves ?? [])
      if (wave.maxConcurrent > config.maxConcurrentMinions)
        throw new RangeError(`${id} spawn wave maxConcurrent must not exceed maxConcurrentMinions`);
}

export function validateEncounterConfig(config: EncounterConfig): void {
  validateSpawnWaveCaps(config);
  if (config.rulesVersion.trim().length === 0)
    throw new RangeError("rulesVersion must not be empty");
  if (config.surviveSeconds !== undefined)
    assertPositive(config.surviveSeconds, "surviveSeconds");
  if (config.surviveZone && !reachableArchetypeIds(config).has(config.surviveZone.archetype))
    throw new RangeError("surviveZone.archetype must name an archetype of the encounter");
  if (config.surviveZone?.healHpPerSecond !== undefined)
    assertPositive(config.surviveZone.healHpPerSecond, "surviveZone.healHpPerSecond");
  if (config.surviveZone?.sickBlocksHealing !== undefined) {
    if (config.surviveZone.sickBlocksHealing !== true)
      throw new RangeError("surviveZone.sickBlocksHealing must be true when present");
    if (config.surviveZone.healHpPerSecond === undefined)
      throw new RangeError("surviveZone.sickBlocksHealing needs surviveZone.healHpPerSecond");
  }
  if (config.surviveZone?.curesBleeding !== undefined && config.surviveZone.curesBleeding !== true)
    throw new RangeError("surviveZone.curesBleeding must be true when present");
  const outer = config.surviveZone?.outer;
  if (outer !== undefined) {
    const { radiusTiles, clockMultiplier: multiplier } = config.surviveZone!;
    assertPositive(outer.radiusTiles, "surviveZone.outer.radiusTiles");
    if (outer.radiusTiles <= radiusTiles)
      throw new RangeError("surviveZone.outer.radiusTiles must exceed the zone's radiusTiles");
    if (!Number.isFinite(outer.clockMultiplier) || outer.clockMultiplier <= 1)
      throw new RangeError("surviveZone.outer.clockMultiplier must be above 1");
    if (outer.clockMultiplier >= multiplier)
      throw new RangeError("surviveZone.outer.clockMultiplier must be below the zone's clockMultiplier");
  }
  const positiveValues = {
    fixedStepSeconds: config.simulation.fixedStepSeconds,
    maxStepsPerUpdate: config.simulation.maxStepsPerUpdate,
    arenaInradiusTiles: arenaInradiusTiles(config.arena.shape),
    cssPixelsPerTile: config.camera.cssPixelsPerTile,
    minZoom: config.camera.minZoom,
    maxZoom: config.camera.maxZoom,
    defaultZoom: config.camera.defaultZoom,
    zoomStep: config.camera.zoomStep,
    historyLimit: config.session.historyLimit,
    lobTelegraphSeconds: config.presentation.lobTelegraphSeconds,
  };
  for (const [name, value] of Object.entries(positiveValues))
    assertPositive(value, name);
  for (const count of [
    config.simulation.maxStepsPerUpdate,
    config.session.historyLimit,
  ]) {
    if (!Number.isSafeInteger(count))
      throw new RangeError("Counts must be safe integers");
  }
  assertNonnegative(
    config.session.startCountdownSeconds,
    "startCountdownSeconds",
  );
  assertNonnegative(
    config.session.retryCountdownSeconds,
    "retryCountdownSeconds",
  );
  if (
    config.camera.minZoom > config.camera.maxZoom ||
    config.camera.defaultZoom < config.camera.minZoom ||
    config.camera.defaultZoom > config.camera.maxZoom
  ) {
    throw new RangeError("Default zoom must be within ordered zoom bounds");
  }
  if (config.permanentConditions !== undefined)
    validatePermanentConditions(config.permanentConditions, "permanentConditions");
  validatePoint(config.arena.shape.centerTiles);
  validatePoint(config.player.spawnTiles);
  assertBodyInsideArena(
    config.player.verticesTiles,
    config.player.spawnTiles,
    config.arena.shape,
    "Entity collision extent must spawn inside the arena",
  );
  const spawns = config.spawns;
  assertNonnegative(spawns.firstSpawnSeconds, "firstSpawnSeconds");
  // `null` means the opening spawn is never repeated (K10: a single boss).
  if (spawns.everySeconds !== null)
    assertPositive(spawns.everySeconds, "spawnEverySeconds");
  assertPositiveSafeInteger(spawns.maxConcurrent, "maxConcurrentEnemies");
  assertPositiveSafeInteger(config.maxConcurrentMinions, "maxConcurrentMinions");
  if (!Number.isFinite(spawns.goldenAngleRadians))
    throw new RangeError("goldenAngleRadians must be finite");
  if (!config.archetypes[spawns.archetypeId])
    throw new RangeError("spawns.archetypeId must name a defined archetype");
  const spawnBody = config.archetypes[spawns.archetypeId].verticesTiles;
  if (spawns.placement.rule === "farthest-from-player") {
    assertPositive(spawns.placement.ringRadiusTiles, "spawnRingRadiusTiles");
    if (spawns.placement.ringRadiusTiles >= arenaInradiusTiles(config.arena.shape))
      throw new RangeError("Spawn ring must lie inside the arena");
    const farthestVertexTiles = Math.max(
      ...spawnBody.map((vertex) => Math.hypot(vertex.x, vertex.y)),
    );
    if (
      spawns.placement.ringRadiusTiles + farthestVertexTiles >
      arenaInradiusTiles(config.arena.shape)
    )
      throw new RangeError("Spawn ring must keep the body inside the arena");
  } else {
    assertBodyInsideArena(
      spawnBody,
      spawns.placement.rule === "arena-offset"
        ? {
            x: config.arena.shape.centerTiles.x + spawns.placement.offsetTiles.x,
            y: config.arena.shape.centerTiles.y + spawns.placement.offsetTiles.y,
          }
        : config.arena.shape.centerTiles,
      config.arena.shape,
      "Arena-centre spawn must keep the body inside the arena",
    );
  }

  const ids = Object.keys(config.archetypes);
  if (ids.length === 0)
    throw new RangeError("At least one enemy archetype is required");
  if (!config.archetypes[config.primaryArchetypeId])
    throw new RangeError("primaryArchetypeId must name a defined archetype");
  for (const id of ids) validateArchetype(config, config.archetypes[id]);
  validateOwnerAimedAttacksAreAttached(config);
}

/** Every attack scope of one archetype: each phase, then its sub-phases. */
function attackScopes(archetype: EnemyArchetype) {
  return archetype.phases.flatMap((phase) => [phase, ...(phase.subPhases ?? [])]);
}

/**
 * Anything derived from an owner (an owner-aimed attack, an owner-distance
 * gate, a square loop's speed) needs an owner, so its archetype must be
 * spawned by some phase or sub-phase spawn; otherwise the derivation could
 * never be resolved (plan V45 step 134.1 rejects it).
 */
function validateOwnerAimedAttacksAreAttached(config: EncounterConfig): void {
  const spawned = new Set(
    Object.values(config.archetypes).flatMap((archetype) =>
      attackScopes(archetype).flatMap((scope) => (scope.spawns ?? []).map((spawn) => spawn.archetypeId)),
    ),
  );
  for (const [id, archetype] of Object.entries(config.archetypes)) {
    if (spawned.has(id)) continue;
    const scopes = attackScopes(archetype);
    if (
      scopes.some((scope) =>
        scope.attacks.some((attack) =>
          (attack.pattern.kind === "one-of" ? attack.pattern.patterns : [attack.pattern]).some(
            (entry) => "aim" in entry && entry.aim === "owner",
          ),
        ),
      )
    )
      throw new RangeError(`Archetype ${id} has an owner-aimed attack but is never spawned by an owner`);
    if (scopes.some((scope) => scope.attacks.some((attack) => attack.minimumOwnerDistanceTiles !== undefined)))
      throw new RangeError(`Archetype ${id} has an owner-distance gate but is never spawned by an owner`);
    if (scopes.some((scope) => scope.movement?.kind === "square-loop"))
      throw new RangeError(`Archetype ${id} has a square-loop movement but is never spawned by an owner`);
  }
}

/**
 * The speed a movement kind travels at, where it moves at all: the field a
 * caller overriding the active movement (the `chaseArenaCenter` debug toggle)
 * needs regardless of which kind the archetype authors.
 */
export function movementSpeedTilesPerSecond(movement: MovementSpec): number {
  switch (movement.kind) {
    case "chase":
    case "move-to-point":
    case "wander":
    case "square-orbit":
    case "waypoint-loop":
      return movement.speedTilesPerSecond;
    case "chase-return-cycle":
      return movement.chaseSpeedTilesPerSecond;
    case "drift-rest-orbit-cycle":
      return movement.driftSpeedTilesPerSecond;
    case "orbit":
      return movement.approachSpeedTilesPerSecond;
    case "stationary":
    case "square-loop":
      // A square-loop speed is resolved per enemy at spawn, never authored.
      return 0;
  }
}

/** Validates one archetype's authored movement kind and its own fields. */
function validateMovementSpec(movement: MovementSpec): void {
  if (movement.kind === "chase" || movement.kind === "move-to-point") {
    // Nonnegative, not strictly positive: the debug panel's chase-speed
    // slider spans down to 0 (G: F3), and only the shipped encounter's own
    // rule (validateShippedEncounter) holds a chase speed below the Paladin's.
    assertNonnegative(movement.speedTilesPerSecond, "speedTilesPerSecond");
    if (movement.kind === "move-to-point") {
      if (movement.target === "arena-center") return;
      if (typeof movement.target !== "object" || movement.target === null)
        throw new RangeError('move-to-point target must be "arena-center" or a point');
      validatePoint(movement.target);
    }
  } else if (movement.kind === "orbit") {
    assertPositive(movement.radiusTiles, "orbitRadiusTiles");
    assertPositive(movement.degreesPerSecond, "orbitDegreesPerSecond");
    assertPositive(
      movement.approachSpeedTilesPerSecond,
      "orbitApproachSpeedTilesPerSecond",
    );
    if (movement.direction !== "cw" && movement.direction !== "ccw")
      throw new RangeError('orbit direction must be "cw" or "ccw"');
    if (movement.startAfterSeconds !== undefined)
      assertNonnegative(movement.startAfterSeconds, "orbitStartAfterSeconds");
    if (
      movement.initialPhaseDegrees !== undefined &&
      !Number.isFinite(movement.initialPhaseDegrees)
    )
      throw new RangeError("orbitInitialPhaseDegrees must be finite");
  } else if (movement.kind === "wander") {
    assertPositive(movement.speedTilesPerSecond, "speedTilesPerSecond");
    assertPositive(movement.retargetSeconds, "retargetSeconds");
    assertPositive(movement.radiusTiles, "wanderRadiusTiles");
  } else if (movement.kind === "square-orbit") {
    assertPositive(movement.speedTilesPerSecond, "speedTilesPerSecond");
  } else if (movement.kind === "square-loop") {
    assertPositive(
      movement.speedFromInitialOwnerDistancePerSecond,
      "speedFromInitialOwnerDistancePerSecond",
    );
    assertNonnegative(movement.startAfterSeconds, "startAfterSeconds");
    assertPositive(movement.firstTurnAfterSeconds, "firstTurnAfterSeconds");
    assertPositive(movement.turnIntervalSeconds, "turnIntervalSeconds");
    if (movement.firstTurnAfterSeconds <= movement.startAfterSeconds)
      throw new RangeError("square-loop first turn must be after movement starts");
  } else if (movement.kind === "chase-return-cycle") {
    assertPositive(movement.leadInSeconds, "leadInSeconds");
    assertPositive(movement.chaseSeconds, "chaseSeconds");
    assertPositive(movement.returnSeconds, "returnSeconds");
    assertPositive(movement.stopSeconds, "stopSeconds");
    assertPositive(movement.chaseSpeedTilesPerSecond, "chaseSpeedTilesPerSecond");
    assertPositive(movement.chaseWithinTiles, "chaseWithinTiles");
  } else if (movement.kind === "drift-rest-orbit-cycle") {
    assertPositive(movement.driftSpeedTilesPerSecond, "driftSpeedTilesPerSecond");
    assertPositive(movement.driftSeconds, "driftSeconds");
    assertNonnegative(movement.restSeconds, "restSeconds");
    assertPositive(movement.orbitSeconds, "orbitSeconds");
    assertPositive(movement.orbitDegreesPerSecond, "orbitDegreesPerSecond");
    assertPositive(movement.orbitRadiusTiles, "orbitRadiusTiles");
    if (movement.direction !== "cw" && movement.direction !== "ccw")
      throw new RangeError('drift-rest-orbit-cycle direction must be "cw" or "ccw"');
    if (movement.holdSeconds !== undefined) assertNonnegative(movement.holdSeconds, "holdSeconds");
  } else if (movement.kind === "waypoint-loop") {
    assertPositive(movement.speedTilesPerSecond, "speedTilesPerSecond");
    for (const offset of movement.offsetsTiles) validatePoint(offset);
    if (!movement.offsetsTiles.some((offset) => offset.x !== 0 || offset.y !== 0))
      throw new RangeError("waypoint-loop offsetsTiles must leave the spawn position");
  } else if (movement.kind !== "stationary") {
    throw new RangeError(
      `Unknown movement kind: ${(movement as { kind: string }).kind}`,
    );
  }
}

function validateProgressionSpec(progression: Progression): void {
  if (progression.kind !== "none")
    throw new RangeError(
      `Unknown progression kind: ${(progression as { kind: string }).kind}`,
    );
}

function validateHealthSpec(health: HealthSpec): void {
  assertPositive(health.maxHealthHp, "maxHealthHp");
  validateProgressionSpec(health.progression);
}

function validateSubPhaseSpec(
  config: EncounterConfig,
  subPhase: SubPhaseSpec,
): void {
  for (const attack of subPhase.attacks) validateAttackSpec(config, attack);
  if (subPhase.movement !== null) validateMovementSpec(subPhase.movement);
  assertPositive(subPhase.durationSeconds, "durationSeconds");
  validateTelegraphSpec(subPhase);
  validateSpawnSpecs(config, subPhase.spawns);
}

function validateSpawnSpec(
  config: EncounterConfig,
  spawn: PhaseSpawnSpec,
): void {
  if (!Number.isSafeInteger(spawn.count) || spawn.count <= 0)
    throw new RangeError("spawn count must be a positive safe integer");
  if (spawn.count > config.maxConcurrentMinions)
    throw new RangeError("spawn count must not exceed maxConcurrentMinions");
  if (!config.archetypes[spawn.archetypeId])
    throw new RangeError("spawn archetypeId must name a defined archetype");
  const spawnedPhases = config.archetypes[spawn.archetypeId].phases;
  if (
    !Number.isSafeInteger(spawn.startPhaseIndex) ||
    spawn.startPhaseIndex < 0 ||
    spawn.startPhaseIndex >= spawnedPhases.length
  )
    throw new RangeError(
      "spawn startPhaseIndex must index the spawned archetype's phases",
    );
  if (spawn.placement.kind === "offsets-from-owner") {
    if (spawn.placement.instances.length !== spawn.count)
      throw new RangeError("count must equal the number of placement instances");
  } else if (spawn.placement.kind === "ring-around-owner")
    assertPositive(spawn.placement.radiusTiles, "radiusTiles");
  else {
    assertPositive(spawn.placement.ringRadiusFraction, "ringRadiusFraction");
    if (spawn.placement.ringRadiusFraction >= 1)
      throw new RangeError("ringRadiusFraction must be inside the arena, below 1");
  }
}

function validateTelegraphSpec(scope: {
  telegraphSeconds: number;
  invulnerableOnEnterSeconds: number;
}): void {
  assertNonnegative(scope.telegraphSeconds, "telegraphSeconds");
  assertNonnegative(scope.invulnerableOnEnterSeconds, "invulnerableOnEnterSeconds");
}

function validateSpawnSpecs(
  config: EncounterConfig,
  spawns: readonly PhaseSpawnSpec[] | null,
): void {
  if (spawns === null) return;
  if (spawns.length === 0) throw new RangeError("spawns must not be an empty array");
  for (const spawn of spawns) validateSpawnSpec(config, spawn);
}

function validateDrawGroups(...lists: Parameters<typeof drawGroupProblem>): void {
  const problem = drawGroupProblem(...lists);
  if (problem) throw new RangeError(`drawGroup ${problem.reason}`);
}

function validatePhaseSpec(config: EncounterConfig, phase: PhaseSpec): void {
  for (const attack of phase.attacks) validateAttackSpec(config, attack);
  validateDrawGroups(phase.attacks);
  validateMovementSpec(phase.movement);
  if (phase.progression !== null) validateProgressionSpec(phase.progression);
  validateTelegraphSpec(phase);
  if (phase.exitAfterSeconds !== null)
    assertPositive(phase.exitAfterSeconds, "exitAfterSeconds");
  if (phase.exitAfterClockSeconds !== undefined) {
    assertPositive(phase.exitAfterClockSeconds, "exitAfterClockSeconds");
    if (phase.exitAfterSeconds !== null)
      throw new RangeError("exitAfterClockSeconds must be absent on a phase with exitAfterSeconds");
  }
  if (phase.strikeClockMultiplier !== undefined)
    clockMultiplier(phase.strikeClockMultiplier, "strikeClockMultiplier");
  if (phase.restSeconds !== undefined) assertPositive(phase.restSeconds, "restSeconds");
  if (phase.playerConditions !== undefined)
    validatePermanentConditions(phase.playerConditions, "playerConditions");
  if (!TELEGRAPH_COLOR_NAMES.includes(phase.telegraphColor))
    throw new RangeError(`Unknown telegraph colour: ${phase.telegraphColor}`);
  if (phase.subPhases !== null) {
    if (phase.subPhases.length === 0)
      throw new RangeError("subPhases must not be an empty array");
    for (const subPhase of phase.subPhases) {
      validateSubPhaseSpec(config, subPhase);
      validateDrawGroups(subPhase.attacks, phase.attacks);
    }
  }
  if (phase.exitWhenSpawnsDestroyed !== undefined) {
    if (phase.exitWhenSpawnsDestroyed !== true)
      throw new RangeError("exitWhenSpawnsDestroyed must be true when present");
    if (phase.exitAfterSeconds === null)
      throw new RangeError("exitWhenSpawnsDestroyed needs exitAfterSeconds as its time limit");
    if (phase.spawns === null || phase.spawns.length === 0)
      throw new RangeError("exitWhenSpawnsDestroyed needs phase-level spawns");
    if (phase.spawns.some((spawn) => config.archetypes[spawn.archetypeId]?.health === undefined))
      throw new RangeError("exitWhenSpawnsDestroyed needs every spawned archetype to have health");
  }
  validateSpawnSpecs(config, phase.spawns);
}

/**
 * Phases are authored in strictly descending `enterAtHpFraction`, with the
 * first fixed at exactly 1 (K09): rejects an empty array, a first fraction
 * other than 1, an ascending or duplicated threshold, and a fraction outside
 * the range (0, 1].
 */
function validatePhases(
  config: EncounterConfig,
  phases: readonly PhaseSpec[],
): void {
  if (phases.length === 0)
    throw new RangeError("An archetype requires at least one phase");
  if (phases[0].enterAtHpFraction !== 1)
    throw new RangeError("The first phase must enter at HP fraction 1");
  let previousPhase: PhaseSpec | null = null;
  for (const phase of phases) {
    if (phase.enterAtHpFraction <= 0 || phase.enterAtHpFraction > 1)
      throw new RangeError("enterAtHpFraction must be in the range (0, 1]");
    // A phase costs no health when it exits by duration instead of by
    // threshold (K08/K09), so the next phase may repeat its entry fraction
    // only in that case - step 23.2's phase 6 into phase 7.
    const repeatsAfterScriptedDuration =
      previousPhase !== null &&
      phase.enterAtHpFraction === previousPhase.enterAtHpFraction &&
      (previousPhase.exitAfterSeconds !== null || previousPhase.exitAfterClockSeconds !== undefined);
    if (
      previousPhase !== null &&
      phase.enterAtHpFraction >= previousPhase.enterAtHpFraction &&
      !repeatsAfterScriptedDuration
    )
      throw new RangeError(
        "Phases must be authored in strictly descending enterAtHpFraction order, unless the previous phase exits by duration",
      );
    previousPhase = phase;
    validatePhaseSpec(config, phase);
  }
  for (const field of ["exitWhenSpawnsDestroyed", "restSeconds"] as const)
    if (phases[phases.length - 1][field] !== undefined)
      throw new RangeError(`${field} must be absent on the last phase`);
}

/**
 * DC-V60-8 (added after review): the early exit counts the phase's own `spawns` by owner and archetype, so the
 * same archetype must not also come from a sub-phase, a spawn wave or an earlier phase that leaves it alive.
 */
function validateSpawnsDestroyedSources(archetype: EnemyArchetype): void {
  archetype.phases.forEach((phase, index) => {
    if (phase.exitWhenSpawnsDestroyed !== true) return;
    // `validatePhaseSpec` has already refused the field without phase-level spawns.
    for (const { archetypeId } of phase.spawns!) {
      const named = `exitWhenSpawnsDestroyed cannot be used when ${archetype.id} also spawns ${archetypeId}`;
      if (phase.subPhases?.some((sub) => sub.spawns?.some((spawn) => spawn.archetypeId === archetypeId)))
        throw new RangeError(`${named} from a sub-phase of the same phase`);
      if (archetype.spawnWaves?.some((wave) => wave.archetypeId === archetypeId))
        throw new RangeError(`${named} from a spawn wave`);
      const keptByEarlier = archetype.phases.slice(0, index).some((earlier) =>
        [...(earlier.spawns ?? []), ...(earlier.subPhases ?? []).flatMap((sub) => sub.spawns ?? [])].some(
          (spawn) => spawn.archetypeId === archetypeId && !spawn.despawnOnExit,
        ),
      );
      if (keptByEarlier) throw new RangeError(`${named} from an earlier phase that keeps it on exit`);
    }
  });
}

function validateArchetype(
  config: EncounterConfig,
  archetype: EnemyArchetype,
): void {
  validatePhases(config, archetype.phases);
  validateSpawnsDestroyedSources(archetype);
  if (
    archetype.initialHeadingDegrees !== undefined &&
    !Number.isFinite(archetype.initialHeadingDegrees)
  )
    throw new RangeError("initialHeadingDegrees must be finite");
  // N17: a front-aimed attack reads the enemy's heading, so the archetype must
  // state where it starts facing rather than silently defaulting to 0.
  if (
    archetype.initialHeadingDegrees === undefined &&
    archetype.phases.some((phase) =>
      [phase, ...(phase.subPhases ?? [])].some((scope) =>
        scope.attacks.some(
          (attack) =>
            (attack.pattern.kind === "one-of" ? attack.pattern.patterns : [attack.pattern]).some(
              (entry) => "aim" in entry && entry.aim === "front",
            ),
        ),
      ),
    )
  )
    throw new RangeError(
      "An archetype with a front-aimed attack must author initialHeadingDegrees",
    );
  if (archetype.health !== undefined) validateHealthSpec(archetype.health);
  // Approved rules, asserted here rather than pinned in the structural type so
  // the type does not forbid the variation it appears to model (G: F10).
  // Contact damage is approved (K17); blocking is not (G16: enemies pass
  // through each other, and pushback is a separate, un-designed mechanic).
  if (archetype.blocksPlayer !== false)
    throw new RangeError("Enemy body blocking is not approved");

  if (archetype.bodyOffsetYTiles !== undefined && !Number.isFinite(archetype.bodyOffsetYTiles))
    throw new RangeError("bodyOffsetYTiles must be finite");
  validatePoint(archetype.spawnTiles);
  if (archetype.ignoresWalls !== true)
    assertBodyInsideArena(
      archetype.verticesTiles,
      archetype.spawnTiles,
      config.arena.shape,
      "Entity collision extent must spawn inside the arena",
    );
}

/**
 * The approved gameplay rules for the *shipped* encounter, on top of structural
 * validity. These are deliberately violable from the debug panel - which is why
 * a debug attempt carries DEBUG_RULES_VERSION and is excluded from saved
 * history - so they are asserted here rather than in `validateEncounterConfig`.
 */
export function validateShippedEncounter(config: EncounterConfig): void {
  validateEncounterConfig(config);
  for (const archetype of Object.values(config.archetypes)) {
    for (const phase of archetype.phases) {
      if (
        phase.movement.kind === "chase" &&
        phase.movement.speedTilesPerSecond >=
          PALADIN_DERIVED_STATS.speedTilesPerSecond
      ) {
        throw new RangeError("Enemy pursuit must be slower than the Paladin");
      }
    }
  }
}
