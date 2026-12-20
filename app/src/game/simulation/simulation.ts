import type {
  AcceptedHit,
  DrillSelection,
  SimulationEvent,
  SimulationInput,
} from "../models";
import { currentPhase } from "./state";
import type { AdvanceResult, DetonationEvent, SimulationState } from "./state";
import {
  DEBUG_RULES_VERSION,
  DEFAULT_DEBUG_SETTINGS,
  debugEncounterConfig,
  isDefaultDebugSettings,
  validateDebugSettings,
} from "../config/debug";
import type { DebugSettings } from "../config/debug";
import { ENCOUNTER_CONFIG, PRIMARY_ARCHETYPE_ID } from "../config/encounter/build";
import type { EncounterConfig } from "../config/encounter/types";
import { HONEY_DAMAGE_HP, HONEY_DAMAGE_INTERVAL_SECONDS, honeyAt } from "./terrain";
import { PALADIN_STATS, assertNonnegative, derivePlayerStats, isPlayerSpeedStat } from "../config/stats";
import { activeAttacks, currentPhaseOf, isResting } from "./phase-queries";
import { applyPhaseTransitions, enterDrillPhase } from "./phases";
import {
  advanceProjectiles,
  applyAcceptedHit,
  applyPlayerDamage,
  applyWeaponDamage,
  registerShardHit,
  resolveEnemyContact,
  weaponTouchesEnemy,
} from "./combat";
import { arbitrarySeed, assertSeed } from "./random";
import { archetypeOf, bulletOf } from "../config/encounter/lookup";
import { constrainBodyToArena } from "./geometry";
import { roundingToleranceSeconds } from "./float-tolerance";
import { updateMovement } from "./movement";
import { createConditionSeconds, cureBleeding, hasCondition, tickConditions, type ConditionKey } from "./conditions";
import { drillRulesVersion, normalizeDrillSelection, speedRulesVersion } from "../config/drill";
import { healPlayer, regeneratePlayer } from "./health";
import { restampLiveShards, shardOverlapsPlayer } from "./projectiles";
import { despawnAgedEnemies, spawnEnemy, updateSpawns, updateSpawnWaves } from "./spawning";
import { updateAttacks } from "./attacks";
import { isSurviveZoneLit, reachesTicks, surviveClockStepTicks } from "./survive-zone";
export {
  pushSimulationEvent,
} from "./state";
export type {
  SimulationState,
  DetonationEvent,
  AdvanceResult,
} from "./state";
export {
  createEnemy,
} from "./enemies";
export type {
  CreateEnemyOptions,
} from "./enemies";
export {
  resolveSpawnPosition,
  spawnEnemy,
  repositionPrimaryEnemy,
} from "./spawning";
export {
  fireDueMarkedVolleys,
} from "./attacks";

const timeRoundingToleranceSeconds = roundingToleranceSeconds(
  ENCOUNTER_CONFIG.simulation.fixedStepSeconds,
);

/** `startPhaseIndex` and `loopPhase` are compatibility aliases for `drill`. */
export type CreateSimulationOptions = Readonly<{
  /** The drill to start and loop; absent means the normal full fight. */
  drill?: DrillSelection | null;
  /** Legacy alias: the phase the primary enemy starts in. */
  startPhaseIndex?: number;
  /** Legacy alias: when true, the drilled phase re-enters itself on exit. */
  loopPhase?: boolean;
  /** Absent means the Paladin's own speed. */
  playerSpeedStat?: number;
}>;

export function createSimulation(
  config: EncounterConfig = ENCOUNTER_CONFIG,
  seed: number = arbitrarySeed(),
  options: CreateSimulationOptions = {},
): SimulationState {
  const primaryPhaseCount =
    archetypeOf(config, config.primaryArchetypeId).phases.length;
  const hasExplicitDrill = options.drill !== undefined;
  const explicitDrill = hasExplicitDrill
    ? normalizeDrillSelection(options.drill, primaryPhaseCount)
    : null;
  // The legacy `startPhaseIndex` without `loopPhase` keeps its old
  // start-and-continue behaviour: it starts in that phase but is not an active
  // drill, so the phase gates keep reading HP. `loopPhase` still arms the old
  // single-phase loop. The explicit `drill` option is the one-shot/group model.
  const legacyDrill =
    !hasExplicitDrill && options.startPhaseIndex !== undefined
      ? normalizeDrillSelection(
          {
            phaseIndices: [options.startPhaseIndex],
            loop: options.loopPhase ?? false,
          },
          primaryPhaseCount,
        )
      : null;
  const drill = explicitDrill ?? (legacyDrill?.loop ? legacyDrill : null);
  const startPhaseIndex = hasExplicitDrill
    ? explicitDrill?.phaseIndices[0]
    : options.startPhaseIndex;
  const rulesVersion = hasExplicitDrill
    ? drillRulesVersion(config.rulesVersion, explicitDrill)
    : options.startPhaseIndex !== undefined
      ? `${config.rulesVersion}-drill-p${options.startPhaseIndex}`
      : config.rulesVersion;
  const speed = options.playerSpeedStat ?? PALADIN_STATS.speed;
  if (!isPlayerSpeedStat(speed))
    throw new RangeError("playerSpeedStat must be a whole number from 0 to 75");
  const state: SimulationState = {
    config,
    debugSettings: DEFAULT_DEBUG_SETTINGS,
    nextShardId: 1,
    nextEnemyId: 1,
    nextSpawnSeconds: config.spawns.firstSpawnSeconds,
    randomSeed: assertSeed(seed),
    rulesVersion: speedRulesVersion(rulesVersion, speed),
    drill,
    phase: "playing",
    hitsTaken: 0,
    player: {
      positionTiles: { ...config.player.spawnTiles },
      healthHp: PALADIN_STATS.healthHp,
      combatRemainingSeconds: 0,
      conditionSeconds: createConditionSeconds(),
      permanentConditions: [...(config.permanentConditions ?? [])],
      phaseConditions: NO_PHASE_CONDITIONS,
      bleeding: null,
      speedTilesPerSecond: derivePlayerStats({ ...PALADIN_STATS, speed }).speedTilesPerSecond,
      honeyContactSeconds: 0,
      nextHoneyDamageAtSeconds: 0,
    },
    enemies: [],
    shards: [],
    bombs: [],
    ticksElapsed: 0,
    elapsedSeconds: 0,
    surviveClockTicks: 0,
    surviveZoneChargeSteps: 0,
    surviveZoneInOuter: false,
    strikeClockMultiplier: 1,
    accumulatorSeconds: 0,
  };
  // The opening enemy is schedule index 0, created through the same routine as
  // every later spawn, so there is no special-cased initial enemy (G18).
  const enemy = spawnEnemy(state);
  // spawnEnemy already entered the opening phase and resolved its spawns;
  // re-entering it would spawn them twice (issue #177).
  if (enemy && startPhaseIndex !== undefined && startPhaseIndex !== enemy.phaseIndex)
    enterDrillPhase(
      state,
      enemy,
      archetypeOf(config, config.primaryArchetypeId),
      startPhaseIndex,
    );
  return state;
}

export function setDebugSettings(
  state: SimulationState,
  settings: DebugSettings,
): void {
  validateDebugSettings(settings);
  const defaults = isDefaultDebugSettings(settings);
  // Only the Crystal Worm has a debug tuning config. Other encounters may still
  // carry the debug toggle state - god mode is the non-tuning case - but their
  // config must not be replaced by the Crystal Worm debug config.
  if (state.config.primaryArchetypeId !== PRIMARY_ARCHETYPE_ID) {
    state.debugSettings = { ...settings };
    if (!defaults) state.rulesVersion = DEBUG_RULES_VERSION;
    return;
  }
  const config = defaults ? ENCOUNTER_CONFIG : debugEncounterConfig(settings);
  const previous = state.debugSettings;
  const changed = Object.keys(settings).some(
    (key) =>
      settings[key as keyof DebugSettings] !==
      previous[key as keyof DebugSettings],
  );
  if (!changed) return;
  state.config = config;
  state.debugSettings = { ...settings };
  if (!defaults) state.rulesVersion = DEBUG_RULES_VERSION;
  const rotationChanged =
    settings.rotationDegreesPerSecond !== previous.rotationDegreesPerSecond ||
    settings.initialPhaseDegrees !== previous.initialPhaseDegrees;
  const burstChanged =
    settings.shotsPerEmitter !== previous.shotsPerEmitter ||
    settings.shotIntervalSeconds !== previous.shotIntervalSeconds ||
    settings.cooldownSeconds !== previous.cooldownSeconds ||
    settings.initialCooldownSeconds !== previous.initialCooldownSeconds;
  for (const enemy of state.enemies) {
    const archetype = archetypeOf(config, enemy.archetypeId);
    const attacks = activeAttacks(archetype, enemy);
    for (let index = 0; index < enemy.attackClocks.length; index++) {
      const clock = enemy.attackClocks[index];
      const attack = attacks[index];
      if (rotationChanged && attack.pattern.kind === "ring") {
        clock.rotationEpochSeconds = state.elapsedSeconds;
        clock.rotationPhaseAtEpoch =
          settings.initialPhaseDegrees !== previous.initialPhaseDegrees
            ? attack.pattern.initialPhaseRadians
            : clock.ringPhaseRadians;
        clock.ringPhaseRadians = clock.rotationPhaseAtEpoch;
      }
      // Q12: the timing sliders never move a marked volley.
      if (burstChanged && attack.marks === undefined) {
        clock.epochSeconds = state.elapsedSeconds;
        clock.volleysAtEpoch = clock.volleysFired;
        clock.nextShotSeconds = undefined;
        clock.initialDelaySeconds =
          clock.volleysFired === 0
            ? settings.initialCooldownSeconds
            : settings.shotIntervalSeconds;
      }
    }
    enemy.positionTiles = constrainBodyToArena(
      archetype.verticesTiles,
      enemy.positionTiles,
      config.arena,
    );
  }
  // G20: a lowered cap takes effect at once by dropping the newest arrivals.
  // A changed ring fraction applies to future spawns; enemies already in play
  // have moved off the ring regardless.
  if (state.enemies.length > config.spawns.maxConcurrent)
    state.enemies.length = config.spawns.maxConcurrent;
  if (state.nextSpawnSeconds < state.elapsedSeconds)
    state.nextSpawnSeconds = state.elapsedSeconds;
  state.player.positionTiles = constrainBodyToArena(
    config.player.verticesTiles,
    state.player.positionTiles,
    config.arena,
  );
  state.shards = restampLiveShards(
    state.shards,
    bulletOf(
      config,
      archetypeOf(config, config.primaryArchetypeId).phases[0].attacks[0]
        .projectileId,
    ),
  );
}

const NO_PHASE_CONDITIONS: readonly ConditionKey[] = [];

/** Plan V61 DC-V61-11: the conditions of the primary enemy's current phase, so a minion's phase never gives one. */
function phaseConditionsOf(state: SimulationState): readonly ConditionKey[] {
  const primary = state.enemies.find((enemy) => enemy.archetypeId === state.config.primaryArchetypeId);
  if (primary === undefined || isResting(primary)) return NO_PHASE_CONDITIONS;
  return currentPhaseOf(archetypeOf(state.config, primary.archetypeId), primary).playerConditions ?? NO_PHASE_CONDITIONS;
}

/** Plan V61 DC-V61-6: the primary enemy's phase multiplier while the sword touches it this step, else 1. */
function strikeMultiplierOf(state: SimulationState, aimRadians: number | null | undefined): number {
  const primary = state.enemies.find((enemy) => enemy.archetypeId === state.config.primaryArchetypeId);
  if (primary === undefined) return 1;
  const multiplier = currentPhaseOf(archetypeOf(state.config, primary.archetypeId), primary).strikeClockMultiplier;
  return multiplier !== undefined && weaponTouchesEnemy(state, primary, aimRadians) ? multiplier : 1;
}

/**
 * Plan V59 DC-V59-13/15, plan V61 DC-V61-6 to DC-V61-8: charges or drains the zone by one step, then adds 1 (or the
 * larger of the lit zone's and the strike multiplier) to the survive clock. Gap E19: while the primary enemy rests the
 * clock stands still and the zone is empty, so `surviveSeconds` stays the sum of the phases.
 */
function advanceSurviveClock(state: SimulationState, aimRadians: number | null | undefined): void {
  if (state.enemies.some((enemy) => enemy.archetypeId === state.config.primaryArchetypeId && isResting(enemy))) {
    state.strikeClockMultiplier = 1;
    state.surviveZoneChargeSteps = 0;
    state.surviveZoneInOuter = false;
    return;
  }
  state.strikeClockMultiplier = strikeMultiplierOf(state, aimRadians);
  const zone = state.config.surviveZone;
  if (zone === undefined) {
    state.surviveClockTicks += surviveClockStepTicks(state.config, 0, state.strikeClockMultiplier, false);
    return;
  }
  const { fixedStepSeconds } = state.config.simulation;
  let inside = false;
  let insideOuter = false;
  for (const enemy of state.enemies) {
    if (enemy.archetypeId !== zone.archetype) continue;
    const distance = Math.hypot(
      state.player.positionTiles.x - enemy.positionTiles.x,
      state.player.positionTiles.y - enemy.positionTiles.y,
    );
    if (distance <= zone.radiusTiles) inside = true;
    if (zone.outer !== undefined && distance <= zone.outer.radiusTiles) insideOuter = true;
  }
  state.surviveZoneInOuter = insideOuter;
  const maxSteps = Math.round(zone.maxChargeSeconds / fixedStepSeconds);
  state.surviveZoneChargeSteps = Math.min(
    maxSteps,
    Math.max(0, state.surviveZoneChargeSteps + (inside ? 1 : -1)),
  );
  state.surviveClockTicks += surviveClockStepTicks(state.config, state.surviveZoneChargeSteps, state.strikeClockMultiplier, state.surviveZoneInOuter);
}

/** Plan V61 DC-V61-9/10: a lit zone heals and cures on this step, Sick or not, with or without a survive goal. */
function applySurviveZoneRecovery(state: SimulationState): void {
  const zone = state.config.surviveZone;
  const { fixedStepSeconds } = state.config.simulation;
  if (zone === undefined) return;
  if (!isSurviveZoneLit(zone, state.surviveZoneChargeSteps, fixedStepSeconds) && !state.surviveZoneInOuter) return;
  if (zone.healHpPerSecond !== undefined && !(zone.sickBlocksHealing && hasCondition(state.player, "sick"))) healPlayer(state.player, zone.healHpPerSecond * fixedStepSeconds);
  if (zone.curesBleeding) cureBleeding(state.player);
}

export function advanceSimulation(
  state: SimulationState,
  elapsedSeconds: number,
  input: SimulationInput,
): AdvanceResult {
  assertNonnegative(elapsedSeconds, "elapsedSeconds");
  const acceptedHits: AcceptedHit[] = [];
  const detonations: DetonationEvent[] = [];
  const events: SimulationEvent[] = [];
  if (currentPhase(state) !== "playing")
    return {
      stepsExecuted: 0,
      discardedSeconds: elapsedSeconds,
      acceptedHits,
      detonations,
      events,
    };
  const pendingSeconds = state.accumulatorSeconds + elapsedSeconds;
  assertNonnegative(pendingSeconds, "pendingSeconds");
  const { fixedStepSeconds, maxStepsPerUpdate } = state.config.simulation;
  const availableSteps = Math.floor(
    (pendingSeconds + timeRoundingToleranceSeconds) / fixedStepSeconds,
  );
  const maximumSteps = Math.min(availableSteps, maxStepsPerUpdate);
  let remainderSeconds = pendingSeconds % fixedStepSeconds;
  if (
    remainderSeconds <= timeRoundingToleranceSeconds ||
    fixedStepSeconds - remainderSeconds <= timeRoundingToleranceSeconds
  ) {
    remainderSeconds = 0;
  }
  const discardedSeconds =
    availableSteps > maxStepsPerUpdate
      ? Math.max(
          0,
          pendingSeconds - maximumSteps * fixedStepSeconds - remainderSeconds,
        )
      : 0;

  let stepsExecuted = 0;
  while (stepsExecuted < maximumSteps) {
    // Conditions tick before movement; hits later in the step retain their
    // full authored duration and first decrement on the following step.
    const bleedingTickHp = tickConditions(state.player, fixedStepSeconds);
    // A Bleeding tick is a shared-rules damage event, not a hit: no hit count, no record.
    if (bleedingTickHp !== null) applyPlayerDamage(state, bleedingTickHp, false);
    const playerStart = state.player.positionTiles;
    const enemyStarts = new Map(
      state.enemies.map((enemy) => [enemy.id, enemy.positionTiles] as const),
    );
    updateMovement(state, input);
    state.ticksElapsed++;
    state.elapsedSeconds = state.ticksElapsed * fixedStepSeconds;
    advanceSurviveClock(state, input.aimRadians);
    despawnAgedEnemies(state);
    // Honey occupancy is evaluated AFTER movement finalises this step's
    // position, so the speed multiplier a step uses reflects contact
    // accumulated BEFORE that step: entering honey slows the player starting
    // the step after they first stood in it, the same one-step lag the
    // condition model already has. Re-entry damages on the very first step
    // inside (the clock resets to due-immediately on leaving), so dipping in
    // and out is never cheaper than standing still.
    if (
      state.player.healthHp > 0 &&
      currentPhase(state) === "playing" &&
      honeyAt(state.config.arena, state.player.positionTiles)
    ) {
      state.player.honeyContactSeconds += fixedStepSeconds;
      if (state.elapsedSeconds >= state.player.nextHoneyDamageAtSeconds) {
        // No shard is involved, so 0 (never a real shard or enemy-contact
        // id) tags the hit through the same shared path shards and enemy
        // contact use.
        applyAcceptedHit(state, 0, HONEY_DAMAGE_HP, true, [], acceptedHits);
        state.player.nextHoneyDamageAtSeconds =
          state.elapsedSeconds + HONEY_DAMAGE_INTERVAL_SECONDS;
      }
    } else if (currentPhase(state) === "playing") {
      state.player.honeyContactSeconds = 0;
      state.player.nextHoneyDamageAtSeconds = 0;
    }
    applyWeaponDamage(state, input.aimRadians, fixedStepSeconds, events);
    applyPhaseTransitions(state, events);
    state.player.phaseConditions = phaseConditionsOf(state);
    if (state.player.healthHp > 0 && currentPhase(state) === "playing")
      resolveEnemyContact(
        state,
        enemyStarts,
        playerStart,
        state.player.positionTiles,
        acceptedHits,
      );
    advanceProjectiles(
      state,
      fixedStepSeconds,
      playerStart,
      acceptedHits,
      detonations,
    );
    if (state.player.healthHp > 0 && currentPhase(state) === "playing") {
      updateSpawns(state);
      updateSpawnWaves(state);
      const existingCount = state.shards.length;
      updateAttacks(state);
      // Only shards are checked on arrival: a bomb hits only by detonating.
      for (const shard of state.shards.slice(existingCount)) {
        if (
          shardOverlapsPlayer(
            state.config,
            shard.positionTiles,
            shard.positionTiles,
            state.player.positionTiles,
            state.player.positionTiles,
            bulletOf(state.config, shard.projectileId),
          )
        )
          registerShardHit(state, shard, acceptedHits);
        if (state.player.healthHp === 0) break;
      }
      regeneratePlayer(state.player, fixedStepSeconds);
      applySurviveZoneRecovery(state);
    }
    stepsExecuted++;
    // Plan V54 survive goal: a death on this step has already ended the attempt, so it wins.
    // A death sets the phase to "ended", so the phase check alone keeps the death result.
    if (
      reachesTicks(state.surviveClockTicks, (state.config.surviveSeconds ?? Infinity) / fixedStepSeconds) &&
      state.phase === "playing"
    )
      state.phase = "cleared";
    if (state.player.healthHp === 0 || currentPhase(state) === "cleared") {
      state.accumulatorSeconds = 0;
      return {
        stepsExecuted,
        acceptedHits,
        detonations,
        events,
        discardedSeconds: Math.max(
          0,
          pendingSeconds - stepsExecuted * fixedStepSeconds,
        ),
      };
    }
  }
  state.accumulatorSeconds = remainderSeconds;
  return { stepsExecuted, discardedSeconds, acceptedHits, detonations, events };
}
