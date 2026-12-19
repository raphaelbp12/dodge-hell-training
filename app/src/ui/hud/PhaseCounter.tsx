import type { EncounterView } from "../../game/phaser/encounter";
import { formatMultiplier, formatSeconds } from "../format";
import { PHASE_COUNTER_SEGMENTS, filledSegments, phaseNameOf } from "./phaseSegments";
import styles from "./PhaseCounter.module.css";

function stateOf(index: number, filled: number): "done" | "head" | "ahead" {
  if (index < filled) return "done";
  return index === filled ? "head" : "ahead";
}

/**
 * DC-V59-28: the progress of a phase that ends on the survive clock, in the top left corner of the
 * playfield: the phase's name over a row of bars that fill as its clock runs. Decorative: the rail
 * exposes the time and the phase to assistive technology.
 */
export function PhaseCounter({ view }: { view: EncounterView }) {
  if (view.phaseClockSeconds === null) return null;
  const filled = filledSegments(view.phaseProgress);
  // Training lights the zone but does not speed the clock, so the counter follows the clock, not the zone.
  const lit = view.surviveClockMultiplier > 1;
  return (
    <div className={styles.counter} aria-hidden="true" data-lit={lit ? "true" : undefined}>
      <div className={styles.name}>{phaseNameOf(view.phaseLabel)}</div>
      <div className={styles.segments}>
        {Array.from({ length: PHASE_COUNTER_SEGMENTS }, (_, index) => (
          <span key={index} data-state={stateOf(index, filled)} />
        ))}
      </div>
      <div className={styles.caption}>
        <span>
          Phase {view.phaseIndex + 1} of {view.phaseCount}
        </span>
        <span>
          {lit && <b>{formatMultiplier(view.surviveClockMultiplier)}</b>}
          {formatSeconds((1 - view.phaseProgress) * view.phaseClockSeconds, 1)}
        </span>
      </div>
    </div>
  );
}
