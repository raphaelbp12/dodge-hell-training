import type { CSSProperties } from "react";
import type { EncounterView } from "../../game/phaser/encounter";
import type { LadderPhase } from "../PhaseLadder";
import styles from "./BossBar.module.css";

type Props = {
  view: EncounterView;
  displayName: string;
  phases: readonly LadderPhase[];
};

const percent = (fraction: number) => `${Math.max(0, Math.min(1, fraction)) * 100}%`;

/**
 * The action-game boss bar over the top of the playfield. Decorative: the
 * accessible boss progress lives in the rail. Texts are drawn from data
 * attributes so they never duplicate text the rail already exposes.
 */
export function BossBar({ view, displayName, phases }: Props) {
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
        {phases.length > 1 && (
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
        <span className={styles.phase} data-text={view.phaseLabel} />
      </div>
    </div>
  );
}
