import type { ReactNode, RefObject } from "react";
import type { EncounterView } from "../game/phaser/encounter";
import { PALADIN_STATS } from "../game/config/stats";
import { ConditionList } from "./ConditionList";
import { PhaseLadder, type LadderPhase } from "./PhaseLadder";
import {
  bossHealthPercent,
  formatSeconds,
  formatZoom,
  healthPercent,
} from "./format";
import type { ChallengeSession } from "./challengeSession";
import styles from "../App.module.css";

type Props = {
  view: EncounterView;
  displayName: string;
  phases: readonly LadderPhase[];
  phaseOpen: boolean;
  phaseButton: RefObject<HTMLButtonElement | null>;
  onPhases: () => void;
  onResume: () => void;
  onRetry: () => void;
  onHome: () => void;
  onControls: () => void;
  /** Playback shows Stop only (D-46-6). */
  replay?: boolean;
  /** The Debug button and Mute checkbox, owned by `App` so refs and handlers match Home. */
  sessionTools: ReactNode;
  /** A challenge entry: its HUD line and countdown replace the Phases button (DC-V54-27, DC-V54-28). */
  challenge?: Pick<ChallengeSession, "entryLine" | "surviveSeconds">;
};

const statusText = (view: EncounterView) =>
  view.status === "ended"
    ? view.result?.outcome === "cleared"
      ? "Boss defeated"
      : "Defeated"
    : view.status === "paused"
      ? "Paused"
      : view.status === "countdown"
        ? "Starting"
        : "Active";


/**
 * The live HUD: a left rail from 1100 px up, a compact top band below. Every
 * row has a fixed height so the arena beside or under it never resizes
 * during a session.
 */
export function SessionRail({
  view,
  displayName,
  phases,
  phaseOpen,
  phaseButton,
  onPhases,
  onResume,
  onRetry,
  onHome,
  onControls,
  replay = false,
  sessionTools,
  challenge,
}: Props) {
  const hpPercent = healthPercent(view.healthHp, PALADIN_STATS.healthHp);
  return (
    <div className={styles.rail} aria-label="Session HUD">
      <div className={styles.railHead}>
        <h1 className={styles.railName}>{displayName}</h1>
        <span role="status" aria-label="Session status">
          {statusText(view)}
        </span>
      </div>
      {view.bossHealthFraction !== null && (
        <div className={styles.bossBar}>
          <meter
            aria-label="Boss progress"
            min={0}
            max={1}
            value={view.bossHealthFraction}
          />
          <span>{bossHealthPercent(view.bossHealthFraction)}%</span>
        </div>
      )}
      {view.phaseCount > 1 && <PhaseLadder phases={phases} view={view} />}
      <div className={styles.vitals}>
        <span className={styles.health}>
          <span className={styles.hpTrack}>
            <span
              className={styles.hpTrail}
              style={{ width: `${hpPercent}%` }}
              aria-hidden="true"
            />
            <meter
              aria-label="Health"
              min={0}
              max={PALADIN_STATS.healthHp}
              value={view.healthHp}
            />
          </span>
          <span className={styles.hpText}>
            {Math.ceil(view.healthHp)} / {PALADIN_STATS.healthHp} HP
          </span>
        </span>
        <span className={styles.clock}>
          <output aria-label="Survival time" aria-live="off">
            {formatSeconds(view.elapsedSeconds, 1)}
          </output>
          <span>{view.hitsTaken} hits</span>
          {challenge && (
            <>
              <span aria-label="Challenge entry">{challenge.entryLine}</span>
              {challenge.surviveSeconds !== null && (
                <output aria-label="Time remaining" aria-live="off">
                  {formatSeconds(Math.max(0, challenge.surviveSeconds - view.elapsedSeconds), 1)}
                </output>
              )}
            </>
          )}
        </span>
        <span aria-label="Primary stats" className={styles.stats}>
          <span>{PALADIN_STATS.vitality} VIT</span>
          <span>{PALADIN_STATS.speed} SPD</span>
          <span>{PALADIN_STATS.defense} DEF</span>
        </span>
      </div>
      <div className={styles.railConditions}>
        {view.debug && (
          <span className={styles.debugBadge}>Debug attempt / not saved</span>
        )}
        <ConditionList conditions={view.conditions} showHints />
      </div>
      <p className={styles.zoomReadout}>
        Zoom {formatZoom(view.zoom)}x <kbd>O</kbd> <kbd>P</kbd>
      </p>
      <div className={styles.railFooter}>
        <div
          className={`${styles.actions} ${view.result ? styles.hiddenActions : ""}`}
          inert={!!view.result}
          aria-hidden={!!view.result}
        >
          {replay ? (
            <button type="button" onClick={onHome}>
              Stop
            </button>
          ) : (
            <>
              {!challenge && (
                <button
                  ref={phaseButton}
                  type="button"
                  aria-expanded={phaseOpen}
                  aria-controls={phaseOpen ? "phase-selector" : undefined}
                  onClick={onPhases}
                >
                  Phases
                </button>
              )}
              <button
                type="button"
                disabled={view.status !== "paused"}
                onClick={onResume}
              >
                Resume
              </button>
              <button type="button" onClick={onRetry}>
                Retry
              </button>
              <button type="button" onClick={onHome}>
                Home
              </button>
              <button type="button" onClick={onControls}>
                Controls
              </button>
            </>
          )}
        </div>
        <div className={styles.sessionTools}>{sessionTools}</div>
      </div>
    </div>
  );
}
