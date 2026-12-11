import type { AttackCadence } from "../config/encounter/types";
import type { AuthoredCooldownStepRamp } from "../config/validate/attack";

/**
 * Absorbs the float error of a nominal fire time accumulated by repeated
 * addition, so a step event that lands exactly on a rearm counts as reached.
 */
const STEP_EVENT_TOLERANCE_SECONDS = 1e-9;

/**
 * The total shortening a stepped cooldown ramp has reached `offsetSeconds`
 * after the attack's timing origin (DC-V45-15 cadence): one quantum per step
 * event, the first at `startSeconds` and then every `everySeconds`, capped at
 * `maxShortenSeconds`. Callers apply it only when scheduling a future rearm.
 */
export function steppedShortenSeconds(
  ramp: AuthoredCooldownStepRamp,
  offsetSeconds: number,
): number {
  const sinceStart = offsetSeconds - ramp.startSeconds + STEP_EVENT_TOLERANCE_SECONDS;
  if (sinceStart < 0) return 0;
  const events = Math.floor(sinceStart / ramp.everySeconds) + 1;
  return Math.min(ramp.maxShortenSeconds, events * ramp.shortenSeconds);
}

/** The cooldown shortening a cadence's stepped or linear ramp has reached `sinceEpochSeconds` after its epoch (0 without a ramp). */
export function cooldownShortenSeconds(
  cadence: Pick<AttackCadence, "cooldownRamp" | "cooldownStepRamp">,
  sinceEpochSeconds: number,
): number {
  const { cooldownRamp, cooldownStepRamp } = cadence;
  if (cooldownStepRamp !== undefined) return steppedShortenSeconds(cooldownStepRamp, sinceEpochSeconds);
  if (cooldownRamp === undefined) return 0;
  return Math.min(
    cooldownRamp.maxShortenSeconds,
    cooldownRamp.shortenSecondsPerSecond *
      Math.max(0, sinceEpochSeconds - cooldownRamp.startSeconds),
  );
}
