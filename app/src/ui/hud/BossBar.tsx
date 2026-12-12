import type { CSSProperties } from "react";
import type { EncounterView } from "../../game/phaser/encounter";
import type { LadderPhase } from "../PhaseLadder";
import styles from "./BossBar.module.css";

type Props = {
  view: EncounterView;
  displayName: string;
  phases: readonly LadderPhase[];
  /** Replaces the phase row under the bar, for a challenge fight's goal against the boss's health. */
  caption?: Readonly<{ label: string; value: string }> | null;
};

const percent = (fraction: number) => `${Math.max(0, Math.min(1, fraction)) * 100}%`;

/**
 * The action-game boss bar over the top of the playfield. Decorative: the
 * accessible boss progress lives in the rail. Texts are drawn from data
 * attributes so they never duplicate text the rail already exposes.
 */
export function BossBar({ view, displayName, phases, caption = null }: Props) {
  const fraction = view.bossHealthFraction;
  return (
    <div className={styles.bossBar} aria-hidden="true">
      <div className={styles.name} data-text={displayName} />
      {fraction !== null && (
        <div className={styles.track}>
          <div className={styles.ghost} style={{ width: percent(fraction) }} />
          <div className={styles.fill} style={{ width: percent(fraction) }} />
          {view.phaseEndsAtFraction !== null && (
            <div
              className={styles.notch}
              style={{ left: percent(view.phaseEndsAtFraction) }}
            />
          )}
        </div>
      )}
      <div className={styles.phaseRow}>
        {phases.length > 1 && !caption && (
          <span className={styles.pips}>
            {phases.map((phase) => (
              <span
                key={phase.index}
                className={styles.pip}
                data-state={
                  phase.index === view.phaseIndex
                    ? "current"
                    : phase.index < view.phaseIndex
                      ? "done"
                      : "upcoming"
                }
                style={
                  {
                    "--pip-colour": `var(--telegraph-${phase.telegraphColor})`,
                  } as CSSProperties
                }
              />
            ))}
          </span>
        )}
        {caption ? (
          <span className={styles.goal} data-text={caption.label} data-value={caption.value} />
        ) : (
          <span className={styles.phase} data-text={view.phaseLabel} />
        )}
      </div>
    </div>
  );
}
