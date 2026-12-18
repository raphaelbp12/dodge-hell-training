import type { AttackClockState, EnemyState } from "../models";
import type {
  AttackMarks,
  AttackSpec,
  EnemyArchetype,
  MovementSpec,
  PhaseSpawnSpec,
  PhaseSpec,
  PhaseVariantSpec,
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

/** Resolves one enemy's currently active phase. */
export function currentPhaseOf(
  archetype: EnemyArchetype,
  enemy: EnemyState,
): PhaseSpec {
  return archetype.phases[enemy.phaseIndex];
}

/** The chosen variant of the active phase, if this enemy has one. */
export function activePhaseVariant(
  phase: PhaseSpec,
  enemy: EnemyState,
): PhaseVariantSpec | undefined {
  if (phase.variants === undefined || enemy.variantIndex === undefined) return undefined;
  return phase.variants[enemy.variantIndex];
}

/** The active phase's attacks: its chosen variant's attacks when it has variants, else its own. */
export function phaseAttacksFor(
  phase: PhaseSpec,
  enemy: EnemyState,
): readonly AttackSpec[] {
  const variant = activePhaseVariant(phase, enemy);
  return variant === undefined ? phase.attacks : variant.attacks;
}

/** The active phase's phase-level spawns: its chosen variant's spawns when it has variants, else its own. */
export function phaseSpawnsFor(
  phase: PhaseSpec,
  enemy: EnemyState,
): readonly PhaseSpawnSpec[] | null {
  const variant = activePhaseVariant(phase, enemy);
  return variant === undefined ? phase.spawns : variant.spawns;
}

/**
 * The active attack set (step 22.4): the phase's own (or chosen variant's)
 * attacks, then the active sub-phase's, in that order, so clock and shard
 * ordering stays deterministic.
 */
export function activeAttacks(
  archetype: EnemyArchetype,
  enemy: EnemyState,
): readonly AttackSpec[] {
  const phase = currentPhaseOf(archetype, enemy);
  const phaseAttacks = phaseAttacksFor(phase, enemy);
  if (!phase.subPhases || phase.subPhases.length === 0) return phaseAttacks;
  return [...phaseAttacks, ...phase.subPhases[enemy.subPhaseIndex].attacks];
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
