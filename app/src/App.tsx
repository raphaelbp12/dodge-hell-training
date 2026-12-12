import { useEffect, useRef, useState } from "react";
import type { EncounterHandle } from "./game/phaser/encounter";
import { PALADIN_STATS, PALADIN_DERIVED_STATS } from "./game/config/stats";
import {
  DEBUG_TUNABLE_ENCOUNTER_ID,
  DEFAULT_ENCOUNTER_ID,
  ENCOUNTER_LIST,
  encounterConfigOf,
} from "./game/config/encounter";
import { ladderPhasesOf } from "./ui/phaseLadderModel";
import { AttemptHistory } from "./storage/attempts";
import styles from "./App.module.css";
import { ZoomPreference } from "./storage/zoom";
import { ChallengeBestStore } from "./storage/challenge";
import { ChallengeScreen } from "./ui/ChallengeScreen";
import { parseDrillFromLocation } from "./game/config/drill";
import type { DrillSelection } from "./game/models";
import { DiscordCard } from "./ui/DiscordCard";
import { DiscordLink } from "./ui/DiscordLink";
import { PhaseSelector } from "./ui/PhaseSelector";
import { DEFAULT_DEBUG_SETTINGS, type DebugSettings } from "./game/config/debug";
import { DebugPanel } from "./ui/DebugPanel";
import { ControlsDialog } from "./ui/ControlsDialog";
import { History } from "./ui/History";
import { selectedRulesVersion } from "./ui/historyModel";
import { EncounterScreen } from "./ui/EncounterScreen";
import { Changelog } from "./ui/Changelog";
import { Footer } from "./ui/Footer";
import { ArenaPlate } from "./ui/ArenaPlate";
import { PhaseDossier } from "./ui/PhaseDossier";
import { readReplayFile } from "./ui/readReplayFile";
import type { ReplayFile } from "./game/replay/replay";
import { PhasePreview, motionAllowed } from "./ui/PhasePreview";

const MODES = [
  { id: "training", label: "Training" },
  { id: "challenge", label: "Challenge" },
] as const;

/** The Paladin's authored equipment, matching `PALADIN_EQUIPMENT_BONUSES`. */
const PALADIN_EQUIPMENT = [
  "Archon Sword",
  "Vengeance Armor",
  "Seal of the Divine",
  "Ring of Paramount Health",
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
  const [bests] = useState(() => new ChallengeBestStore(() => window.localStorage));
  /** React state only: no URL parameter and no stored preference (DC-V54-26). */
  const [mode, setMode] = useState<"training" | "challenge">("training");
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
  const muteControl = (
    <label className={styles.mute}>
      <input
        type="checkbox"
        aria-label="Mute hit audio"
        checked={muted}
        onChange={(event) => setMuted(event.target.checked)}
      />
      Mute
    </label>
  );
  const sessionTools = (
    <>
      {muteControl}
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
  const training = mode === "training";
  return (
    <main
      className={`${styles.shell} ${training && launched ? styles.session : ""}`}
      data-encounter={selectedEncounterId}
    >
      {(!training || !launched) && (
        <header className={styles.header}>
          <span className={styles.brand}>Dodge Hell Training</span>
          <div className={styles.headerTools}>
            <div role="group" aria-label="Mode">
              {MODES.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={mode === id}
                  onClick={() => setMode(id)}
                >
                  {label}
                </button>
              ))}
            </div>
            {training && (
              <>
                <button type="button" onClick={() => setHomeControlsOpen(true)}>
                  Controls
                </button>
                <DiscordLink />
                {sessionTools}
              </>
            )}
          </div>
        </header>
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
              history={history}
              historySnapshot={historySnapshot}
              onHistoryChange={setHistorySnapshot}
              bests={bests}
              sessionTools={muteControl}
            />
          ) : launched ? (
            <EncounterScreen
              zoomPreference={zoomPreference}
              overlaysPreference={overlaysPreference}
              zoomStorage={zoomStorage}
              muted={muted}
              debugSettings={debugSettings}
              replayFile={replayFile}
              onHome={() => {
                setLaunched(false);
                setReplayFile(null);
                setDrill(null);
              }}
              history={history}
              historySnapshot={historySnapshot}
              onHistoryChange={setHistorySnapshot}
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
            <div className={styles.home}>
              <section
                className={styles.hero}
                aria-label="Encounter selection"
              >
                <div className={styles.heroControls}>
                  <fieldset
                    className={styles.encounterChoice}
                    aria-label="Encounter"
                  >
                    {ENCOUNTER_LIST.map((entry) => (
                      <label key={entry.id}>
                        <input
                          type="radio"
                          name="encounter"
                          value={entry.id}
                          checked={selectedEncounterId === entry.id}
                          onChange={() => {
                            setSelectedEncounterId(entry.id);
                            setDrill(null);
                            setPreviewPhase(null);
                          }}
                        />
                        {entry.displayName}
                      </label>
                    ))}
                  </fieldset>
                  <h1 className={styles.bossName}>
                    {selectedEncounter.displayName}
                  </h1>
                  <p>
                    A fixed Paladin, one arena, and another attempt whenever
                    you are ready.
                  </p>
                  <PhaseSelector
                    mode="home"
                    phases={phases}
                    drill={drill}
                    onChange={setDrill}
                    onPreviewPhase={setPreviewPhase}
                  />
                  <button
                    ref={startButton}
                    className={styles.primary}
                    type="button"
                    onClick={() => {
                      setLaunched(true);
                      setDebugOpen(false);
                      setPreviewPhase(null);
                    }}
                  >
                    Start
                  </button>
                  <label className={styles.loadReplay}>
                    Load replay
                    <input
                      type="file"
                      accept=".json,application/json"
                      onChange={async (event) => {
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
                  </label>
                  {replayError && <p role="alert">{replayError}</p>}
                  <DiscordCard />
                </div>
                <div className={styles.heroStage}>
                  <div className={styles.stagePlate}>
                    <ArenaPlate arena={selectedConfig.arena} />
                    <PhasePreview
                      config={selectedConfig}
                      phaseIndex={shownPhaseIndex}
                    />
                  </div>
                  {motionAllowed() && (
                    <p className={styles.previewCaption}>
                      Live preview. The Paladin stands still here.
                    </p>
                  )}
                  <PhaseDossier
                    config={selectedConfig}
                    phaseIndex={shownPhaseIndex}
                    label={phases[shownPhaseIndex].label}
                  />
                </div>
              </section>
              <section className={styles.record} aria-labelledby="record-title">
                <h2 id="record-title">Practice record</h2>
                <History
                  snapshot={historySnapshot}
                  rulesVersion={rulesVersion}
                />
              </section>
              <section className={styles.preset} aria-labelledby="preset-title">
                <h2 id="preset-title">Paladin</h2>
                <span>{PALADIN_STATS.healthHp} HP</span>
                <span>{PALADIN_STATS.vitality} VIT</span>
                <span>{PALADIN_STATS.speed} SPD</span>
                <span>{PALADIN_STATS.defense} DEF</span>
                <span>
                  {PALADIN_DERIVED_STATS.speedTilesPerSecond.toFixed(1)} tiles/s
                </span>
                <span>
                  {PALADIN_DERIVED_STATS.regenerationHpPerSecond.toFixed(1)}{" "}
                  HP/s regeneration
                </span>
                <ul aria-label="Equipment">
                  {PALADIN_EQUIPMENT.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>
              <Changelog />
              <Footer />
              {homeControlsOpen && (
                <ControlsDialog onClose={() => setHomeControlsOpen(false)} />
              )}
            </div>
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
    </main>
  );
}
