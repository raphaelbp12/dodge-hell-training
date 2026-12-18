import type { EnemyArchetype, PhaseSpec } from "../config/encounter/types";
import type { EnemyState, SimulationEvent } from "../models";
import {
  applyOwnerDerivedInstance,
  liveOwnedArchetypeCount,
} from "./enemies";
import { fireDueMarkedVolleys } from "./attacks";
import { pushSimulationEvent } from "./state";
import type { SimulationState } from "./state";
import { archetypeOf } from "../config/encounter/lookup";
import {
  createAttackClocks,
  currentPhaseOf,
  phaseAttacksFor,
  phaseSpawnsFor,
} from "./phase-queries";
import { derivedMarkPeriod } from "./marks";
import { nextDrillPhaseIndex } from "../config/drill";
import { roundingToleranceSeconds } from "./float-tolerance";
import {
  chooseVariantIndex,
  despawnExitedMinions,
  despawnPhaseEntryMinions,
  resolvePhaseEntrySpawns,
  resolveSpawns,
} from "./phase-spawns";
export {
  createAttackClocks,
  currentPhaseOf,
  activeAttacks,
  activeMovement,
} from "./phase-queries";
export { resolveEntrySpawns, updatePhaseSpawns } from "./phase-spawns";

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
  elapsedSeconds: number,
  events: SimulationEvent[] | undefined,
): void {
  if (enemy.healthHp === null || enemy.maxHealthHp === null) return;
  const beforeHp = enemy.healthHp;
  enemy.healthHp = phase.enterAtHpFraction * enemy.maxHealthHp;
  if (events === undefined || enemy.healthHp === beforeHp) return;
  const common = {
    enemyId: enemy.id,
    archetypeId: enemy.archetypeId,
    positionTiles: { ...enemy.positionTiles },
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
  despawnExitedMinions(state, enemy.id);
  const elapsedSeconds = state.elapsedSeconds;
  const phase = archetype.phases[phaseIndex];
  const subPhase = phase.subPhases?.[subPhaseIndex];
  if (!subPhase) throw new RangeError("Unknown sub-phase index");
  // A sub-phase never carries a variant choice.
  delete enemy.variantIndex;
  const phaseAttacks = phaseAttacksFor(phase, enemy);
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
  const derivedPeriodSeconds = derivedMarkPeriod([...phaseAttacks, ...subPhase.attacks]);
  enemy.attackClocks = [
    ...createAttackClocks(
      phaseAttacks,
      epochSeconds,
      enemy.phaseEnteredAtSeconds,
      derivedPeriodSeconds,
    ).map((clock) => {
      const previous = previousClocks.find((entry) => entry.attackId === clock.attackId)?.marks;
      return phaseContinues && clock.marks && previous
        ? { ...clock, marks: previous }
        : clock;
    }),
    ...createAttackClocks(subPhase.attacks, epochSeconds, elapsedSeconds, derivedPeriodSeconds),
  ];
  applyOwnerDerivedInstance(enemy, [...phaseAttacks, ...subPhase.attacks], subPhase.movement ?? phase.movement);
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
  enemy.phaseIndex = index;
  enemy.phaseEnteredAtSeconds = elapsedSeconds;
  enemy.phaseEnteredAtClockTicks = state.surviveClockTicks;
  enemy.movementPhaseRadians = 0;
  enemy.wanderTargetTiles = null;
  enemy.wanderRetargetAtSeconds = elapsedSeconds;
  delete enemy.retired;
  delete enemy.variantIndex;
  if (phase.variants !== undefined) {
    enemy.variantIndex = chooseVariantIndex(state, phase);
  }
  const variant =
    enemy.variantIndex === undefined
      ? undefined
      : phase.variants![enemy.variantIndex];
  const phaseAttacks = phaseAttacksFor(phase, enemy);
  const invulnerableOnEnterSeconds =
    variant?.invulnerableOnEnterSeconds ?? phase.invulnerableOnEnterSeconds;
  enemy.phaseSpawnSpawned = {};
  enemy.phaseSpawnFired = [];
  delete enemy.spawnsDestroyedExitAtSeconds;
  if (phase.healPerLivingMinion === undefined) delete enemy.phaseHealNextSeconds;
  else
    enemy.phaseHealNextSeconds =
      elapsedSeconds + phase.healPerLivingMinion.firstAfterSeconds;
  if (phase.subPhases && phase.subPhases.length > 0) {
    enterSubPhase(state, enemy, archetype, index, 0);
  } else {
    enemy.subPhaseIndex = 0;
    enemy.subPhaseEnteredAtSeconds = elapsedSeconds;
    enemy.invulnerableUntilSeconds =
      elapsedSeconds + invulnerableOnEnterSeconds;
    enemy.attackClocks = createAttackClocks(
      phaseAttacks,
      elapsedSeconds + phase.telegraphSeconds,
      elapsedSeconds,
    );
    applyOwnerDerivedInstance(enemy, phaseAttacks, phase.movement);
  }
  resolvePhaseEntrySpawns(state, enemy, phase);
  if (phase.retireOnEnter === true) enemy.retired = true;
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
  setHealthToPhaseEntry(enemy, archetype.phases[index], state.elapsedSeconds, events);
  delete enemy.selfHealIndex;
  enterPhase(state, enemy, archetype, index);
}

/** Advances one enemy by at most one phase; the caller loops to cross several thresholds in one step. */
function tryAdvancePhase(
  state: SimulationState,
  enemy: EnemyState,
  archetype: EnemyArchetype,
  events: SimulationEvent[] | undefined,
): boolean {
  if (enemy.retired) return false;
  const phase = currentPhaseOf(archetype, enemy);
  const nextIndex = enemy.phaseIndex + 1;
  const isFinalPhase = nextIndex >= archetype.phases.length;
  // DC-V59-26: a clock exit counts the survive clock, which a lit zone speeds, in whole ticks.
  const byDuration =
    phase.exitAfterClockSeconds === undefined
      ? phase.exitAfterSeconds !== null &&
        state.elapsedSeconds - enemy.phaseEnteredAtSeconds >= phase.exitAfterSeconds
      : state.surviveClockTicks - enemy.phaseEnteredAtClockTicks >=
        Math.round(phase.exitAfterClockSeconds / state.config.simulation.fixedStepSeconds);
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
  // The `true` form keeps Foundry's semantics; the object form tracks lost phase-spawned minions.
  const exitSpec = phase.exitWhenSpawnsDestroyed;
  let bySpawnsDestroyed = false;
  if (exitSpec === true) {
    const spawns = phaseSpawnsFor(phase, enemy);
    bySpawnsDestroyed =
      spawns !== null &&
      !state.enemies.some(
        (candidate) =>
          candidate.spawnedByEnemyId === enemy.id &&
          spawns.some((spawn) => spawn.archetypeId === candidate.archetypeId),
      );
  } else if (exitSpec !== undefined) {
    const spawns = phaseSpawnsFor(phase, enemy);
    if (spawns !== null) {
      const archetypeIds = new Set(spawns.map((spawn) => spawn.archetypeId));
      let lost = 0;
      for (const archetypeId of archetypeIds) {
        const spawned = enemy.phaseSpawnSpawned?.[archetypeId] ?? 0;
        const live = liveOwnedArchetypeCount(state, enemy.id, archetypeId);
        lost += spawned - live;
      }
      if (
        lost >= exitSpec.count &&
        enemy.spawnsDestroyedExitAtSeconds === undefined
      )
        enemy.spawnsDestroyedExitAtSeconds =
          state.elapsedSeconds + exitSpec.delaySeconds;
      if (enemy.spawnsDestroyedExitAtSeconds !== undefined) {
        const dueSeconds = enemy.spawnsDestroyedExitAtSeconds;
        bySpawnsDestroyed =
          state.elapsedSeconds +
            roundingToleranceSeconds(Math.max(state.elapsedSeconds, dueSeconds)) >=
          dueSeconds;
      }
    }
  }
  if (!byHealth && !byDuration && !bySpawnsDestroyed) return false;
  // K01/step 22.5: the one approved exception to the monotonic rule. Only the
  // primary enemy can be drilled; a phase-driven minion always advances
  // normally. Every jump uses the normal drill entry path.
  if (state.drill !== null && archetype.id === state.config.primaryArchetypeId) {
    const nextDrillIndex = nextDrillPhaseIndex(state.drill, enemy.phaseIndex);
    if (nextDrillIndex === null) {
      // The drilled segment ends here too, so its due marks fire first.
      fireDueMarkedVolleys(state, enemy);
      state.phase = "cleared";
      return false;
    }
    // `applyWeaponDamage` sets "cleared" when the primary reaches zero health;
    // that health-zero exit is the drill loop boundary, so the jump undoes it.
    const primaryHealthReachedZero = enemy.healthHp === 0;
    enterDrillPhase(state, enemy, archetype, nextDrillIndex, events);
    if (primaryHealthReachedZero && state.phase === "cleared")
      state.phase = "playing";
    return true;
  }
  if (isFinalPhase) return false;
  enterPhase(state, enemy, archetype, nextIndex);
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
  if (!phase.subPhases || phase.subPhases.length === 0) return false;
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
 * sub-phases.
 */
export function forceNextSubPhase(
  state: SimulationState,
  enemy: EnemyState,
  archetype: EnemyArchetype,
): void {
  const phase = currentPhaseOf(archetype, enemy);
  if (!phase.subPhases || phase.subPhases.length === 0) return;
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
  // Snapshot: entry spawns may append enemies, and retired enemies are removed at the end.
  for (const enemy of [...state.enemies]) {
    if (enemy.retired) continue;
    const archetype = archetypeOf(state.config, enemy.archetypeId);
    let advancedPhase = true;
    while (advancedPhase && !enemy.retired)
      advancedPhase = tryAdvancePhase(state, enemy, archetype, events);
    if (enemy.retired) continue;
    let advancedSubPhase = true;
    while (advancedSubPhase)
      advancedSubPhase = tryAdvanceSubPhase(state, enemy, archetype);
  }
  if (state.enemies.some((enemy) => enemy.retired))
    state.enemies = state.enemies.filter((enemy) => !enemy.retired);
}
