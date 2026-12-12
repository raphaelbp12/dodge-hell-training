import type { ChallengeSession } from "../challengeSession";
import { RunPips } from "./ChallengeHud";
import appStyles from "../../App.module.css";
import styles from "./Challenge.module.css";

/**
 * The results panel's run block (plan V54 DC-V54-16, DC-V54-19): where the run stands, what comes
 * next and the one control that moves on. It sits above the fight's own numbers, because after a
 * fight of a run the next step matters more than the last one's statistics.
 */
export function RunOutcome({ challenge }: { challenge: ChallengeSession }) {
  const { runStatus, entryNumber, entryCount, next } = challenge;
  // The outcome reaches the run a moment after the panel mounts.
  if (runStatus === "playing") return null;
  const failed = runStatus === "failed";
  return (
    <div className={styles.outcome}>
      <p className={styles.runLine}>
        <RunPips
          count={entryCount}
          cleared={failed ? entryNumber - 1 : entryNumber}
          current={entryNumber - 1}
          lost={failed}
        />
        {runStatus === "complete"
          ? "Playlist complete"
          : failed
            ? `Run over at fight ${entryNumber} of ${entryCount}`
            : `Fight ${entryNumber} of ${entryCount}`}
      </p>
      {failed && <p className={styles.runNote}>A death ends the run. A new run starts from the first fight.</p>}
      {runStatus === "entry-cleared" && next && (
        <p className={styles.upNext}>
          <span>Up next</span>
          <strong>{next.name}</strong>
          <em>{next.goal}</em>
        </p>
      )}
      <div className={appStyles.actions}>
        {runStatus === "entry-cleared" && (
          <button className={appStyles.primary} type="button" onClick={challenge.onNext}>
            Next
          </button>
        )}
        {failed && (
          <button className={appStyles.primary} type="button" onClick={challenge.onNewRun}>
            New run
          </button>
        )}
        {runStatus !== "entry-cleared" && (
          <button type="button" onClick={challenge.onPlaylists}>
            Playlists
          </button>
        )}
      </div>
      {/* Mid-run, leaving throws the run away: it says so, and stays small and apart from Next. */}
      {runStatus === "entry-cleared" && (
        <button className={styles.abandon} type="button" onClick={challenge.onPlaylists}>
          Abandon run
        </button>
      )}
    </div>
  );
}
