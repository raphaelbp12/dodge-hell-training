import type { RefObject } from "react";
import type { EncounterView } from "../game/phaser/encounter";
import { PALADIN_STATS } from "../game/config/stats";
import { ConditionList } from "./ConditionList";
import { PhaseLadder, type LadderPhase } from "./PhaseLadder";
import { FullscreenButton } from "./hud/FullscreenButton";
import {
  bossHealthPercent,
  formatSeconds,
  formatZoom,
  healthPercent,
} from "./format";
import { RailGoal } from "./challenge/ChallengeHud";
import type { ChallengeSession } from "./challengeSession";
import styles from "../App.module.css";
import { useOptions } from "./options/OptionsContext";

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
  /** Called after a fullscreen toggle, to give the game back its focus. */
  onFullscreenDone?: () => void;
  /** Playback: the rail shows Stop and Options only; the transport bar holds the other controls. */
  replay?: boolean;
  /** A challenge entry: its run block replaces the ladder and the Phases button (DC-V54-27, DC-V54-28). */
  challenge?: ChallengeSession;
};

const statusText = (view: EncounterView, challenge: boolean) =>
  view.status === "ended"
    ? view.result?.outcome === "cleared"
      ? // A challenge entry can end on the clock or on a phase, with the boss alive.
        challenge
        ? "Goal met"
        : "Boss defeated"
      : // Under the boss's name, "Defeated" read as the boss's defeat.
        "You died"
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
  onFullscreenDone = () => {},
  replay = false,
  challenge,
}: Props) {
  const { keys } = useOptions().options;
  const hpPercent = healthPercent(view.healthHp, PALADIN_STATS.healthHp);
  // The styles drop what a run makes redundant: on a survive fight, the time survived beside the time left.
  // A replay has no result panel: the ended section carries Stop, so the rail's Stop hides only then.
  const finished = replay ? !!view.playback?.atEnd : !!view.result;
  const kind = challenge && (challenge.goal.surviveSeconds === null ? "defeat" : "survive");
  return (
    <div className={styles.rail} aria-label="Session HUD" data-challenge={kind}>
      <div className={styles.railHead}>
        <h1 className={styles.railName}>{displayName}</h1>
        <span role="status" aria-label="Session status">
          {statusText(view, !!challenge)}
        </span>
      </div>
      {challenge && <RailGoal challenge={challenge} view={view} />}
      {view.bossHealthFraction !== null && !challenge && (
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
      {view.phaseCount > 1 && !challenge && <PhaseLadder phases={phases} view={view} />}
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
        </span>
        <span aria-label="Primary stats" className={styles.stats}>
          <span>{PALADIN_STATS.vitality} VIT</span>
          <span>{view.playerSpeedStat} SPD</span>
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
        Zoom {formatZoom(view.zoom)}x <kbd>{keys.zoomOut.label}</kbd> <kbd>{keys.zoomIn.label}</kbd>
      </p>
      <div className={styles.railFooter}>
        {!finished && (
          <span className={styles.railLabel} aria-hidden="true" data-text="Menu" />
        )}
        <div
          className={`${styles.actions} ${finished ? styles.hiddenActions : ""}`}
          inert={finished}
          aria-hidden={finished}
        >
          {replay ? (
            <>
              <button type="button" onClick={onHome}>
                Stop
              </button>
              <button type="button" onClick={onControls}>
                Options
              </button>
            </>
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
                Resume <kbd aria-hidden="true">Esc</kbd>
              </button>
              {/* A challenge has no retry of one fight: both leave the run (DC-V54-16). */}
              <button type="button" onClick={onRetry}>
                {challenge ? "Restart run" : "Retry"} <kbd aria-hidden="true">{keys.retry.label}</kbd>
              </button>
              <button type="button" onClick={onHome}>
                {challenge ? "Quit run" : "Home"}
              </button>
              <button type="button" onClick={onControls}>
                Options <kbd aria-hidden="true">K</kbd>
              </button>
              <FullscreenButton onDone={onFullscreenDone} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
