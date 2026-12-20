import { useState, type RefObject } from "react";
import { DEBUG_RULES_VERSION } from "../game/config/debug";
import type { EncounterConfig } from "../game/config/encounter";
import type { EncounterView } from "../game/phaser/encounter";
import type { HistorySnapshot } from "../storage/attempts";
import type { ReplayFile } from "../game/replay/replay";
import { DiscordCard } from "./DiscordCard";
import { downloadReplay } from "./downloadReplay";
import { History } from "./History";
import { compareResult, selectedRulesVersion } from "./historyModel";
import { bossHealthPercent, formatSeconds } from "./format";
import { RunOutcome } from "./challenge/RunOutcome";
import type { ChallengeSession } from "./challengeSession";
import styles from "../App.module.css";
import { useOptions } from "./options/OptionsContext";

type Props = {
  view: EncounterView;
  config: EncounterConfig;
  displayName: string;
  historySnapshot: HistorySnapshot;
  heading: RefObject<HTMLHeadingElement | null>;
  /** The finished attempt's in-memory recording, when it has one. */
  replay?: ReplayFile | null;
  /** The attempt was stored as the encounter's best run. */
  bestSaved?: boolean;
  onWatchReplay?: (file: ReplayFile) => void;
  onSaveReplay?: (
    file: ReplayFile,
  ) => Promise<{ saved: string } | { warning: string }>;
  onRetry: () => void;
  onHome: () => void;
  /** A challenge entry: its wording and controls replace Retry, Home and the replay download (DC-V54-19). */
  challenge?: ChallengeSession;
};

/** Always rendered with a finished attempt, so `view.result` is present. */
export function ResultsPanel({
  view,
  config,
  displayName,
  historySnapshot,
  heading,
  replay,
  bestSaved = false,
  onWatchReplay,
  onSaveReplay,
  onRetry,
  onHome,
  challenge,
}: Props) {
  const result = view.result!;
  const { keys } = useOptions().options;
  const [saving, setSaving] = useState(false);
  const [saveState, setSaveState] = useState<{ saved: string } | { warning: string } | null>(null);
  const rulesVersion = selectedRulesVersion(config, view.drill, view.playerSpeedStat);
  const isDebug = result.rulesVersion === DEBUG_RULES_VERSION;
  const survive = challenge?.goal.surviveSeconds ?? null;
  const comparison = isDebug
    ? null
    : compareResult(result.surviveClockSeconds ?? result.elapsedSeconds, historySnapshot.records, rulesVersion);
  return (
    <section
      className={styles.results}
      data-outcome={result.outcome}
      data-run={challenge ? "" : undefined}
      aria-labelledby="result-title"
    >
      <b
        className={styles.resultsTitle}
        aria-hidden="true"
        // One fight of a run is not the win: "Victory" waits for the last one.
        data-text={result.outcome !== "cleared" ? "Slain" : challenge?.next ? "Cleared" : "Victory"}
      />
      <span className={styles.resultsName}>{displayName}</span>
      <h2 id="result-title" ref={heading} tabIndex={-1}>
        {challenge
          ? // A challenge fight can end on the clock or on a phase, with the boss alive.
            `Goal ${result.outcome === "cleared" ? "met" : "failed"}: ${challenge.goal.title}`
          : result.outcome === "cleared"
            ? "Boss defeated"
            : "Attempt complete"}
      </h2>
      {challenge && <RunOutcome challenge={challenge} />}
      {isDebug && <p className={styles.debugBadge}>Debug attempt / not saved</p>}
      <dl>
        {/* A met survive goal already states its time in the heading. */}
        {!(survive !== null && result.outcome === "cleared") && (
        <div>
          <dt>Survival time</dt>
          <dd className={styles.resultTime}>
            {formatSeconds(survive === null ? result.elapsedSeconds : (result.surviveClockSeconds ?? result.elapsedSeconds), 2)}
            {survive !== null && <small> of {survive} s</small>}
          </dd>
        </div>
        )}
        <div>
          <dt>Hits taken</dt>
          <dd>{result.hitsTaken}</dd>
        </div>
        {view.bossHealthFraction !== null && challenge?.goal.health && (
          <div>
            <dt>Boss health</dt>
            <dd>
              {bossHealthPercent(view.bossHealthFraction)}%, goal {bossHealthPercent(challenge.goal.health.to)}%
            </dd>
          </div>
        )}
        {view.bossHealthFraction !== null && !challenge && (
          <>
            <div>
              <dt>Reached</dt>
              <dd>{view.phaseLabel}</dd>
            </div>
            <div>
              <dt>Boss progress</dt>
              <dd>{bossHealthPercent(view.bossHealthFraction)}% left</dd>
            </div>
          </>
        )}
      </dl>
      {comparison && !challenge && (
        <p
          className={
            comparison.kind === "best" ? styles.newBest : styles.comparison
          }
        >
          {comparison.kind === "first" && "First attempt on this selection"}
          {comparison.kind === "best" && "New best"}
          {comparison.kind === "short" &&
            `${formatSeconds(comparison.seconds, 2)} short of your best`}
        </p>
      )}
      {!!view.finalHitAmounts?.length && !challenge && (
        <div
          role="group"
          aria-label="Final hit amounts"
          className={styles.finalHits}
        >
          {view.finalHitAmounts.map((amount, index) => (
            <span key={index}>-{amount}</span>
          ))}
        </div>
      )}
      {!challenge && (
        <div className={styles.actions}>
          <button className={styles.primary} type="button" onClick={onRetry}>
            Retry <kbd aria-hidden="true">{keys.retry.label}</kbd>
          </button>
          <button type="button" onClick={onHome}>
            Home
          </button>
          {replay && onWatchReplay && (
            <button type="button" onClick={() => onWatchReplay(replay)}>
              Watch replay
            </button>
          )}
          {replay && onSaveReplay && (
            <button
              type="button"
              disabled={saving || (saveState !== null && "saved" in saveState)}
              onClick={async () => {
                setSaving(true);
                try {
                  setSaveState(await onSaveReplay(replay));
                } finally {
                  setSaving(false);
                }
              }}
            >
              {saveState && "saved" in saveState
                ? `Saved as ${saveState.saved}`
                : "Save replay"}
            </button>
          )}
          {replay && (
            <button type="button" onClick={() => downloadReplay(replay)}>
              Download replay (.json)
            </button>
          )}
        </div>
      )}
      {!challenge && saveState && "warning" in saveState && (
        <p role="status">{saveState.warning}</p>
      )}
      {!challenge && replay && bestSaved && (
        <p className={styles.comparison}>Best run saved to Replays</p>
      )}
      <DiscordCard />
      <History snapshot={historySnapshot} rulesVersion={rulesVersion} />
    </section>
  );
}
