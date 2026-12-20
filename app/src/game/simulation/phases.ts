import type { EnemyArchetype, PhaseSpawnSpec, PhaseSpec } from "../config/encounter/types";
import type { EnemyState, SimulationEvent } from "../models";
import { applyOwnerDerivedInstance, bodyCenterOf, createEnemy, liveMinionCount } from "./enemies";
import { fireDueMarkedVolleys } from "./attacks";
import { pushSimulationEvent } from "./state";
import type { SimulationState } from "./state";
import { archetypeOf, bulletOf } from "../config/encounter/lookup";
import { arenaInradiusTiles, pointOnRing } from "./geometry";
import { createAttackClocks, currentPhaseOf, isResting } from "./phase-queries";
import { degreesToRadians } from "../config/encounter/build";
import { derivedMarkPeriod } from "./marks";
import { nextDrillPhaseIndex } from "../config/drill";
import { reachesTicks } from "./survive-zone";
export {
  createAttackClocks,
  currentPhaseOf,
  isResting,
  activeAttacks,
  activeMovement,
} from "./phase-queries";

/** 1 for an archetype with no `health` block, so callers need one query for both kinds. */
export function healthFraction(enemy: EnemyState): number {
  if (enemy.healthHp === null || enemy.maxHealthHp === null) return 1;
  return enemy.healthHp / enemy.maxHealthHp;
}

/**
 * Resets health to a phase's own entry fraction (step 22.5's drill entry/loop).
 * Plan V38 D-38-5, D-38-6: a lowering reset emits `enemy-damaged` (source
 * "other"), a raising one `enemy-healed`, an unchanged one nothing.
 */
function setHealthToPhaseEntry(
  enemy: EnemyState,
  phase: PhaseSpec,
  { config, elapsedSeconds }: SimulationState,
  events: SimulationEvent[] | undefined,
): void {
  if (enemy.healthHp === null || enemy.maxHealthHp === null) return;
  const beforeHp = enemy.healthHp;
  enemy.healthHp = phase.enterAtHpFraction * enemy.maxHealthHp;
  if (events === undefined || enemy.healthHp === beforeHp) return;
  const common = {
    enemyId: enemy.id,
    archetypeId: enemy.archetypeId,
    positionTiles: { ...bodyCenterOf(config, enemy) },
    elapsedSeconds,
  };
  if (enemy.healthHp < beforeHp)
    pushSimulationEvent(events, {
      kind: "enemy-damaged",
      ...common,
      amountHp: beforeHp - enemy.healthHp,
      source: "other",
      killed: false,
    });
  else
    pushSimulationEvent(events, {
      kind: "enemy-healed",
      ...common,
      amountHp: enemy.healthHp - beforeHp,
    });
}

/** Removes `ownerId`'s minions of `phase`'s spawn archetypes, with every enemy they spawned in turn. */
function despawnPhaseEntryMinions(state: SimulationState, ownerId: number, phase: PhaseSpec): void {
  const archetypeIds = new Set(
    [phase.spawns, ...(phase.subPhases ?? []).map((subPhase) => subPhase.spawns)]
      .flatMap((specs) => specs ?? [])
      .map((spec) => spec.archetypeId),
  );
  const removed = new Set<number>();
  for (const enemy of state.enemies)
    if (enemy.spawnedByEnemyId === ownerId && archetypeIds.has(enemy.archetypeId))
      removed.add(enemy.id);
  // Spawners precede what they spawn in the list, so one pass reaches every descendant.
  for (const enemy of state.enemies)
    if (enemy.spawnedByEnemyId !== null && removed.has(enemy.spawnedByEnemyId)) removed.add(enemy.id);
  if (removed.size > 0) state.enemies = state.enemies.filter((enemy) => !removed.has(enemy.id));
}

/**
 * Removes every enemy `ownerId` spawned with `despawnOnExit` set (K: the
 * source's Killer Bees despawning when the Queen switches attacks). Their
 * already-fired shards are untouched - they expire on their own lifetimes,
 * exactly as the once-fired rules require. A change of sub-phase (`subPhaseOnly`)
 * keeps the minions of a phase-level spawn that sets `staysThroughSubPhases`.
 */
function despawnExitedMinions(state: SimulationState, ownerId: number, subPhaseOnly = false): void {
  const removed = new Set<number>();
  for (const enemy of state.enemies)
    if (enemy.spawnedByEnemyId === ownerId && enemy.despawnOnExit && !(subPhaseOnly && enemy.staysThroughSubPhases))
      removed.add(enemy.id);
  if (removed.size === 0) return;
  // What a leaving minion spawned leaves with it when a phase with a rest ends: `startRest` put it to rest with its owner
  // (spawners precede what they spawn, so one pass reaches every descendant). So it does when the last phase ends, which has no
  // rest and which only a drill leaves. Otherwise, and at a change of sub-phase, only the minions go: Miko's walkers and
  // Orrery's stars go on after the spawner that made them.
  const owner = state.enemies.find((enemy) => enemy.id === ownerId);
  if (!subPhaseOnly && owner !== undefined && (isResting(owner) || owner.phaseIndex === archetypeOf(state.config, owner.archetypeId).phases.length - 1))
    for (const enemy of state.enemies)
      if (enemy.spawnedByEnemyId !== null && removed.has(enemy.spawnedByEnemyId)) removed.add(enemy.id);
  state.enemies = state.enemies.filter((enemy) => !removed.has(enemy.id));
}

/** Normalizes an angle into [0, 2 pi), the application's clockwise heading range. */
function normalizedRadians(radians: number): number {
  const turn = 2 * Math.PI;
  return ((radians % turn) + turn) % turn;
}

/**
 * Resolves one spawn entry, once, spreading its count evenly around the
 * chosen ring and offsetting the whole group by the authored golden angle
 * (keyed off the ever-increasing `nextEnemyId`) so repeated entries do not
 * stack minions on the same points. Suppressed, not queued, past
 * `maxConcurrentMinions` - the loader already rejects an unreachable count.
 */
function resolveSpawn(
  state: SimulationState,
  owner: EnemyState,
  spec: PhaseSpawnSpec,
): void {
  const toSpawn = Math.min(
    spec.count,
    Math.max(0, state.config.maxConcurrentMinions - liveMinionCount(state)),
  );
  const { placement } = spec;
  const center =
    placement.kind === "arena-ring"
      ? state.config.arena.shape.centerTiles
      : owner.positionTiles;
  const radiusTiles =
    placement.kind === "ring-around-owner"
      ? placement.radiusTiles
      : placement.kind === "arena-ring"
        ? placement.ringRadiusFraction *
          arenaInradiusTiles(state.config.arena.shape)
        : 0;
  const baseBearingRadians =
    state.nextEnemyId * state.config.spawns.goldenAngleRadians;
  for (let index = 0; index < toSpawn; index++) {
    const bearingRadians =
      baseBearingRadians + (index * 2 * Math.PI) / spec.count;
    const instance =
      placement.kind === "offsets-from-owner"
        ? placement.instances[index]
        : undefined;
    const minion = createEnemy(
      state.config,
      spec.archetypeId,
      state.nextEnemyId++,
      state.elapsedSeconds,
      instance
        ? {
            x: center.x + instance.offsetTiles.x,
            y: center.y + instance.offsetTiles.y,
          }
        : pointOnRing(center, radiusTiles, bearingRadians),
      {
        startPhaseIndex: spec.startPhaseIndex,
        spawnedByEnemyId: owner.id,
        despawnOnExit: spec.despawnOnExit,
        staysThroughSubPhases: spec.staysThroughSubPhases === true,
        ownerPositionTiles: owner.positionTiles,
        spawnedAtClockTicks: state.surviveClockTicks,
        ...(instance?.initialAttackDelaySeconds === undefined
          ? {}
          : { initialAttackDelaySeconds: instance.initialAttackDelaySeconds }),
        ...(instance?.orbitPhaseDegrees === undefined
          ? {}
          : { orbitPhaseDegrees: instance.orbitPhaseDegrees }),
      },
    );
    if (instance?.headingDegrees !== undefined)
      minion.headingRadians = degreesToRadians(instance.headingDegrees);
    else if (
      instance !== undefined &&
      placement.kind === "offsets-from-owner" &&
      placement.headingFromOwnerBearingOffsetDegrees !== undefined
    ) {
      const bearingToOwnerRadians = Math.atan2(
        owner.positionTiles.y - minion.positionTiles.y,
        owner.positionTiles.x - minion.positionTiles.x,
      );
      minion.headingRadians = normalizedRadians(
        bearingToOwnerRadians +
          degreesToRadians(placement.headingFromOwnerBearingOffsetDegrees),
      );
    }
    state.enemies.push(minion);
    resolveEntrySpawns(
      state,
      minion,
      archetypeOf(state.config, spec.archetypeId),
    );
  }
}

/**
 * Resolves the spawns authored by the (sub)phase an enemy starts in. Called
 * for every newly created enemy - both the primary/timed-spawn path and a
 * phase-driven minion - since `createEnemy` itself only anchors clocks and
 * cannot reach `state` to create further enemies.
 */
export function resolveEntrySpawns(
  state: SimulationState,
  enemy: EnemyState,
  archetype: EnemyArchetype,
): void {
  const phase = currentPhaseOf(archetype, enemy);
  resolveSpawns(state, enemy, phase.spawns);
  const subPhase = phase.subPhases?.[enemy.subPhaseIndex];
  if (subPhase) resolveSpawns(state, enemy, subPhase.spawns);
}

function resolveSpawns(
  state: SimulationState,
  owner: EnemyState,
  specs: readonly PhaseSpawnSpec[] | null,
): void {
  if (!specs) return;
  for (const spec of specs) resolveSpawn(state, owner, spec);
}

/**
 * Enters a sub-phase (step 22.4): the same mechanism a phase uses to enter -
 * sets its entry time and invulnerability window, and rebuilds the attack
 * clocks from the combined phase-then-sub-phase attack set, anchored past
 * the sub-phase's own telegraph. Resolves the sub-phase's own spawns once.
 */
export function enterSubPhase(
  state: SimulationState,
  enemy: EnemyState,
  archetype: EnemyArchetype,
  phaseIndex: number,
  subPhaseIndex: number,
): void {
  // enterPhase already fired the outgoing phase's due volleys; its clocks no
  // longer match this phase's attacks, so only a sub-phase change fires here.
  if (enemy.phaseEnteredAtSeconds < state.elapsedSeconds) fireDueMarkedVolleys(state, enemy);
  despawnExitedMinions(state, enemy.id, true);
  const elapsedSeconds = state.elapsedSeconds;
  const phase = archetype.phases[phaseIndex];
  const subPhase = phase.subPhases?.[subPhaseIndex];
  if (!subPhase) throw new RangeError("Unknown sub-phase index");
  const previousClocks = enemy.attackClocks;
  // A later sub-phase of the same phase: the phase's own marked attacks keep
  // counting from the phase's entry instead of replaying their marks, and keep
  // the period resolved when the phase was entered (plan V30 D-30-11 rule: a
  // continuing attack is never re-resolved; only the new sub-phase's attacks are).
  const phaseContinues = enemy.phaseEnteredAtSeconds < elapsedSeconds;
  enemy.subPhaseIndex = subPhaseIndex;
  enemy.subPhaseEnteredAtSeconds = elapsedSeconds;
  enemy.invulnerableUntilSeconds =
    elapsedSeconds + subPhase.invulnerableOnEnterSeconds;
  const epochSeconds = elapsedSeconds + subPhase.telegraphSeconds;
  const derivedPeriodSeconds = derivedMarkPeriod([...phase.attacks, ...subPhase.attacks]);
  enemy.attackClocks = [
    ...createAttackClocks(
      phase.attacks,
      epochSeconds,
      enemy.phaseEnteredAtSeconds,
      derivedPeriodSeconds,
    ).map((clock, index) => {
      if (!phaseContinues) return clock;
      const previous = previousClocks.find((entry) => entry.attackId === clock.attackId)!;
      const { cadence, volleyOrigins: origins } = phase.attacks[index];
      // Ordered origins keep their place: the count carries over and the epoch count moves with it, so the
      // timing still restarts here while the next origin in the list is the one fired from (plan V61 review).
      const ordered =
        cadence !== undefined && origins !== undefined && origins.selection !== "random" && origins.randomSets === undefined;
      return {
        ...clock,
        ...(clock.marks && previous.marks ? { marks: previous.marks } : {}),
        ...(ordered ? { volleysFired: previous.volleysFired, volleysAtEpoch: previous.volleysFired } : {}),
      };
    }),
    ...createAttackClocks(subPhase.attacks, epochSeconds, elapsedSeconds, derivedPeriodSeconds),
  ];
  applyOwnerDerivedInstance(enemy, [...phase.attacks, ...subPhase.attacks], subPhase.movement ?? phase.movement);
  resolveSpawns(state, enemy, subPhase.spawns);
}

/**
 * Enters a phase: resets every phase-scoped field (K09) - the movement and
 * wander state so a new movement kind starts clean, the invulnerability
 * window, and the attack clocks, rebuilt from the new phase's own attacks.
 * Despawns the previous scope's `despawnOnExit` minions first, then, when
 * the new phase has sub-phases, immediately enters the first one (step
 * 22.4) - which is what actually sets the invulnerability window, the
 * telegraph anchor and resolves spawns in that case. Resolves the phase's
 * own spawns once on entry either way.
 */
export function enterPhase(
  state: SimulationState,
  enemy: EnemyState,
  archetype: EnemyArchetype,
  index: number,
): void {
  fireDueMarkedVolleys(state, enemy);
  despawnExitedMinions(state, enemy.id);
  const elapsedSeconds = state.elapsedSeconds;
  const phase = archetype.phases[index];
  delete enemy.restUntilTick;
  enemy.phaseIndex = index;
  enemy.phaseEnteredAtSeconds = elapsedSeconds;
  enemy.phaseEnteredAtClockTicks = state.surviveClockTicks;
  enemy.movementPhaseRadians = 0;
  enemy.wanderTargetTiles = null;
  enemy.wanderRetargetAtSeconds = elapsedSeconds;
  if (phase.subPhases && phase.subPhases.length > 0) {
    enterSubPhase(state, enemy, archetype, index, 0);
  } else {
    enemy.subPhaseIndex = 0;
    enemy.subPhaseEnteredAtSeconds = elapsedSeconds;
    enemy.invulnerableUntilSeconds =
      elapsedSeconds + phase.invulnerableOnEnterSeconds;
    enemy.attackClocks = createAttackClocks(
      phase.attacks,
      elapsedSeconds + phase.telegraphSeconds,
      elapsedSeconds,
    );
    applyOwnerDerivedInstance(enemy, phase.attacks, phase.movement);
  }
  resolveSpawns(state, enemy, phase.spawns);
}

/**
 * Enters a phase for drill mode (step 22.5): resets health to that phase's
 * own entry fraction first, since a drill run never actually drained the
 * phases it skipped, then enters through the normal mechanism so clocks,
 * telegraph, invulnerability and spawns all apply exactly as a real entry
 * would. Shared by `createSimulation`'s drill start, every drill jump, and
 * the debug panel's phase jump. A drill entry replaces the phase's entry
 * minions rather than adding to them (issue #177 follow-up, owner decision 2026-12-17): the
 * enemy's minions of the phase's spawn archetypes, and everything they
 * spawned, are removed first, then the entry spawns them afresh.
 */
export function enterDrillPhase(
  state: SimulationState,
  enemy: EnemyState,
  archetype: EnemyArchetype,
  index: number,
  events?: SimulationEvent[],
): void {
  despawnPhaseEntryMinions(state, enemy.id, archetype.phases[index]);
  setHealthToPhaseEntry(enemy, archetype.phases[index], state, events);
  enterPhase(state, enemy, archetype, index);
}

/** Only the primary enemy can be drilled; a phase-driven minion always advances normally. */
function isDrilled(state: SimulationState, archetype: EnemyArchetype): boolean {
  return state.drill !== null && archetype.id === state.config.primaryArchetypeId;
}

/** The phase that follows the enemy's current one, in its drill if it has one; null when nothing follows. */
export function nextPhaseIndexOf(state: SimulationState, archetype: EnemyArchetype, enemy: EnemyState): number | null {
  if (isDrilled(state, archetype)) return nextDrillPhaseIndex(state.drill!, enemy.phaseIndex);
  const next = enemy.phaseIndex + 1;
  return next < archetype.phases.length ? next : null;
}

/**
 * Gap E19: ends the enemy's phase and keeps it idle and untouchable for `restSeconds`, a whole number of steps.
 * `phaseIndex` stays on the phase that ended, so a rest never shows as a phase; `enterPhase` ends it.
 */
function startRest(state: SimulationState, enemy: EnemyState, restSeconds: number): void {
  fireDueMarkedVolleys(state, enemy);
  // Minions that leave with the phase stay through the rest, idle and untouchable; `enterPhase` removes them.
  // An endless rest keeps them from advancing a phase of their own.
  // What they spawned leaves with them, so it rests too (spawners precede what they spawn in the list).
  const leaving = new Set<number>();
  for (const minion of state.enemies)
    if ((minion.spawnedByEnemyId === enemy.id && minion.despawnOnExit) || (minion.spawnedByEnemyId !== null && leaving.has(minion.spawnedByEnemyId)))
      leaving.add(minion.id);
  for (const minion of state.enemies)
    if (leaving.has(minion.id) && !isResting(minion)) {
      // The script ticks a phase before it ends it: the volley due on this step still leaves, from the helpers too.
      fireDueMarkedVolleys(state, minion);
      minion.attackClocks = [];
      minion.invulnerableUntilSeconds = Infinity;
      minion.restUntilTick = Infinity;
    }
  enemy.attackClocks = [];
  enemy.invulnerableUntilSeconds = Infinity;
  enemy.restUntilTick = state.ticksElapsed + Math.round(restSeconds / state.config.simulation.fixedStepSeconds);
  if (enemy.archetypeId !== state.config.primaryArchetypeId) return;
  // The script runs its pending actions before it ends a phase, then EndPhase clears the rest: a staged shot whose first stage
  // ends on this step (`advanceProjectiles` runs after this) still lands; one that would change later was a cleared action.
  const stepSeconds = state.config.simulation.fixedStepSeconds;
  state.shards = state.shards.filter((shard) => {
    const { motion } = bulletOf(state.config, shard.projectileId);
    if (motion.kind !== "staged" || bulletOf(state.config, motion.nextProjectileId).damageHp <= 0) return true;
    return shard.ageSeconds + stepSeconds >= shard.lifetimeSeconds * (1 - Number.EPSILON * 16);
  });
  // The survive clock stands still in the primary's rest, so a helper whose phase ends on that clock, born a step
  // later, would never end: it rests with the primary instead, for the rest its own phase authors.
  for (const other of state.enemies) {
    const phase = currentPhaseOf(archetypeOf(state.config, other.archetypeId), other);
    if (other !== enemy && !isResting(other) && phase.exitAfterClockSeconds !== undefined && phase.restSeconds !== undefined)
      startRest(state, other, phase.restSeconds);
  }
}

/** Whether the enemy's current phase ends on this step. */
function phaseEnds(state: SimulationState, enemy: EnemyState, archetype: EnemyArchetype): boolean {
  const phase = currentPhaseOf(archetype, enemy);
  const nextIndex = enemy.phaseIndex + 1;
  const isFinalPhase = nextIndex >= archetype.phases.length;
  // DC-V59-26: a clock exit counts the survive clock, which a lit zone speeds, in whole ticks.
  const byDuration =
    phase.exitAfterClockSeconds === undefined
      ? phase.exitAfterSeconds !== null &&
        state.elapsedSeconds - enemy.phaseEnteredAtSeconds >= phase.exitAfterSeconds
      : reachesTicks(
          state.surviveClockTicks - enemy.phaseEnteredAtClockTicks,
          Math.round(phase.exitAfterClockSeconds / state.config.simulation.fixedStepSeconds),
        );
  // A scripted phase's own exitAfterSeconds is a minimum dwell time, not just
  // an alternate trigger: health-based advance is gated on it too, so a
  // duplicated threshold (K09, e.g. the Killer Bee Queen's phase 6 into 7)
  // cannot fire the instant the next phase's fraction happens to already
  // match. A phase with no exitAfterSeconds is ungated, unchanged from before.
  const minimumDurationElapsed =
    (phase.exitAfterSeconds === null && phase.exitAfterClockSeconds === undefined) || byDuration;
  // The final authored phase has no next threshold; its health-zero boundary
  // is the exit a drill can loop (R05).
  const byHealth = isFinalPhase
    ? healthFraction(enemy) <= 0
    : minimumDurationElapsed &&
      healthFraction(enemy) <= archetype.phases[nextIndex].enterAtHpFraction;
  // DC-V60-8, DC-V60-9: only the phase's own spawns count, and this exit ignores the minimum dwell time.
  // Dead minions have already left `state.enemies` (`applyWeaponDamage` runs first), so no counter is kept.
  const bySpawnsDestroyed =
    phase.exitWhenSpawnsDestroyed === true &&
    phase.spawns !== null &&
    !state.enemies.some(
      (candidate) =>
        candidate.spawnedByEnemyId === enemy.id &&
        phase.spawns!.some((spawn) => spawn.archetypeId === candidate.archetypeId),
    );
  return byHealth || byDuration || bySpawnsDestroyed;
}

/** Advances one enemy by at most one phase; the caller loops to cross several thresholds in one step. */
function tryAdvancePhase(
  state: SimulationState,
  enemy: EnemyState,
  archetype: EnemyArchetype,
  events: SimulationEvent[] | undefined,
): boolean {
  if (isResting(enemy)) {
    if (state.ticksElapsed < enemy.restUntilTick!) return false;
  } else if (!phaseEnds(state, enemy, archetype)) return false;
  const drilled = isDrilled(state, archetype);
  const nextIndex = nextPhaseIndexOf(state, archetype, enemy);
  if (nextIndex === null) {
    if (drilled) {
      // The drilled segment ends here too, so its due marks fire first.
      fireDueMarkedVolleys(state, enemy);
      state.phase = "cleared";
    }
    return false;
  }
  // `applyWeaponDamage` sets "cleared" when the primary reaches zero health;
  // that health-zero exit is the drill loop boundary, so the jump undoes it.
  if (drilled && enemy.healthHp === 0 && state.phase === "cleared") state.phase = "playing";
  const { restSeconds } = currentPhaseOf(archetype, enemy);
  if (restSeconds !== undefined && !isResting(enemy)) {
    startRest(state, enemy, restSeconds);
    return false;
  }
  // K01/step 22.5: a drill is the one approved exception to the monotonic rule, and every jump uses the normal drill entry path.
  if (drilled) enterDrillPhase(state, enemy, archetype, nextIndex, events);
  else enterPhase(state, enemy, archetype, nextIndex);
  return true;
}

/**
 * Advances one enemy's sub-phase cycle by at most one step, looping to cross
 * several quick cycles in one fixed step the way the phase machine does.
 * Cycles back to the first sub-phase after the last (step 22.4). A phase
 * with no sub-phases is a no-op, unchanged from step 22.3.
 */
function tryAdvanceSubPhase(
  state: SimulationState,
  enemy: EnemyState,
  archetype: EnemyArchetype,
): boolean {
  const phase = currentPhaseOf(archetype, enemy);
  if (isResting(enemy) || !phase.subPhases || phase.subPhases.length === 0) return false;
  const subPhase = phase.subPhases[enemy.subPhaseIndex];
  if (
    state.elapsedSeconds - enemy.subPhaseEnteredAtSeconds <
    subPhase.durationSeconds
  )
    return false;
  const nextIndex = (enemy.subPhaseIndex + 1) % phase.subPhases.length;
  enterSubPhase(state, enemy, archetype, enemy.phaseIndex, nextIndex);
  return true;
}

/**
 * Debug panel's "next sub-phase" action (step 22.5, K12): advances past the
 * authored duration gate on command. A no-op when the active phase has no
 * sub-phases or the enemy rests.
 */
export function forceNextSubPhase(
  state: SimulationState,
  enemy: EnemyState,
  archetype: EnemyArchetype,
): void {
  const phase = currentPhaseOf(archetype, enemy);
  if (isResting(enemy) || !phase.subPhases || phase.subPhases.length === 0) return;
  const nextIndex = (enemy.subPhaseIndex + 1) % phase.subPhases.length;
  enterSubPhase(state, enemy, archetype, enemy.phaseIndex, nextIndex);
}

/**
 * Evaluated once per fixed step, after the weapon damage step (K09). Loops so
 * a single high-drain step can cross more than one threshold, applying every
 * crossed phase's entry effects in turn. Progression is monotonic: this never
 * re-enters the current phase or returns to an earlier one. Sub-phase cycling
 * (step 22.4) is then advanced for whichever phase is now active.
 */
export function applyPhaseTransitions(
  state: SimulationState,
  events?: SimulationEvent[],
): void {
  for (const enemy of state.enemies) {
    const archetype = archetypeOf(state.config, enemy.archetypeId);
    let advancedPhase = true;
    while (advancedPhase) advancedPhase = tryAdvancePhase(state, enemy, archetype, events);
    let advancedSubPhase = true;
    while (advancedSubPhase)
      advancedSubPhase = tryAdvanceSubPhase(state, enemy, archetype);
  }
}
