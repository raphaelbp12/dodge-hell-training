import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { EncounterHandle } from "./game/phaser/encounter";
import {
  DEFAULT_ENCOUNTER_ID,
  ENCOUNTER_LIST,
  encounterConfigOf,
} from "./game/config/encounter";
import { ladderPhasesOf } from "./ui/phaseLadderModel";
import { AttemptHistory, type HistorySnapshot } from "./storage/attempts";
import styles from "./App.module.css";
import { ZoomPreference } from "./storage/zoom";
import { SkinPreference } from "./storage/skin";
import type { PlayerSkinId } from "./game/config/skins";
import { ChallengeBestStore } from "./storage/challenge";
import { ChallengeScreen } from "./ui/ChallengeScreen";
import { parseDrillFromLocation } from "./game/config/drill";
import type { DrillSelection } from "./game/models";
import { DiscordLink } from "./ui/DiscordLink";
import { DEFAULT_DEBUG_SETTINGS } from "./game/config/debug";
import { ControlsDialog } from "./ui/ControlsDialog";
import { selectedRulesVersion } from "./ui/historyModel";
import { EncounterScreen } from "./ui/EncounterScreen";
import { ReplayLibrary } from "./storage/replays";
import { ReplaysScreen } from "./ui/replays/ReplaysScreen";
import {
  isChallengeReplay,
  replaySetupOf,
  type AnyReplayFile,
  type ReplayFile,
} from "./game/replay/replay";
import { HomeScreen } from "./ui/home/HomeScreen";
import { TitleLogo } from "./ui/home/TitleLogo";
import { MedalToast } from "./ui/achievements/MedalToast";
import { useMedals } from "./ui/achievements/useMedals";

type Page = "challenge" | "training" | "replays";

const PAGES: readonly { id: Page; label: string }[] = [
  { id: "challenge", label: "Challenge" },
  { id: "training", label: "Training" },
  { id: "replays", label: "Replays" },
];

/**
 * K14: `?encounter=<id>` links a specific encounter; an unknown id is ignored
 * and the default (the Queen) is kept, matching how `?seed=` already handles
 * bad input.
 */
function readEncounterIdFromLocation(): string | undefined {
  const raw = new URLSearchParams(window.location.search).get("encounter");
  if (raw === null) return undefined;
  return ENCOUNTER_LIST.some((entry) => entry.id === raw) ? raw : undefined;
}

export default function App() {
  const [history] = useState(
    () => new AttemptHistory(() => window.localStorage),
  );
  const [historySnapshot, setHistorySnapshot] = useState(() =>
    history.snapshot(),
  );
  const medals = useMedals(historySnapshot.records);
  const recordMedals = medals.record;
  // Stable, because the fight screen's runtime effect depends on it.
  const onHistoryChange = useCallback(
    (snapshot: HistorySnapshot) => {
      setHistorySnapshot(snapshot);
      recordMedals(snapshot.records);
    },
    [recordMedals],
  );
  const [bests] = useState(() => new ChallengeBestStore(() => window.localStorage));
  /** The encounter of the challenge entry being played; null with no run on. */
  const [runEncounterId, setRunEncounterId] = useState<string | null>(null);
  /** A Training fight or a replay is on screen. */
  const [launched, setLaunched] = useState(false);
  /** The file being played back; null for a live attempt (D-46-6). */
  /** The fights being played back: one for a Training replay, every fight of the run for a Challenge replay. */
  const [replay, setReplay] = useState<{
    fights: readonly ReplayFile[];
    index: number;
  } | null>(null);
  const replayFile = replay ? replay.fights[replay.index] : null;
  const replaySetup = useMemo(
    () => (replayFile ? replaySetupOf(replayFile) : null),
    [replayFile],
  );
  const [library] = useState(() => new ReplayLibrary(() => window.indexedDB));
  /** Changes whenever a replay starts, so a fight already on screen is rebuilt for it. */
  const [replayKey, setReplayKey] = useState(0);
  const [selectedEncounterId, setSelectedEncounterId] = useState(
    () => readEncounterIdFromLocation() ?? DEFAULT_ENCOUNTER_ID,
  );
  const selectedEncounter =
    ENCOUNTER_LIST.find((entry) => entry.id === selectedEncounterId) ??
    ENCOUNTER_LIST[0];
  const selectedConfig = encounterConfigOf(selectedEncounterId);
  const [drill, setDrill] = useState<DrillSelection | null>(() =>
    parseDrillFromLocation(
      encounterConfigOf(selectedEncounterId),
      window.location.search,
    ),
  );
  /** React state only, no URL (DC-V54-26): an encounter or drill link opens Training, anything else Challenge. */
  const [page, setPage] = useState<Page>(() =>
    readEncounterIdFromLocation() !== undefined || drill !== null ? "training" : "challenge",
  );
  const [previewPhase, setPreviewPhase] = useState<number | null>(null);
  const phases = ladderPhasesOf(selectedConfig);
  const shownPhaseIndex = previewPhase ?? drill?.phaseIndices[0] ?? 0;
  const [homeControlsOpen, setHomeControlsOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [music, setMusic] = useState(true);
  const startButton = useRef<HTMLButtonElement>(null);
  const shell = useRef<HTMLElement>(null);
  const encounterHandle = useRef<EncounterHandle | null>(null);
  const [zoomStorage] = useState(
    () => new ZoomPreference(() => window.localStorage),
  );
  const zoomPreference = useRef<number>(zoomStorage.get());
  const [skinStorage] = useState(
    () => new SkinPreference(() => window.localStorage),
  );
  const [skin, setSkin] = useState(() => skinStorage.get());
  const chooseSkin = (next: PlayerSkinId) => {
    skinStorage.set(next);
    setSkin(next);
  };
  const overlaysPreference = useRef(true);
  // A fight takes the whole window: no navbar, no page scroll.
  const inFight = launched || runEncounterId !== null;
  // Only entering the page or leaving a fight focuses Start: a tab switch must not, or a held Enter starts a run.
  useEffect(() => {
    if (!inFight) startButton.current?.focus();
  }, [inFight]);
  const rulesVersion = selectedRulesVersion(selectedConfig, drill);
  // The Mute and Music checkboxes live in the navbar and, once an
  // attempt starts, in the session rail; one fragment keeps handlers identical.
  const audioControls = (
    <>
      <label className={styles.mute}>
        <input
          type="checkbox"
          aria-label="Mute hit audio"
          checked={muted}
          onChange={(event) => setMuted(event.target.checked)}
        />
        Mute
      </label>
      <label className={styles.mute}>
        <input
          type="checkbox"
          aria-label="Play music"
          checked={music}
          onChange={(event) => setMusic(event.target.checked)}
        />
        Music
      </label>
    </>
  );
  // The page stays as it is while the replay plays, so Stop returns to Replays or to Training.
  const play = (fights: readonly ReplayFile[], index: number) => {
    setSelectedEncounterId(fights[index].encounterId);
    setDrill(null);
    setPreviewPhase(null);
    setReplay({ fights, index });
    setReplayKey((key) => key + 1);
    setLaunched(true);
  };
  const watch = (file: AnyReplayFile) =>
    play(isChallengeReplay(file) ? file.fights : [file], 0);
  const encounterTitle =
    replay && replay.fights.length > 1
      ? `${selectedEncounter.displayName} - fight ${replay.index + 1} of ${replay.fights.length}`
      : selectedEncounter.displayName;
  return (
    <main
      ref={shell}
      className={`${styles.shell} ${inFight ? styles.session : ""}`}
      data-encounter={runEncounterId ?? selectedEncounterId}
    >
      {!inFight && (
        <header className={styles.header}>
          <TitleLogo />
          <nav className={styles.pages} aria-label="Pages">
            {PAGES.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                data-page={id}
                aria-current={page === id ? "page" : undefined}
                onClick={() => {
                  setPage(id);
                  // <main> is the one scroll container and outlives the page.
                  if (shell.current) shell.current.scrollTop = 0;
                }}
              >
                {label}
              </button>
            ))}
          </nav>
          <div className={styles.headerTools}>
            {audioControls}
            <button type="button" onClick={() => setHomeControlsOpen(true)}>
              Controls
            </button>
            <DiscordLink />
          </div>
        </header>
      )}
      {homeControlsOpen && !inFight && (
        <ControlsDialog onClose={() => setHomeControlsOpen(false)} />
      )}
      <p className={styles.keyboardNotice}>Desktop keyboard required</p>
      <div className={styles.debugLayout}>
        <div className={styles.mainContent}>
          {launched ? (
            <EncounterScreen
              key={replayKey}
              library={library}
              skin={skin}
              onWatchReplay={watch}
              zoomPreference={zoomPreference}
              overlaysPreference={overlaysPreference}
              zoomStorage={zoomStorage}
              muted={muted}
              music={music}
              debugSettings={DEFAULT_DEBUG_SETTINGS}
              replayFile={replayFile}
              onNextReplay={
                replay && replay.index + 1 < replay.fights.length
                  ? () => play(replay.fights, replay.index + 1)
                  : undefined
              }
              onHome={() => {
                setLaunched(false);
                setReplay(null);
                setDrill(null);
              }}
              history={history}
              historySnapshot={historySnapshot}
              onHistoryChange={onHistoryChange}
              encounterHandle={encounterHandle}
              config={replaySetup?.config ?? selectedConfig}
              displayName={encounterTitle}
              drill={replaySetup ? replaySetup.drill : drill}
              onDrillChange={setDrill}
              sessionTools={audioControls}
            />
          ) : page === "challenge" ? (
            <ChallengeScreen
              zoomPreference={zoomPreference}
              overlaysPreference={overlaysPreference}
              zoomStorage={zoomStorage}
              muted={muted}
              music={music}
              history={history}
              historySnapshot={historySnapshot}
              onHistoryChange={onHistoryChange}
              bests={bests}
              skin={skin}
              library={library}
              sessionTools={audioControls}
              startButton={startButton}
              onRunChange={setRunEncounterId}
            />
          ) : page === "replays" ? (
            <ReplaysScreen library={library} onWatch={watch} />
          ) : (
            <HomeScreen
              encounterId={selectedEncounterId}
              config={selectedConfig}
              phases={phases}
              shownPhaseIndex={shownPhaseIndex}
              drill={drill}
              historySnapshot={historySnapshot}
              earnedMedals={medals.earned}
              rulesVersion={rulesVersion}
              startButton={startButton}
              skin={skin}
              onSkinChange={chooseSkin}
              onSelectEncounter={(id) => {
                setSelectedEncounterId(id);
                setDrill(null);
                setPreviewPhase(null);
              }}
              onDrillChange={setDrill}
              onPreviewPhase={setPreviewPhase}
              onStart={() => {
                setLaunched(true);
                setPreviewPhase(null);
              }}
            />
          )}
        </div>
      </div>
      <MedalToast id={medals.toast} onDone={medals.dismiss} />
    </main>
  );
}
