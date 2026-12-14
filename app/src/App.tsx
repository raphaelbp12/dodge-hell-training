import { useCallback, useEffect, useRef, useState } from "react";
import type { EncounterHandle } from "./game/phaser/encounter";
import {
  DEBUG_TUNABLE_ENCOUNTER_ID,
  DEFAULT_ENCOUNTER_ID,
  ENCOUNTER_LIST,
  encounterConfigOf,
} from "./game/config/encounter";
import { ladderPhasesOf } from "./ui/phaseLadderModel";
import { AttemptHistory, type HistorySnapshot } from "./storage/attempts";
import styles from "./App.module.css";
import { ZoomPreference } from "./storage/zoom";
import type { Playlist } from "./game/config/playlists";
import { ChallengeBestStore } from "./storage/challenge";
import { ChallengeScreen } from "./ui/ChallengeScreen";
import { parseDrillFromLocation } from "./game/config/drill";
import type { DrillSelection } from "./game/models";
import { DiscordLink } from "./ui/DiscordLink";
import { DEFAULT_DEBUG_SETTINGS, type DebugSettings } from "./game/config/debug";
import { DebugPanel } from "./ui/DebugPanel";
import { ControlsDialog } from "./ui/ControlsDialog";
import { selectedRulesVersion } from "./ui/historyModel";
import { EncounterScreen } from "./ui/EncounterScreen";
import { ReplayLibrary } from "./storage/replays";
import { ReplaysScreen } from "./ui/replays/ReplaysScreen";
import type { ReplayFile } from "./game/replay/replay";
import { HomeScreen } from "./ui/home/HomeScreen";
import { TitleLogo } from "./ui/home/TitleLogo";
import { MedalToast } from "./ui/achievements/MedalToast";
import { useMedals } from "./ui/achievements/useMedals";

const MODES = [
  { id: "training", label: "Training" },
  { id: "challenge", label: "Challenge" },
] as const;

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
  /** React state only: no URL parameter and no stored preference (DC-V54-26). */
  const [mode, setMode] = useState<"training" | "challenge">("training");
  /** The encounter of the challenge entry being played; null with no run on. */
  const [runEncounterId, setRunEncounterId] = useState<string | null>(null);
  /** The playlist a Home difficulty button started; the Challenge screen opens with its run on. */
  const [quickPlaylist, setQuickPlaylist] = useState<Playlist | null>(null);
  const [launched, setLaunched] = useState(false);
  /** The file being played back; null for a live attempt (D-46-6). */
  const [replayFile, setReplayFile] = useState<ReplayFile | null>(null);
  const [library] = useState(() => new ReplayLibrary(() => window.indexedDB));
  const [screen, setScreen] = useState<"home" | "replays">("home");
  /** True while a replay that was started from the Replays screen is on; Home returns there. */
  const [fromReplays, setFromReplays] = useState(false);
  /** Changes whenever a replay starts, so a fight already on screen is rebuilt for it. */
  const [replayKey, setReplayKey] = useState(0);
  const [selectedEncounterId, setSelectedEncounterId] = useState(
    () => readEncounterIdFromLocation() ?? DEFAULT_ENCOUNTER_ID,
  );
  const selectedEncounter =
    ENCOUNTER_LIST.find((entry) => entry.id === selectedEncounterId) ??
    ENCOUNTER_LIST[0];
  const selectedConfig = encounterConfigOf(selectedEncounterId);
  // A replay holds no debug flags, so it shows no debug tools.
  const isDebugTunable = selectedEncounterId === DEBUG_TUNABLE_ENCOUNTER_ID && replayFile === null;
  const [drill, setDrill] = useState<DrillSelection | null>(() =>
    parseDrillFromLocation(
      encounterConfigOf(selectedEncounterId),
      window.location.search,
    ),
  );
  const [previewPhase, setPreviewPhase] = useState<number | null>(null);
  const phases = ladderPhasesOf(selectedConfig);
  const shownPhaseIndex = previewPhase ?? drill?.phaseIndices[0] ?? 0;
  const [homeControlsOpen, setHomeControlsOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [music, setMusic] = useState(true);
  const [debugOpen, setDebugOpen] = useState(false);
  const [debugSettings, setDebugSettings] = useState<DebugSettings>(
    DEFAULT_DEBUG_SETTINGS,
  );
  const debugButton = useRef<HTMLButtonElement>(null);
  const startButton = useRef<HTMLButtonElement>(null);
  const encounterHandle = useRef<EncounterHandle | null>(null);
  const [zoomStorage] = useState(
    () => new ZoomPreference(() => window.localStorage),
  );
  const zoomPreference = useRef<number>(zoomStorage.get());
  const overlaysPreference = useRef(true);
  useEffect(() => {
    if (!launched) startButton.current?.focus();
  }, [launched]);
  const rulesVersion = selectedRulesVersion(selectedConfig, drill);
  // The Mute checkbox and Debug button live in the Home header and, once an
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
  const sessionTools = (
    <>
      {audioControls}
      {isDebugTunable && (
        <button
          ref={debugButton}
          type="button"
          data-debug-tools
          aria-expanded={debugOpen}
          aria-controls="debug-tools"
          onClick={() => setDebugOpen((open) => !open)}
        >
          Debug
        </button>
      )}
    </>
  );
  const watch = (file: ReplayFile) => {
    setFromReplays(screen === "replays");
    setSelectedEncounterId(file.encounterId);
    setDrill(null);
    setPreviewPhase(null);
    setReplayFile(file);
    setReplayKey((key) => key + 1);
    setLaunched(true);
    setDebugOpen(false);
  };
  const training = mode === "training";
  // A fight takes the whole window in either mode: no page header, no page scroll.
  const inFight = training ? launched : runEncounterId !== null;
  return (
    <main
      className={`${styles.shell} ${inFight ? styles.session : ""}`}
      data-encounter={runEncounterId ?? selectedEncounterId}
    >
      {!inFight && (
        <header className={styles.header}>
          <TitleLogo />
          <div className={styles.headerTools}>
            <div role="group" aria-label="Mode">
              {MODES.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  data-mode={id}
                  aria-pressed={mode === id}
                  onClick={() => setMode(id)}
                >
                  {label}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => setHomeControlsOpen(true)}>
              Controls
            </button>
            <DiscordLink />
            {training ? sessionTools : audioControls}
          </div>
        </header>
      )}
      {homeControlsOpen && !inFight && (
        <ControlsDialog onClose={() => setHomeControlsOpen(false)} />
      )}
      <p className={styles.keyboardNotice}>Desktop keyboard required</p>
      <div className={styles.debugLayout}>
        <div className={styles.mainContent}>
          {!training ? (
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
              sessionTools={audioControls}
              initialPlaylist={quickPlaylist}
              onRunChange={(id) => {
                setRunEncounterId(id);
                // Once that run is left, coming back to Challenge shows the list again.
                if (id === null) setQuickPlaylist(null);
              }}
            />
          ) : launched ? (
            <EncounterScreen
              key={replayKey}
              library={library}
              onWatchReplay={watch}
              zoomPreference={zoomPreference}
              overlaysPreference={overlaysPreference}
              zoomStorage={zoomStorage}
              muted={muted}
              music={music}
              debugSettings={debugSettings}
              replayFile={replayFile}
              onHome={() => {
                setLaunched(false);
                setReplayFile(null);
                setDrill(null);
                setScreen(fromReplays ? "replays" : "home");
                setFromReplays(false);
              }}
              history={history}
              historySnapshot={historySnapshot}
              onHistoryChange={onHistoryChange}
              encounterHandle={encounterHandle}
              config={selectedConfig}
              displayName={selectedEncounter.displayName}
              drill={drill}
              onDrillChange={setDrill}
              debugOpen={debugOpen}
              onDebugOpenChange={setDebugOpen}
              sessionTools={sessionTools}
            />
          ) : screen === "replays" ? (
            <ReplaysScreen
              library={library}
              onWatch={watch}
              onBack={() => setScreen("home")}
            />
          ) : (
            <>
              <HomeScreen
                encounterId={selectedEncounterId}
                displayName={selectedEncounter.displayName}
                config={selectedConfig}
                phases={phases}
                shownPhaseIndex={shownPhaseIndex}
                drill={drill}
                historySnapshot={historySnapshot}
                earnedMedals={medals.earned}
                rulesVersion={rulesVersion}
                startButton={startButton}
                onSelectEncounter={(id) => {
                  setSelectedEncounterId(id);
                  setDrill(null);
                  setPreviewPhase(null);
                }}
                onDrillChange={setDrill}
                onPreviewPhase={setPreviewPhase}
                onStart={() => {
                  setLaunched(true);
                  setDebugOpen(false);
                  setPreviewPhase(null);
                }}
                onOpenReplays={() => setScreen("replays")}
                onStartChallenge={(playlist) => {
                  setQuickPlaylist(playlist);
                  setRunEncounterId(playlist.entries[0].encounterId);
                  setMode("challenge");
                }}
              />
            </>
          )}
        </div>
        {isDebugTunable && debugOpen && (
          <DebugPanel
            settings={debugSettings}
            onChange={setDebugSettings}
            onClose={() => {
              setDebugOpen(false);
              debugButton.current?.focus();
            }}
            encounterHandle={encounterHandle}
          />
        )}
      </div>
      <MedalToast id={medals.toast} onDone={medals.dismiss} />
    </main>
  );
}
