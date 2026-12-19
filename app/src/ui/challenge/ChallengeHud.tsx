import type { EncounterView } from "../../game/phaser/encounter";
import type { ChallengeSession } from "../challengeSession";
import { bossHealthPercent, formatMultiplier, formatSeconds } from "../format";
import { healthGoalProgress, type ChallengeGoal } from "./goal";
import appStyles from "../../App.module.css";
import styles from "./Challenge.module.css";

type PipsProps = {
  count: number;
  /** Fights cleared, counted from the first. */
  cleared: number;
  /** Zero-based fight being played, when a run is on. */
  current?: number | null;
  /** The current fight ended the run. */
  lost?: boolean;
};

/** One pip per fight of a playlist. Decorative: the count beside it is always in text. */
export function RunPips({ count, cleared, current = null, lost = false }: PipsProps) {
  return (
    <span className={styles.pips} aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <span
          key={index}
          data-state={index < cleared ? "done" : index !== current ? "ahead" : lost ? "lost" : "current"}
        />
      ))}
    </span>
  );
}

/** The goal as the countdown and pause overlays state it: read before the bullets, not among them. */
export function GoalCall({ goal, underPlate = false }: { goal: ChallengeGoal; underPlate?: boolean }) {
  return (
    <div className={`${styles.goalCall} ${underPlate ? styles.underPlate : ""}`}>
      <div className={styles.goalKicker}>Goal</div>
      <strong>{goal.title}</strong>
      <div className={styles.goalHint}>{goal.hint}</div>
    </div>
  );
}

// Declarations, not module-level arrows: Stryker counts the creation of an arrow as code no test runs.
function remainingOf(surviveSeconds: number, view: EncounterView) {
  return Math.max(0, surviveSeconds - view.surviveClockSeconds);
}

function percent(fraction: number) {
  return `${fraction * 100}%`;
}

/** The rail's run block: where the run stands, the fight's goal and how far it is from met. */
export function RailGoal({ challenge, view }: { challenge: ChallengeSession; view: EncounterView }) {
  const { goal, entryNumber, entryCount, runStatus } = challenge;
  const won = runStatus === "entry-cleared" || runStatus === "complete";
  return (
    <div className={appStyles.railGoal} data-ended={view.result ? "" : undefined}>
      <span className={appStyles.railEntry}>
        <span aria-label="Challenge entry">{challenge.entryLine}</span>
        <RunPips
          count={entryCount}
          cleared={won ? entryNumber : entryNumber - 1}
          current={entryNumber - 1}
          lost={runStatus === "failed"}
        />
      </span>
      <span className={appStyles.railGoalKicker}>Goal</span>
      <strong>{goal.title}</strong>
      {goal.surviveSeconds !== null && (
        <>
          <output aria-label="Time remaining" aria-live="off">
            {formatSeconds(remainingOf(goal.surviveSeconds, view), 1)}
            {view.surviveZone?.clockMultiplier != null && <b className={appStyles.railGoalKicker}> {formatMultiplier(view.surviveZone.clockMultiplier)}</b>}
          </output>
          <span className={appStyles.railGoalTrack} aria-hidden="true">
            <span style={{ width: percent(remainingOf(goal.surviveSeconds, view) / goal.surviveSeconds) }} />
          </span>
        </>
      )}
      {goal.health && view.bossHealthFraction !== null && (
        <>
          <span className={appStyles.railGoalTarget}>Boss at {bossHealthPercent(view.bossHealthFraction)}%</span>
          {/* Fills as the boss is cut down, from this fight's starting health to its goal. */}
          <span className={appStyles.railGoalTrack} aria-hidden="true">
            <span style={{ width: percent(healthGoalProgress(goal.health, view.bossHealthFraction ?? 1)) }} />
          </span>
          {/* The ends of the track, so an empty one reads as distance to go and not as a dead bar. */}
          <span className={appStyles.railGoalEnds} aria-hidden="true">
            <span>{bossHealthPercent(goal.health.from)}%</span>
            <span>{bossHealthPercent(goal.health.to)}%</span>
          </span>
        </>
      )}
      {/* The how-to is for before the fight and for a pause; mid-fight it is one more thing to read. */}
      {(view.status === "countdown" || view.status === "paused") && <small>{goal.hint}</small>}
    </div>
  );
}

/**
 * Over the top of the playfield on a survive fight, where a defeat fight has the boss bar: the time
 * left is the progress that matters. Decorative: the rail exposes the same time to assistive technology.
 */
export function SurviveBar({ displayName, surviveSeconds, view }: { displayName: string; surviveSeconds: number; view: EncounterView }) {
  const remaining = remainingOf(surviveSeconds, view);
  return (
    <div className={styles.surviveBar} aria-hidden="true">
      <div className={styles.surviveName}>{displayName}</div>
      <div className={styles.surviveTrack}>
        <div style={{ width: percent(remaining / surviveSeconds) }} />
      </div>
      <div className={styles.surviveLabel}>
        Survive <b>{formatSeconds(remaining, 1)}</b>
        {view.surviveZone?.clockMultiplier != null && <b> {formatMultiplier(view.surviveZone.clockMultiplier)}</b>}
      </div>
    </div>
  );
}
