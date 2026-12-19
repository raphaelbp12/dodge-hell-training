import type { AttackClockState, EnemyState } from "../models";
import type {
  AttackMarks,
  AttackSpec,
  EnemyArchetype,
  MovementSpec,
  PhaseSpec,
} from "../config/encounter/types";
import { derivedMarkPeriod } from "./marks";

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

/** Gap E19: whether the enemy's phase has ended and its next one waits for `restSeconds` to pass. */
export function isResting(enemy: EnemyState): boolean {
  return enemy.restUntilTick !== undefined;
}

/** Resolves one enemy's currently active phase; while it rests, the phase that just ended. */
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
 * exactly as step 22.3 left it. A resting enemy has none.
 */
export function activeAttacks(
  archetype: EnemyArchetype,
  enemy: EnemyState,
): readonly AttackSpec[] {
  if (isResting(enemy)) return [];
  const phase = currentPhaseOf(archetype, enemy);
  if (!phase.subPhases || phase.subPhases.length === 0) return phase.attacks;
  return [...phase.attacks, ...phase.subPhases[enemy.subPhaseIndex].attacks];
}

/**
 * The active movement (step 22.4): the active sub-phase's override when it
 * authors one, otherwise the phase's own movement - unchanged from step 22.3
 * for a phase with no sub-phases. A resting enemy stands still.
 */
export function activeMovement(
  archetype: EnemyArchetype,
  enemy: EnemyState,
): MovementSpec {
  if (isResting(enemy)) return { kind: "stationary" };
  const phase = currentPhaseOf(archetype, enemy);
  const subPhase = phase.subPhases?.[enemy.subPhaseIndex];
  return subPhase?.movement ?? phase.movement;
}
