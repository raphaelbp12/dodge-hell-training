import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { playlistRulesVersion, resolveChallengeEntry } from "../game/config/challenge-entry";
import type { ReplayFile } from "../game/replay/replay";
import type { ReplayLibrary } from "../storage/replays";
import { encounterConfigOf } from "../game/config/encounter";
import {
  applyAttemptResult,
  entriesCleared,
  nextEntry,
  startRun,
  type ChallengeRun,
} from "../game/config/challenge-run";
import { DEFAULT_DEBUG_SETTINGS } from "../game/config/debug";
import { PLAYLISTS, playlistOf, type Playlist } from "../game/config/playlists";
import type { EncounterHandle } from "../game/phaser/encounter";
import type { AttemptHistory, HistorySnapshot } from "../storage/attempts";
import type { ChallengeBestStore } from "../storage/challenge";
import type { ZoomPreference } from "../storage/zoom";
import { RunPips } from "./challenge/ChallengeHud";
import { challengeGoalOf, encounterName, playlistDifficultyLines } from "./challenge/goal";
import type { ChallengeSession } from "./challengeSession";
import { DiscordCard } from "./DiscordCard";
import { EncounterScreen } from "./EncounterScreen";
import { BossEmblem } from "./home/BossEmblem";
import { PreviewWindow } from "./home/PreviewWindow";
import { PageFooter } from "./PageFooter";
import { motionAllowed } from "./PhasePreview";
import styles from "./challenge/Challenge.module.css";

const noop = () => undefined;

const capitalised = (word: string) => `${word[0].toUpperCase()}${word.slice(1)}`;

/** "6 fights in a row. " while every playlist has the same length; nothing otherwise. */
const fightsInARow = (playlists: readonly Playlist[]) =>
  playlists.every((playlist) => playlist.entries.length === playlists[0].entries.length)
    ? `${playlists[0].entries.length} fights in a row. `
    : "";

/** The landing's live preview alternates between these two fights. */
const SHOWCASE_ENCOUNTER_IDS = ["celestial", "patience"];
export const SHOWCASE_SECONDS = 25;
/** Keys that move the Difficulty picker from anywhere on the landing, by physical key like WASD. */
const DIFFICULTY_STEP_BY_CODE: Record<string, number> = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };

/** Each level's colour: its picker button, and the whole landing while it is selected. */
const LEVEL_ACCENTS: Readonly<Record<string, string>> = {
  easy: "#a6d45c",
  normal: "var(--honey)",
  hard: "#ec5b4a",
};

/**
 * Plan V54 DC-V54-16 to DC-V54-28: the Challenge landing (one difficulty picker and Start run) and, once a
 * run starts, the run. The run lives in this component's state only, so leaving the page or reloading abandons
 * it (DC-V54-18). Each entry and each new run remounts `EncounterScreen`, which gives a fresh attempt with full
 * health and the start countdown.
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
  library,
  sessionTools,
  onRunChange = noop,
  startButton,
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
  /** Where a finished run's recording may become its difficulty's best run. */
  library?: ReplayLibrary;
  sessionTools: ReactNode;
  /** The encounter being played, or null with no run on: the page gives a fight the whole window and its accent. */
  onRunChange?: (encounterId: string | null) => void;
  /** Start run, which the page focuses whenever no fight is on. */
  startButton: RefObject<HTMLButtonElement | null>;
}) {
  const [run, setRun] = useState<ChallengeRun | null>(null);
  // A first-time player gets the first level; a returning one the first level not yet completed.
  const [selectedId, setSelectedId] = useState(
    () => (PLAYLISTS.find((playlist) => !bests.read(playlist.id).completed) ?? PLAYLISTS[PLAYLISTS.length - 1]).id,
  );
  const [showcase, setShowcase] = useState(0);
  const listed = run === null;
  useEffect(() => {
    if (!listed || !motionAllowed()) return;
    const timer = window.setInterval(
      () => setShowcase((index) => (index + 1) % SHOWCASE_ENCOUNTER_IDS.length),
      SHOWCASE_SECONDS * 1000,
    );
    return () => window.clearInterval(timer);
  }, [listed]);
  // The landing answers its keys wherever focus is: a click on the page or on
  // a difficulty moves focus off Start run, and Enter then did nothing.
  useEffect(() => {
    if (!listed) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target instanceof Element ? event.target : document.body;
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || target.closest("dialog")) return;
      const onDifficulty = target.matches("input[name=difficulty]");
      const step = DIFFICULTY_STEP_BY_CODE[event.code];
      if (step) {
        // A focused difficulty radio already moves by the arrows.
        if (onDifficulty && event.code.startsWith("Arrow")) return;
        event.preventDefault();
        setSelectedId((id) => {
          const index = PLAYLISTS.findIndex((playlist) => playlist.id === id);
          return PLAYLISTS[(index + step + PLAYLISTS.length) % PLAYLISTS.length].id;
        });
      } else if (event.key === "Enter" && (onDifficulty || !target.closest("button, a, input, summary"))) {
        // Any other focused control keeps its own Enter.
        startButton.current?.click();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [listed, startButton]);
  const [serial, setSerial] = useState(0);
  const runRef = useRef(run);
  /** The recordings of this run's fights so far, for its replay; null once a fight went unrecorded. */
  const fights = useRef<readonly ReplayFile[] | null>([]);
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
    fights.current = [];
    setSerial((value) => value + 1);
    update(startRun(playlist));
  };
  if (!run || !entry || !resolved) {
    const selected = playlistOf(selectedId);
    const best = bests.read(selected.id);
    const count = selected.entries.length;
    const changes = playlistDifficultyLines(selected);
    const showcaseId = SHOWCASE_ENCOUNTER_IDS[showcase];
    const showcaseFight = selected.entries.findIndex((fight) => fight.encounterId === showcaseId);
    return (
      <div className={styles.list} style={{ "--accent": LEVEL_ACCENTS[selected.id] } as CSSProperties}>
        <section className={styles.landing} data-playlist={selected.id} aria-label={selected.displayName}>
          <div className={styles.pitch}>
            <p className={styles.kicker}>Challenge</p>
            <h1>One run, no retries</h1>
            <ul className={styles.rules}>
              <li>{fightsInARow(PLAYLISTS)}Meet each fight&apos;s goal to move on to the next.</li>
              <li>Every fight starts at full health.</li>
              <li>A death ends the run. The next run starts from the first fight.</li>
            </ul>
            <fieldset className={styles.difficulty}>
              <legend>
                Difficulty{" "}
                <span className={styles.keyHint} aria-hidden="true">
                  <kbd>A</kbd> <kbd>D</kbd>
                </span>
              </legend>
              {PLAYLISTS.map((playlist) => (
                <label
                  key={playlist.id}
                  data-playlist={playlist.id}
                  style={{ "--level": LEVEL_ACCENTS[playlist.id] } as CSSProperties}
                >
                  <input
                    type="radio"
                    name="difficulty"
                    checked={playlist.id === selected.id}
                    onChange={() => setSelectedId(playlist.id)}
                  />
                  {playlist.displayName}
                </label>
              ))}
            </fieldset>
            <ul className={styles.changes} aria-label="What this difficulty changes">
              {(changes ?? ["Difficulty varies by fight"]).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <div className={styles.cta}>
              <button ref={startButton} className={styles.start} type="button" onClick={() => newRun(selected)}>
                Start run
              </button>
              <span className={styles.keyHint} aria-hidden="true">
                <kbd>Enter</kbd>
              </span>
            </div>
            <p className={styles.keys}>
              <span>
                <kbd>WASD</kbd> move
              </span>
              <span>
                <kbd>Esc</kbd> pause
              </span>
            </p>
            <DiscordCard />
          </div>
          <div className={styles.stage}>
            <PreviewWindow
              config={encounterConfigOf(showcaseId)}
              phaseIndex={0}
              caption={`${showcaseFight < 0 ? "" : `Fight ${showcaseFight + 1} of ${count} - `}${encounterName(showcaseId)}`}
            />
          </div>
          <ol className={styles.route} aria-label="Fights">
            {selected.entries.map((fight, index) => {
              const goal = challengeGoalOf(fight);
              return (
                <li key={index} data-showcase={fight.encounterId === showcaseId || undefined}>
                  <span className={styles.emblem}>
                    <BossEmblem id={fight.encounterId} />
                  </span>
                  <span className={styles.fight}>
                    {encounterName(fight.encounterId)}
                    {/* Only a mixed playlist needs the level on each fight. */}
                    {!changes && <small>{capitalised(fight.difficulty)}</small>}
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
        <PageFooter />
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
    entry,
    onOutcome: (outcome, recording) => {
      const current = runRef.current;
      if (current?.status !== "playing") return;
      const next = applyAttemptResult(current, outcome);
      // One unrecorded fight leaves the run without a replay.
      fights.current = fights.current && recording ? [...fights.current, recording] : null;
      if (next.status === "failed" || next.status === "complete") {
        bests.record(next.playlist.id, entriesCleared(next), next.status === "complete");
        if (fights.current)
          void library?.offerBest(
            {
              formatVersion: 2,
              playlistId: next.playlist.id,
              rulesVersion: playlistRulesVersion(next.playlist),
              fights: fights.current,
            },
            next.playlist.displayName,
          );
      }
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
      sessionTools={sessionTools}
      challenge={session}
    />
  );
}
