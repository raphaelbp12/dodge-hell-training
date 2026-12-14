import { useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { resolveChallengeEntry } from "../game/config/challenge-entry";
import {
  applyAttemptResult,
  entriesCleared,
  nextEntry,
  startRun,
  type ChallengeRun,
} from "../game/config/challenge-run";
import { DEFAULT_DEBUG_SETTINGS } from "../game/config/debug";
import { PLAYLISTS, type Playlist } from "../game/config/playlists";
import type { EncounterHandle } from "../game/phaser/encounter";
import type { AttemptHistory, HistorySnapshot } from "../storage/attempts";
import type { ChallengeBestStore } from "../storage/challenge";
import type { ZoomPreference } from "../storage/zoom";
import { RunPips } from "./challenge/ChallengeHud";
import { challengeGoalOf, encounterName, playlistDifficultyLines } from "./challenge/goal";
import type { ChallengeSession } from "./challengeSession";
import { EncounterScreen } from "./EncounterScreen";
import { BossEmblem } from "./home/BossEmblem";
import styles from "./challenge/Challenge.module.css";

const noop = () => undefined;

const capitalised = (word: string) => `${word[0].toUpperCase()}${word.slice(1)}`;

/** "6 fights in a row. " while every playlist has the same length; nothing otherwise. */
const fightsInARow = (playlists: readonly Playlist[]) =>
  playlists.every((playlist) => playlist.entries.length === playlists[0].entries.length)
    ? `${playlists[0].entries.length} fights in a row. `
    : "";

/** One playlist: what its difficulty changes, each fight with its goal, the best run and Start. */
function PlaylistCard({
  playlist,
  bests,
  onStart,
}: {
  playlist: Playlist;
  bests: ChallengeBestStore;
  onStart: () => void;
}) {
  const best = bests.read(playlist.id);
  const count = playlist.entries.length;
  const changes = playlistDifficultyLines(playlist);
  return (
    <section className={styles.card} data-playlist={playlist.id} aria-label={playlist.displayName}>
      {/* Start sits in the head so a short window never hides it under the list. */}
      <div className={styles.cardHead}>
        <h2>{playlist.displayName}</h2>
        <button className={styles.start} type="button" onClick={onStart}>
          Start
        </button>
      </div>
      <ul className={styles.changes} aria-label="What this difficulty changes">
        {(changes ?? ["Difficulty varies by fight"]).map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <ol className={styles.route} aria-label="Fights">
        {playlist.entries.map((entry, index) => {
          const goal = challengeGoalOf(entry);
          return (
            <li key={index}>
              <span className={styles.emblem}>
                <BossEmblem id={entry.encounterId} />
              </span>
              <span className={styles.fight}>
                {encounterName(entry.encounterId)}
                {/* Only a mixed playlist needs the level on each fight. */}
                {!changes && <small>{capitalised(entry.difficulty)}</small>}
              </span>
              <span className={styles.goal}>
                {goal.title}
                {goal.detail && <small>{goal.detail}</small>}
              </span>
            </li>
          );
        })}
      </ol>
      <p className={styles.best}>
        <RunPips count={count} cleared={best.completed ? count : best.entriesCleared} />
        {best.completed ? "Completed" : `Best run: ${best.entriesCleared} of ${count} fights`}
      </p>
    </section>
  );
}

/**
 * Plan V54 DC-V54-16 to DC-V54-28: the playlist list and, once one starts, a run. The run lives in this
 * component's state only, so leaving the screen or reloading abandons it (DC-V54-18). Each entry and each
 * new run remounts `EncounterScreen`, which gives a fresh attempt with full health and the start countdown.
 */
export function ChallengeScreen({
  zoomPreference,
  overlaysPreference,
  zoomStorage,
  muted,
  music,
  history,
  historySnapshot,
  onHistoryChange,
  bests,
  sessionTools,
  onRunChange = noop,
  initialPlaylist = null,
}: {
  zoomPreference: RefObject<number>;
  overlaysPreference: RefObject<boolean>;
  zoomStorage: ZoomPreference;
  muted: boolean;
  music?: boolean;
  history: AttemptHistory;
  historySnapshot: HistorySnapshot;
  onHistoryChange: (snapshot: HistorySnapshot) => void;
  bests: ChallengeBestStore;
  sessionTools: ReactNode;
  /** The encounter being played, or null with no run on: the page gives a fight the whole window and its accent. */
  onRunChange?: (encounterId: string | null) => void;
  /** Home's shortcut: the screen opens with this playlist's run on, skipping the list. */
  initialPlaylist?: Playlist | null;
}) {
  const [run, setRun] = useState<ChallengeRun | null>(() =>
    initialPlaylist ? startRun(initialPlaylist) : null,
  );
  const [serial, setSerial] = useState(0);
  const runRef = useRef(run);
  const encounterHandle = useRef<EncounterHandle | null>(null);
  const entry = run?.playlist.entries[run.entryIndex];
  const resolved = useMemo(
    () => (entry ? { ...resolveChallengeEntry(entry), goal: challengeGoalOf(entry) } : null),
    // The entry object is stable per playlist index, so a status change does not re-resolve.
    [entry],
  );
  const update = (next: ChallengeRun | null) => {
    runRef.current = next;
    setRun(next);
    onRunChange(next ? next.playlist.entries[next.entryIndex].encounterId : null);
  };
  const newRun = (playlist: Playlist) => {
    setSerial((value) => value + 1);
    update(startRun(playlist));
  };
  if (!run || !entry || !resolved) {
    return (
      <div className={styles.list}>
        <header className={styles.intro}>
          <h1>One run, no retries</h1>
          <ul>
            <li>{fightsInARow(PLAYLISTS)}Meet each fight&apos;s goal to move on to the next.</li>
            <li>Every fight starts at full health.</li>
            <li>A death ends the run. The next run starts from the first fight.</li>
          </ul>
        </header>
        <div className={styles.cards}>
          {PLAYLISTS.map((playlist) => (
            <PlaylistCard key={playlist.id} playlist={playlist} bests={bests} onStart={() => newRun(playlist)} />
          ))}
        </div>
      </div>
    );
  }
  const following = run.playlist.entries[run.entryIndex + 1];
  const session: ChallengeSession = {
    entryLine: `Fight ${run.entryIndex + 1} of ${run.playlist.entries.length}, ${capitalised(entry.difficulty)}`,
    goal: resolved.goal,
    next: following
      ? { name: encounterName(following.encounterId), goal: challengeGoalOf(following).title }
      : null,
    runStatus: run.status,
    entryNumber: run.entryIndex + 1,
    entryCount: run.playlist.entries.length,
    onOutcome: (outcome) => {
      const current = runRef.current;
      if (!current) return;
      const next = applyAttemptResult(current, outcome);
      if (next.status === "failed" || next.status === "complete")
        bests.record(next.playlist.id, entriesCleared(next), next.status === "complete");
      update(next);
    },
    onNext: () => update(nextEntry(run)),
    onNewRun: () => newRun(run.playlist),
    onPlaylists: () => update(null),
  };
  return (
    <EncounterScreen
      key={`${serial}:${run.entryIndex}`}
      zoomPreference={zoomPreference}
      overlaysPreference={overlaysPreference}
      zoomStorage={zoomStorage}
      muted={muted}
      music={music}
      debugSettings={DEFAULT_DEBUG_SETTINGS}
      onHome={session.onPlaylists}
      history={history}
      historySnapshot={historySnapshot}
      onHistoryChange={onHistoryChange}
      encounterHandle={encounterHandle}
      config={resolved.config}
      displayName={encounterName(entry.encounterId)}
      drill={resolved.drill}
      onDrillChange={noop}
      debugOpen={false}
      onDebugOpenChange={noop}
      sessionTools={sessionTools}
      challenge={session}
    />
  );
}
