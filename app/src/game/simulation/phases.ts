import { archetypeOf } from "../config/encounter/lookup";
import { nextDrillPhaseIndex } from "../config/drill";
import type { AttackMarks, AttackSpec, EnemyArchetype, MovementSpec, PhaseSpawnSpec, PhaseSpec } from "../config/encounter/types";
import type { AttackClockState, EnemyState, SimulationEvent } from "../models";
import { derivedMarkPeriod } from "./marks";
import { arenaInradiusTiles, pointOnRing } from "./geometry";
import {
  createEnemy,
  fireDueMarkedVolleys,
  pushSimulationEvent,
  type SimulationState,
} from "./simulation";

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

/** Plan V30 D-30-6: the marks with their authored period, else the segment's derived one. */
function resolvedMarks(marks: AttackMarks, derivedPeriodSeconds: number | undefined): AttackMarks {
  const periodSeconds = marks.periodSeconds ?? derivedPeriodSeconds;
  return periodSeconds === undefined ? marks : { ...marks, periodSeconds };
}

/**
 * One clock per authored attack, anchored at `epochSeconds`. The telegraph is
 * implemented by this anchor alone (step 22.3): a phase entry anchors the
 * epoch at `phaseEnteredAtSeconds + telegraphSeconds`, so each attack's own
 * `initialDelaySeconds` adds on top without a separate firing gate.
 */
export function createAttackClocks(
  attacks: readonly AttackSpec[],
  epochSeconds: number,
  entrySeconds: number,
  derivedPeriodSeconds: number | undefined = derivedMarkPeriod(attacks),
): AttackClockState[] {
  return attacks.map((attack) => ({
    attackId: attack.id,
    epochSeconds,
    volleysAtEpoch: 0,
    initialDelaySeconds: attack.cadence?.initialDelaySeconds ?? 0,
    // Offsets are at least 0, so -1 lets the first step fire a volley at entry.
    ...(attack.marks === undefined
      ? {}
      : { marks: { entrySeconds, throughOffsetSeconds: -1, resolved: resolvedMarks(attack.marks, derivedPeriodSeconds) } }),
    rotationEpochSeconds: epochSeconds,
    rotationPhaseAtEpoch:
      attack.pattern.kind === "ring" ? attack.pattern.initialPhaseRadians : 0,
    ringPhaseRadians:
      attack.pattern.kind === "ring" ? attack.pattern.initialPhaseRadians : 0,
    volleysFired: 0,
  }));
}

/** Resolves one enemy's currently active phase. */
export function currentPhaseOf(
  archetype: EnemyArchetype,
  enemy: EnemyState,
): PhaseSpec {
  return archetype.phases[enemy.phaseIndex];
}

/**
 * The active attack set (step 22.4): the phase's own attacks, then the
 * active sub-phase's, in that order, so clock and shard ordering stays
 * deterministic. A phase with no sub-phases returns just its own attacks,
 * exactly as step 22.3 left it.
 */
export function activeAttacks(
  archetype: EnemyArchetype,
  enemy: EnemyState,
): readonly AttackSpec[] {
  const phase = currentPhaseOf(archetype, enemy);
  if (!phase.subPhases || phase.subPhases.length === 0) return phase.attacks;
  return [...phase.attacks, ...phase.subPhases[enemy.subPhaseIndex].attacks];
}

/**
 * The active movement (step 22.4): the active sub-phase's override when it
 * authors one, otherwise the phase's own movement - unchanged from step 22.3
 * for a phase with no sub-phases.
 */
export function activeMovement(
  archetype: EnemyArchetype,
  enemy: EnemyState,
): MovementSpec {
  const phase = currentPhaseOf(archetype, enemy);
  const subPhase = phase.subPhases?.[enemy.subPhaseIndex];
  return subPhase?.movement ?? phase.movement;
}

/**
 * Removes every enemy `ownerId` spawned with `despawnOnExit` set (K: the
 * source's Killer Bees despawning when the Queen switches attacks). Their
 * already-fired shards are untouched - they expire on their own lifetimes,
 * exactly as the once-fired rules require.
 */
function despawnExitedMinions(state: SimulationState, ownerId: number): void {
  state.enemies = state.enemies.filter(
    (enemy) => !(enemy.spawnedByEnemyId === ownerId && enemy.despawnOnExit),
  );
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
  const currentMinions = state.enemies.filter(
    (enemy) => enemy.spawnedByEnemyId !== null,
  ).length;
  const toSpawn = Math.min(
    spec.count,
    Math.max(0, state.config.maxConcurrentMinions - currentMinions),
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
      },
    );
    if (instance?.headingDegrees !== undefined)
      minion.headingRadians = (instance.headingDegrees * Math.PI) / 180;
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
  despawnExitedMinions(state, enemy.id);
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
    ).map((clock) => {
      const previous = previousClocks.find((entry) => entry.attackId === clock.attackId)?.marks;
      return phaseContinues && clock.marks && previous
        ? { ...clock, marks: previous }
        : clock;
    }),
    ...createAttackClocks(subPhase.attacks, epochSeconds, elapsedSeconds, derivedPeriodSeconds),
  ];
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
  }
  resolveSpawns(state, enemy, phase.spawns);
}

/**
 * Enters a phase for drill mode (step 22.5): resets health to that phase's
 * own entry fraction first, since a drill run never actually drained the
 * phases it skipped, then enters through the normal mechanism so clocks,
 * telegraph, invulnerability and spawns all apply exactly as a real entry
 * would. Shared by `createSimulation`'s drill start, every drill jump, and
 * the debug panel's phase jump.
 */
export function enterDrillPhase(
  state: SimulationState,
  enemy: EnemyState,
  archetype: EnemyArchetype,
  index: number,
  events?: SimulationEvent[],
): void {
  setHealthToPhaseEntry(enemy, archetype.phases[index], state.elapsedSeconds, events);
  enterPhase(state, enemy, archetype, index);
}

/** Advances one enemy by at most one phase; the caller loops to cross several thresholds in one step. */
function tryAdvancePhase(
  state: SimulationState,
  enemy: EnemyState,
  archetype: EnemyArchetype,
  events: SimulationEvent[] | undefined,
): boolean {
  const phase = currentPhaseOf(archetype, enemy);
  const nextIndex = enemy.phaseIndex + 1;
  const isFinalPhase = nextIndex >= archetype.phases.length;
  const byDuration =
    phase.exitAfterSeconds !== null &&
    state.elapsedSeconds - enemy.phaseEnteredAtSeconds >= phase.exitAfterSeconds;
  // A scripted phase's own exitAfterSeconds is a minimum dwell time, not just
  // an alternate trigger: health-based advance is gated on it too, so a
  // duplicated threshold (K09, e.g. the Killer Bee Queen's phase 6 into 7)
  // cannot fire the instant the next phase's fraction happens to already
  // match. A phase with no exitAfterSeconds is ungated, unchanged from before.
  const minimumDurationElapsed = phase.exitAfterSeconds === null || byDuration;
  // The final authored phase has no next threshold; its health-zero boundary
  // is the exit a drill can loop (R05).
  const byHealth = isFinalPhase
    ? healthFraction(enemy) <= 0
    : minimumDurationElapsed &&
      healthFraction(enemy) <= archetype.phases[nextIndex].enterAtHpFraction;
  if (!byHealth && !byDuration) return false;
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
  for (const enemy of state.enemies) {
    const archetype = archetypeOf(state.config, enemy.archetypeId);
    let advancedPhase = true;
    while (advancedPhase) advancedPhase = tryAdvancePhase(state, enemy, archetype, events);
    let advancedSubPhase = true;
    while (advancedSubPhase)
      advancedSubPhase = tryAdvanceSubPhase(state, enemy, archetype);
  }
}
