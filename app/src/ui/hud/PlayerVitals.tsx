import { useState } from "react";
import { PALADIN_STATS } from "../../game/config/stats";
import { CONDITION_LABELS } from "../../game/simulation/conditions";
import type { EncounterView } from "../../game/phaser/encounter";
import { healthPercent } from "../format";
import { EMPTY_STREAK, nextStreak, replayStreak } from "./streak";
import styles from "./PlayerVitals.module.css";

/** Below this health fraction the bar pulses; matches the playfield danger edge. */
const LOW_HEALTH_FRACTION = 0.25;

/**
 * Slim player vitals at the bottom edge of the playfield. Decorative: the
 * accessible health meter and conditions live in the rail, so texts come from
 * data attributes and never duplicate them for assistive tech or text queries.
 */
export function PlayerVitals({
  view,
  showStreak = true,
}: {
  view: EncounterView;
  showStreak?: boolean;
}) {
  // React's "adjust state while rendering" pattern: one update per new sample.
  // The sampled time is stored as given: rebuilding it from the streak's own
  // floats does not always compare equal, and the update would never settle.
  const [last, setLast] = useState({ streak: EMPTY_STREAK, elapsedSeconds: 0 });
  let streak = last.streak;
  // A replay seeks, so its streak is computed from the view alone and never accumulated.
  if (
    !view.playback &&
    (last.elapsedSeconds !== view.elapsedSeconds || streak.hitsTaken !== view.hitsTaken)
  ) {
    streak = nextStreak(streak, view.elapsedSeconds, view.hitsTaken);
    setLast({ streak, elapsedSeconds: view.elapsedSeconds });
  }
  const shownStreak = view.playback ? replayStreak(view.playback) : streak;
  const percent = healthPercent(view.healthHp, PALADIN_STATS.healthHp);
  const low = view.healthHp / PALADIN_STATS.healthHp < LOW_HEALTH_FRACTION;
  return (
    <div className={styles.vitals} aria-hidden="true">
      {view.conditions.length > 0 && (
        <div className={styles.chips}>
          {view.conditions.map((condition) => (
            <span
              key={condition.key}
              className={styles.chip}
              data-inert={condition.inert || undefined}
              data-text={CONDITION_LABELS[condition.key]}
            />
          ))}
        </div>
      )}
      <div className={styles.bar} data-low={low || undefined}>
        <div className={styles.trail} style={{ width: `${percent}%` }} />
        <div className={styles.fill} style={{ width: `${percent}%` }} />
        {view.hitsTaken > 0 && <div key={view.hitsTaken} className={styles.flash} />}
        <span
          className={styles.hp}
          data-text={`${Math.ceil(view.healthHp)} / ${PALADIN_STATS.healthHp}`}
        />
      </div>
      {showStreak && (
        <div
          className={styles.streak}
          data-text={`Untouched ${shownStreak.currentSeconds.toFixed(1)} s`}
          data-best={`Best ${shownStreak.bestSeconds.toFixed(1)} s`}
        />
      )}
    </div>
  );
}
