import type { RefObject } from "react";
import { DEBUG_RULES_VERSION } from "../game/config/debug";
import type { EncounterConfig } from "../game/config/encounter";
import type { EncounterView } from "../game/phaser/encounter";
import type { HistorySnapshot } from "../storage/attempts";
import type { ReplayFile } from "../game/replay/replay";
import { downloadReplay } from "./downloadReplay";
import { History } from "./History";
import { compareResult, selectedRulesVersion } from "./historyModel";
import { bossHealthPercent, formatSeconds } from "./format";
import type { ChallengeSession } from "./challengeSession";
import styles from "../App.module.css";

type Props = {
  view: EncounterView;
  config: EncounterConfig;
  displayName: string;
  historySnapshot: HistorySnapshot;
  heading: RefObject<HTMLHeadingElement | null>;
  /** The finished attempt's in-memory recording, when it has one. */
  replay?: ReplayFile | null;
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
  onRetry,
  onHome,
  challenge,
}: Props) {
  const result = view.result!;
  const rulesVersion = selectedRulesVersion(config, view.drill);
  const isDebug = result.rulesVersion === DEBUG_RULES_VERSION;
  const comparison = isDebug
    ? null
    : compareResult(result.elapsedSeconds, historySnapshot.records, rulesVersion);
  return (
    <section className={styles.results} aria-labelledby="result-title">
      <span className={styles.resultsName}>{displayName}</span>
      <h2 id="result-title" ref={heading} tabIndex={-1}>
        {result.outcome === "cleared" ? "Boss defeated" : "Attempt complete"}
      </h2>
      {isDebug && <p className={styles.debugBadge}>Debug attempt / not saved</p>}
      <dl>
        <div>
          <dt>Survival time</dt>
          <dd className={styles.resultTime}>
            {formatSeconds(result.elapsedSeconds, 2)}
          </dd>
        </div>
        <div>
          <dt>Hits taken</dt>
          <dd>{result.hitsTaken}</dd>
        </div>
        {view.bossHealthFraction !== null && (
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
      {comparison && (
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
      {!!view.finalHitAmounts?.length && (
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
      {challenge ? (
        <>
          {challenge.runStatus === "complete" && <p>Playlist complete</p>}
          {challenge.runStatus === "failed" && (
            <p>
              Run over at entry {challenge.entryNumber} of {challenge.entryCount}
            </p>
          )}
          <div className={styles.actions}>
            {challenge.runStatus === "entry-cleared" && (
              <button className={styles.primary} type="button" onClick={challenge.onNext}>
                Next
              </button>
            )}
            {challenge.runStatus === "failed" && (
              <button className={styles.primary} type="button" onClick={challenge.onNewRun}>
                New run
              </button>
            )}
            {challenge.runStatus !== "playing" && (
              <button type="button" onClick={challenge.onPlaylists}>
                Playlists
              </button>
            )}
          </div>
        </>
      ) : (
        <div className={styles.actions}>
          <button className={styles.primary} type="button" onClick={onRetry}>
            Retry
          </button>
          <button type="button" onClick={onHome}>
            Home
          </button>
          {replay && (
            <button type="button" onClick={() => downloadReplay(replay)}>
              Download replay (.json)
            </button>
          )}
        </div>
      )}
      <History snapshot={historySnapshot} rulesVersion={rulesVersion} />
    </section>
  );
}
