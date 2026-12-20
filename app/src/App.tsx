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
import { readCustomBosses, saveCustomBosses } from "./storage/featureFlags";
import { ChallengeBestStore } from "./storage/challenge";
import { ChallengeScreen } from "./ui/ChallengeScreen";
import { parseDrillFromLocation } from "./game/config/drill";
import type { DrillSelection } from "./game/models";
import { DiscordLink } from "./ui/DiscordLink";
import { DEFAULT_DEBUG_SETTINGS } from "./game/config/debug";
import { ControlsDialog } from "./ui/ControlsDialog";
import { useControlsHotkey } from "./ui/useControlsHotkey";
import { HelpScreen } from "./ui/HelpScreen";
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
import { isCustomBoss } from "./ui/home/bossCards";
import { HomeScreen } from "./ui/home/HomeScreen";
import { TitleLogo } from "./ui/home/TitleLogo";
import { MedalToast } from "./ui/achievements/MedalToast";
import { useMedals } from "./ui/achievements/useMedals";
import { OptionsContext, useStoredOptions } from "./ui/options/OptionsContext";

type Page = "challenge" | "training" | "replays" | "help";

const PAGES: readonly { id: Page; label: string }[] = [
  { id: "challenge", label: "Challenge" },
  { id: "training", label: "Training" },
  { id: "replays", label: "Replays" },
  { id: "help", label: "Help" },
];

/**
 * K14: `?encounter=<id>` links a specific encounter; an unknown id, or a custom
 * boss while its feature flag is off, is ignored and the default (the Queen) is
 * kept, matching how `?seed=` already handles bad input.
 */
function readEncounterIdFromLocation(customBosses: boolean): string | undefined {
  const raw = new URLSearchParams(window.location.search).get("encounter");
  if (raw === null || !ENCOUNTER_LIST.some((entry) => entry.id === raw)) return undefined;
  return customBosses || !isCustomBoss(raw) ? raw : undefined;
}

export default function App() {
  const [customBosses, setCustomBosses] = useState(() => readCustomBosses(() => window.localStorage));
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
  const [chosenEncounterId, setChosenEncounterId] = useState(
    () => readEncounterIdFromLocation(customBosses) ?? DEFAULT_ENCOUNTER_ID,
  );
  // A replay plays whatever it recorded; Training never shows a boss its list hides.
  const selectedEncounterId =
    replay !== null || customBosses || !isCustomBoss(chosenEncounterId)
      ? chosenEncounterId
      : DEFAULT_ENCOUNTER_ID;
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
    readEncounterIdFromLocation(customBosses) !== undefined || drill !== null ? "training" : "challenge",
  );
  const [previewPhase, setPreviewPhase] = useState<number | null>(null);
  const phases = ladderPhasesOf(selectedConfig);
  const shownPhaseIndex = previewPhase ?? drill?.phaseIndices[0] ?? 0;
  const [homeControlsOpen, setHomeControlsOpen] = useState(false);
  const optionsValue = useStoredOptions();
  const { muted, music } = optionsValue.options.sounds;
  const setSound = (key: "muted" | "music", value: boolean) =>
    optionsValue.update((now) => ({ ...now, sounds: { ...now.sounds, [key]: value } }));
  const startButton = useRef<HTMLButtonElement>(null);
  const shell = useRef<HTMLElement>(null);
  const encounterHandle = useRef<EncounterHandle | null>(null);
  const [zoomStorage] = useState(
    () => new ZoomPreference(() => window.localStorage),
  );
  const zoomPreference = useRef<number>(zoomStorage.get());
  const overlaysPreference = useRef(true);
  // A fight takes the whole window: no navbar, no page scroll.
  const inFight = launched || runEncounterId !== null;
  useControlsHotkey(() => setHomeControlsOpen((open) => !open), !inFight);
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
          onChange={(event) => setSound("muted", event.target.checked)}
        />
        Mute
      </label>
      <label className={styles.mute}>
        <input
          type="checkbox"
          aria-label="Play music"
          checked={music}
          onChange={(event) => setSound("music", event.target.checked)}
        />
        Music
      </label>
    </>
  );
  // The page stays as it is while the replay plays, so Stop returns to Replays or to Training.
  const play = (fights: readonly ReplayFile[], index: number) => {
    setChosenEncounterId(fights[index].encounterId);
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
    <OptionsContext.Provider value={optionsValue}>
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
              Controls <kbd aria-hidden="true">K</kbd>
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
              onWatchReplay={watch}
              zoomPreference={zoomPreference}
              overlaysPreference={overlaysPreference}
              zoomStorage={zoomStorage}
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
              history={history}
              historySnapshot={historySnapshot}
              onHistoryChange={onHistoryChange}
              bests={bests}
              library={library}
              sessionTools={audioControls}
              startButton={startButton}
              onRunChange={setRunEncounterId}
            />
          ) : page === "replays" ? (
            <ReplaysScreen library={library} onWatch={watch} />
          ) : page === "help" ? (
            <HelpScreen
              customBosses={customBosses}
              onCustomBossesChange={(shown) => {
                setCustomBosses(shown);
                saveCustomBosses(() => window.localStorage, shown);
                // The selected boss can change with the flag, and a drill belongs to one boss.
                setDrill(null);
              }}
            />
          ) : (
            <HomeScreen
              customBosses={customBosses}
              encounterId={selectedEncounterId}
              config={selectedConfig}
              phases={phases}
              shownPhaseIndex={shownPhaseIndex}
              drill={drill}
              historySnapshot={historySnapshot}
              earnedMedals={medals.earned}
              rulesVersion={rulesVersion}
              startButton={startButton}
              onSelectEncounter={(id) => {
                setChosenEncounterId(id);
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
    </OptionsContext.Provider>
  );
}
