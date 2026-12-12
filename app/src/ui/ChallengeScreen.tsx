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
import { ENCOUNTER_LIST, encounterConfigOf } from "../game/config/encounter";
import { PLAYLISTS, type Playlist, type PlaylistEntry } from "../game/config/playlists";
import type { EncounterHandle } from "../game/phaser/encounter";
import type { AttemptHistory, HistorySnapshot } from "../storage/attempts";
import type { ChallengeBestStore } from "../storage/challenge";
import type { ZoomPreference } from "../storage/zoom";
import type { ChallengeSession } from "./challengeSession";
import { EncounterScreen } from "./EncounterScreen";
import { History } from "./History";
import { selectedRulesVersion } from "./historyModel";
import { ladderPhasesOf } from "./phaseLadderModel";
import styles from "../App.module.css";

const noop = () => undefined;

const capitalised = (word: string) => `${word[0].toUpperCase()}${word.slice(1)}`;

const encounterName = (encounterId: string) =>
  ENCOUNTER_LIST.find((entry) => entry.id === encounterId)?.displayName ?? encounterId;

/** "Killer Bee Queen, Hard, Phase 3 - Pond Barrage": the encounter, the difficulty and any drilled phases. */
function entryText(entry: PlaylistEntry): string {
  const parts = [encounterName(entry.encounterId), capitalised(entry.difficulty)];
  if (entry.drillPhaseIndices) {
    const phases = ladderPhasesOf(encounterConfigOf(entry.encounterId));
    parts.push(entry.drillPhaseIndices.map((index) => phases[index].label).join(", "));
  }
  return parts.join(", ");
}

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
  return (
    <section className={styles.record} aria-label={playlist.displayName}>
      <h2>{playlist.displayName}</h2>
      <ol>
        {playlist.entries.map((entry, index) => (
          <li key={index}>{entryText(entry)}</li>
        ))}
      </ol>
      <p>{best.completed ? "Completed" : `Best: ${best.entriesCleared} of ${playlist.entries.length} entries`}</p>
      <button className={styles.primary} type="button" onClick={onStart}>
        Start
      </button>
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
  history,
  historySnapshot,
  onHistoryChange,
  bests,
  sessionTools,
}: {
  zoomPreference: RefObject<number>;
  overlaysPreference: RefObject<boolean>;
  zoomStorage: ZoomPreference;
  muted: boolean;
  history: AttemptHistory;
  historySnapshot: HistorySnapshot;
  onHistoryChange: (snapshot: HistorySnapshot) => void;
  bests: ChallengeBestStore;
  sessionTools: ReactNode;
}) {
  const [run, setRun] = useState<ChallengeRun | null>(null);
  const [serial, setSerial] = useState(0);
  const runRef = useRef<ChallengeRun | null>(null);
  const encounterHandle = useRef<EncounterHandle | null>(null);
  const entry = run?.playlist.entries[run.entryIndex];
  const resolved = useMemo(
    () => (entry ? resolveChallengeEntry(entry) : null),
    // The entry object is stable per playlist index, so a status change does not re-resolve.
    [entry],
  );
  const update = (next: ChallengeRun | null) => {
    runRef.current = next;
    setRun(next);
  };
  const newRun = (playlist: Playlist) => {
    setSerial((value) => value + 1);
    update(startRun(playlist));
  };
  if (!run || !entry || !resolved) {
    return (
      <div className={styles.home}>
        {PLAYLISTS.map((playlist) => (
          <PlaylistCard key={playlist.id} playlist={playlist} bests={bests} onStart={() => newRun(playlist)} />
        ))}
      </div>
    );
  }
  const session: ChallengeSession = {
    entryLine: `Entry ${run.entryIndex + 1} of ${run.playlist.entries.length}, ${capitalised(entry.difficulty)}`,
    surviveSeconds: resolved.config.surviveSeconds ?? null,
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
    <>
      <EncounterScreen
        key={`${serial}:${run.entryIndex}`}
        zoomPreference={zoomPreference}
        overlaysPreference={overlaysPreference}
        zoomStorage={zoomStorage}
        muted={muted}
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
      {run.status === "playing" && (
        <History snapshot={historySnapshot} rulesVersion={selectedRulesVersion(resolved.config, resolved.drill)} />
      )}
    </>
  );
}
