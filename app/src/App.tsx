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
import { parseDrillFromLocation } from "./game/config/drill";
import type { DrillSelection } from "./game/models";
import { DiscordLink } from "./ui/DiscordLink";
import { DEFAULT_DEBUG_SETTINGS, type DebugSettings } from "./game/config/debug";
import { DebugPanel } from "./ui/DebugPanel";
import { ControlsDialog } from "./ui/ControlsDialog";
import { selectedRulesVersion } from "./ui/historyModel";
import { EncounterScreen } from "./ui/EncounterScreen";
import { readReplayFile } from "./ui/readReplayFile";
import type { ReplayFile } from "./game/replay/replay";
import { HomeScreen } from "./ui/home/HomeScreen";
import { TitleLogo } from "./ui/home/TitleLogo";
import { MedalToast } from "./ui/achievements/MedalToast";
import { useMedals } from "./ui/achievements/useMedals";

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
  const [launched, setLaunched] = useState(false);
  /** The file being played back; null for a live attempt (D-46-6). */
  const [replayFile, setReplayFile] = useState<ReplayFile | null>(null);
  const [replayError, setReplayError] = useState<string | null>(null);
  const [selectedEncounterId, setSelectedEncounterId] = useState(
    () => readEncounterIdFromLocation() ?? DEFAULT_ENCOUNTER_ID,
  );
  const selectedEncounter =
    ENCOUNTER_LIST.find((entry) => entry.id === selectedEncounterId) ??
    ENCOUNTER_LIST[0];
  const selectedConfig = encounterConfigOf(selectedEncounterId);
  const isDebugTunable = selectedEncounterId === DEBUG_TUNABLE_ENCOUNTER_ID;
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
  const sessionTools = (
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
  return (
    <main
      className={`${styles.shell} ${launched ? styles.session : ""}`}
      data-encounter={selectedEncounterId}
    >
      {!launched && (
        <header className={styles.header}>
          <TitleLogo />
          <div className={styles.headerTools}>
            <button type="button" onClick={() => setHomeControlsOpen(true)}>
              Controls
            </button>
            <DiscordLink />
            {sessionTools}
          </div>
        </header>
      )}
      <p className={styles.keyboardNotice}>Desktop keyboard required</p>
      <div className={styles.debugLayout}>
        <div className={styles.mainContent}>
          {launched ? (
            <EncounterScreen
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
                replayError={replayError}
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
                onReplayChange={async (event) => {
                        const input = event.currentTarget;
                        const file = input.files?.[0];
                        if (!file) return;
                        const read = await readReplayFile(file);
                        // Lets the same file be picked again after a failure.
                        input.value = "";
                        if ("error" in read) {
                          setReplayError(read.error);
                          return;
                        }
                        setReplayError(null);
                        setSelectedEncounterId(read.replay.encounterId);
                        setDrill(null);
                        setPreviewPhase(null);
                        setReplayFile(read.replay);
                        setLaunched(true);
                        setDebugOpen(false);
                }}
              />
              {homeControlsOpen && (
                <ControlsDialog onClose={() => setHomeControlsOpen(false)} />
              )}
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
