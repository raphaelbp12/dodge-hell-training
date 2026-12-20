import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from "react";
import {
  createEncounter,
  type EncounterHandle,
  type EncounterView,
} from "../game/phaser/encounter";
import { PALADIN_STATS } from "../game/config/stats";
import type { EncounterConfig } from "../game/config/encounter";
import { ladderPhasesOf } from "./phaseLadderModel";
import { createRuntimeId } from "./runtimeId";
import type { AttemptHistory, HistorySnapshot } from "../storage/attempts";
import type { ZoomPreference } from "../storage/zoom";
import type { DrillSelection } from "../game/models";
import { DEBUG_RULES_VERSION, type DebugSettings } from "../game/config/debug";
import { PhaseSelector } from "./PhaseSelector";
import { useOptions } from "./options/OptionsContext";
import { OptionsDialog } from "./options/OptionsDialog";
import { useOptionsHotkey } from "./useOptionsHotkey";
import { focusFacts } from "../game/phaser/overlay-visibility";
import { KeyHints } from "./KeyHints";
import { ResultsPanel } from "./ResultsPanel";
import type { ReplayFile } from "../game/replay/replay";
import type { ReplayLibrary } from "../storage/replays";
import { drillRulesVersion, speedRulesVersion } from "../game/config/drill";
import { SessionRail } from "./SessionRail";
import { ReplayTransport } from "./replays/ReplayTransport";
import { formatSeconds } from "./format";
import { BossBar } from "./hud/BossBar";
import { PhaseCounter } from "./hud/PhaseCounter";
import { PlayerVitals } from "./hud/PlayerVitals";
import type { LadderPhase } from "./PhaseLadder";
import { liteEffects } from "../game/phaser/fx/quality";
import { GoalCall, SurviveBar } from "./challenge/ChallengeHud";
import { shownGraphics } from "../game/config/options";
import { healthGoalCaption } from "./challenge/goal";
import type { ChallengeSession } from "./challengeSession";
import styles from "../App.module.css";

/**
 * How long the phase-change banner stays up. Presentation only: it matches
 * the 2 s phase telegraph authored in the monster file under `game/data/enemies/`, and changes no rule.
 */
const PHASE_BANNER_SECONDS = 2;

/** Below this share of full health the playfield edge turns ember. Presentation only. */
const DANGER_HEALTH_FRACTION = 0.25;
/** How long "Dodge!" flashes after the countdown, in simulation seconds so pause freezes it. */
const GO_FLASH_SECONDS = 0.8;

/**
 * Optional `?seed=<integer>` pins spawn placement, so a run can be reproduced
 * or shared. Omitted or invalid means a varied opening.
 */
function readSeedFromLocation(): number | undefined {
  const raw = new URLSearchParams(window.location.search).get("seed");
  if (raw === null) return undefined;
  const seed = Number(raw);
  return Number.isFinite(seed) ? Math.trunc(seed) : undefined;
}

export function EncounterScreen({
  zoomPreference,
  overlaysPreference,
  zoomStorage,
  debugSettings,
  onHome,
  history,
  historySnapshot,
  onHistoryChange,
  encounterHandle,
  config,
  displayName,
  drill,
  onDrillChange,
  replayFile = null,
  challenge,
  library,
  onWatchReplay,
  onNextReplay,
}: {
  zoomPreference: RefObject<number>;
  /** Presentation-only overlays flag, kept in memory across Retry and Home (D-50-4). */
  overlaysPreference: RefObject<boolean>;
  zoomStorage: ZoomPreference;
  debugSettings: DebugSettings;
  onHome: () => void;
  history: AttemptHistory;
  historySnapshot: HistorySnapshot;
  onHistoryChange: (snapshot: HistorySnapshot) => void;
  encounterHandle: RefObject<EncounterHandle | null>;
  config: EncounterConfig;
  displayName: string;
  drill: DrillSelection | null;
  onDrillChange: (drill: DrillSelection | null) => void;
  /** A replay to play back with the transport bar; its attempt never reaches history (D-46-8). */
  replayFile?: ReplayFile | null;
  /** A challenge entry: hides the Training-only controls and reports the outcome (plan V54). */
  challenge?: ChallengeSession;
  /** Training only: where a finished attempt's recording may become the encounter's best run. */
  library?: ReplayLibrary;
  /** Training only: plays a recording on this screen's own runtime. */
  onWatchReplay?: (file: ReplayFile) => void;
  /** Set while the replay of a Challenge run has a fight after this one. */
  onNextReplay?: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const phaseButton = useRef<HTMLButtonElement>(null);
  const runtime = encounterHandle;
  const [controlsOpen, setControlsOpen] = useState(false);
  /** Set by the scene's first view, which it publishes at the end of its create(). */
  const scenePublished = useRef(false);
  const [phaseOpen, setPhaseOpen] = useState(false);
  const [replay, setReplay] = useState<ReplayFile | null>(null);
  const [bestSaved, setBestSaved] = useState(false);
  const { options } = useOptions();
  const graphics = shownGraphics(options);
  const initialOptions = useRef(options);
  // The fight starts once, so only the option it started with decides whether the countdown is drawn.
  const [countdownShown] = useState(options.startCountdown);
  const initialDebugSettings = useRef(debugSettings);
  // The launch selection is fixed for this runtime; live Apply updates the
  // session and the shared selector via the App-owned drill state.
  const initialDrill = useRef(drill);
  const initialReplay = useRef(replayFile);
  // A challenge entry is fixed for this runtime: the Challenge screen remounts this screen per entry and per run.
  const initialChallenge = challenge !== undefined;
  const challengeRef = useRef(challenge);
  challengeRef.current = challenge;
  const phases: LadderPhase[] = ladderPhasesOf(config);
  const initialPhaseIndex = drill?.phaseIndices[0] ?? 0;
  const [view, setView] = useState<EncounterView>({
    healthHp: PALADIN_STATS.healthHp,
    elapsedSeconds: 0,
    surviveClockSeconds: 0,
    surviveZone: null,
    hitsTaken: 0,
    playerSpeedStat: replayFile?.playerSpeedStat ?? (challenge || replayFile ? PALADIN_STATS.speed : options.playerSpeedStat),
    status: "countdown",
    countdownRemainingSeconds: config.session.startCountdownSeconds,
    zoom: zoomPreference.current,
    result: null,
    phaseIndex: initialPhaseIndex,
    phaseLabel: phases[initialPhaseIndex]?.label ?? phases[0].label,
    phaseCount: phases.length,
    drill,
    bossHealthFraction: null,
    phaseProgress: 0,
    phaseEndsAtFraction: null,
    phaseTimedSeconds: null,
    phaseClockSeconds: null,
    surviveClockMultiplier: 1,
    subPhaseId: null,
    conditions: [],
  });
  const [banner, setBanner] = useState<{
    label: string;
    colour: string;
  } | null>(null);
  const lastPhaseIndex = useRef(view.phaseIndex);
  // A replay can stop at the end of its recording with the fight still running, so it has no result.
  const replayEnded = replayFile !== null && !!view.playback?.atEnd;
  useEffect(() => {
    if (view.result || replayEnded) resultHeading.current?.focus();
  }, [view.result, replayEnded]);
  useEffect(() => {
    if (view.result) setPhaseOpen(false);
  }, [view.result]);
  useEffect(() => {
    if (view.phaseIndex === lastPhaseIndex.current) return;
    lastPhaseIndex.current = view.phaseIndex;
    if (view.status !== "running") return;
    const phase = phases.find((candidate) => candidate.index === view.phaseIndex);
    setBanner({
      label: view.phaseLabel,
      colour: `var(--telegraph-${phase?.telegraphColor ?? "white"})`,
    });
  }, [view.phaseIndex, view.phaseLabel, view.status]);
  useEffect(() => {
    if (!banner) return;
    const timer = window.setTimeout(() => setBanner(null), PHASE_BANNER_SECONDS * 1000);
    return () => window.clearTimeout(timer);
  }, [banner]);
  useEffect(() => {
    let active = true;
    const runtimeId = createRuntimeId();
    const recordedAttempts = new Set<number>();
    const handle = createEncounter(
      host.current!,
      (nextView) => {
        if (!active) return;
        scenePublished.current = true;
        zoomPreference.current = nextView.zoom;
        setView(nextView);
      },
      {
        config,
        seed: readSeedFromLocation(),
        drill: { drill: initialDrill.current },
        replay: initialReplay.current ?? undefined,
        challengeEntry: challengeRef.current?.entry,
        initialZoom: zoomPreference.current,
        initialOverlaysVisible: overlaysPreference.current,
        onOverlaysVisibleChange: (visible) => {
          if (active) overlaysPreference.current = visible;
        },
        initialOptions: initialOptions.current,
        // A recording holds no debug flags, so playback runs with the defaults.
        // Neither a recording nor a challenge entry takes debug flags (DC-V54-28).
        initialDebugSettings: initialReplay.current || initialChallenge
          ? undefined
          : initialDebugSettings.current,
        onZoomChange: (zoom) => {
          if (!active) return;
          zoomPreference.current = zoom;
          zoomStorage.set(zoom);
        },
        onResult: (result, recording) => {
          if (initialReplay.current) return;
          if (active) setReplay(recording ?? null);
          if (active) setBestSaved(false);
          if (result.rulesVersion === DEBUG_RULES_VERSION) return;
          if (recording && library && !challengeRef.current) {
            void library
              .offerBest(recording, displayName)
              .then((entry) => {
                if (active && entry) setBestSaved(true);
              });
          }
          if (!active || recordedAttempts.has(result.attemptId)) return;
          recordedAttempts.add(result.attemptId);
          const { attemptId, ...metrics } = result;
          onHistoryChange(
            history.save({ id: `${runtimeId}:${attemptId}`, ...metrics }),
          );
          challengeRef.current?.onOutcome(result.outcome, recording ?? null);
        },
        onRetryRequest: initialChallenge ? () => challengeRef.current?.onNewRun() : undefined,
      },
    );
    runtime.current = handle;
    return () => {
      active = false;
      runtime.current = null;
      handle.destroy();
    };
  }, [zoomPreference, overlaysPreference, zoomStorage, history, onHistoryChange, library]);
  useEffect(() => {
    runtime.current?.setOptions(options);
  }, [options]);
  useEffect(() => {
    if (!initialChallenge) runtime.current?.setDebugSettings(debugSettings);
  }, [debugSettings, initialChallenge]);
  const showControls = (open: boolean) => {
    // The scene exists before its create() has run: told about Options that early, it throws and stays stuck.
    if (open && !scenePublished.current) return;
    // Options gives focus back to where it was. Outside <main>, or in the Phases panel that closes here, that
    // leaves it on <body>, where the scene hears neither Esc nor R: the arena takes it first.
    const focused = document.activeElement;
    if (open && (!focusFacts(focused).inAppMain || focused?.closest("#phase-selector")))
      host.current?.focus({ preventScroll: true });
    if (open) setPhaseOpen(false);
    runtime.current?.setControlsOpen(open);
    setControlsOpen(open);
  };
  // A live attempt that has not ended. A replay has the rail's button only: K plays and pauses there.
  useOptionsHotkey(() => showControls(!controlsOpen), replayFile === null && !view.result);
  const openPhasePanel = () => {
    runtime.current?.setControlsOpen(false);
    setControlsOpen(false);
    runtime.current?.pause();
    setPhaseOpen(true);
  };
  const closePhasePanel = () => {
    setPhaseOpen(false);
    runtime.current?.resume();
  };
  const retryAttempt = () => {
    if (challenge) {
      challenge.onNewRun();
      return;
    }
    setPhaseOpen(false);
    runtime.current?.retry();
  };
  // A Challenge fight's replay brings its drill, which is part of the version it was recorded on.
  const currentRulesVersion = speedRulesVersion(
    drillRulesVersion(config.rulesVersion, drill),
    replayFile?.playerSpeedStat ?? PALADIN_STATS.speed,
  );
  const rulesVersionMismatch =
    replayFile !== null && replayFile.rulesVersion !== currentRulesVersion;
  const surviveSeconds =
    challenge?.goal.surviveSeconds ?? config.surviveSeconds ?? null;
  const dangerous =
    view.status === "running" &&
    view.healthHp / PALADIN_STATS.healthHp < DANGER_HEALTH_FRACTION;
  return (
    <div className={styles.sessionGrid}>
      <SessionRail
        view={view}
        displayName={displayName}
        phases={phases}
        phaseOpen={phaseOpen}
        phaseButton={phaseButton}
        onPhases={() => {
          if (phaseOpen) closePhasePanel();
          else openPhasePanel();
        }}
        onResume={() => {
          if (phaseOpen) closePhasePanel();
          else runtime.current?.resume();
        }}
        onRetry={retryAttempt}
        onHome={onHome}
        replay={replayFile !== null}
        onControls={() => showControls(true)}
        onFullscreenDone={() => {
          // Clicking the button blurred the host, which paused play. The layout just
          // changed under the player, so the fight stays paused until they resume it.
          if (view.status === "countdown") host.current?.focus({ preventScroll: true });
        }}
        challenge={challenge}
      />
      <div className={`${styles.liveLayout} ${replayFile ? styles.replayLayout : ""}`}>
        <div className={styles.playfield}>
          <div
            ref={host}
            tabIndex={0}
            role="region"
            aria-label="Encounter"
            data-effects={liteEffects() ? "lite" : "full"}
            className={styles.arena}
          />
          {graphics.screenFlashes && view.status === "running" && view.hitsTaken > 0 && (
            <div
              key={view.hitsTaken}
              className={styles.hitFlash}
              aria-hidden="true"
            />
          )}
          {graphics.screenFlashes && dangerous && <div className={styles.danger} aria-hidden="true" />}
          {graphics.animatedBackground && !liteEffects() && <div className={styles.vignette} aria-hidden="true" />}
          {view.status !== "countdown" && !view.result && (
            <>
              {surviveSeconds === null ? (
                <BossBar
                  view={view}
                  displayName={displayName}
                  phases={phases}
                  caption={challenge && healthGoalCaption(challenge.goal, view.bossHealthFraction)}
                />
              ) : (
                <SurviveBar displayName={displayName} surviveSeconds={surviveSeconds} view={view} />
              )}
              <PhaseCounter view={view} />
              {/* In a run a second clock counting up competes with the goal. */}
              <PlayerVitals view={view} showStreak={!challenge} />
            </>
          )}
          {graphics.phaseBanner && view.status === "running" && view.elapsedSeconds < GO_FLASH_SECONDS && (
            <div className={styles.goFlash} aria-hidden="true" data-text="Dodge!" />
          )}
          {graphics.phaseBanner && banner && !view.result && (
            <div
              className={styles.phaseBanner}
              style={{ "--banner-colour": banner.colour } as CSSProperties}
              aria-hidden="true"
            >
              {banner.label}
            </div>
          )}
          {countdownShown && view.status === "countdown" && (
            <div className={styles.countdown} aria-hidden="true">
              <b className={styles.introName} data-text={displayName} />
              <span key={Math.ceil(view.countdownRemainingSeconds)}>
                {Math.ceil(view.countdownRemainingSeconds)}
              </span>
              <small>{challenge ? challenge.entryLine : view.phaseLabel}</small>
              {challenge && <GoalCall goal={challenge.goal} />}
              <KeyHints retryLabel={challenge ? "Restart run" : undefined} />
            </div>
          )}
          {view.status === "paused" && !replayFile && (
            <div
              className={`${styles.countdown} ${styles.paused}`}
              aria-label="Paused overlay"
            >
              <span>Paused</span>
              {/* Before the lines, which the pause styles pick out by position. */}
              {challenge && <GoalCall goal={challenge.goal} underPlate />}
              <small>{challenge ? challenge.entryLine : view.phaseLabel}</small>
              <small>Press Esc to resume</small>
              <KeyHints retryLabel={challenge ? "Restart run" : undefined} />
              {/* Shown only where the rail sits on the left (wide layout); the arrow is drawn in CSS. */}
              <small className={styles.railHint}>Check the menu on the left</small>
            </div>
          )}
          {replayFile && rulesVersionMismatch && (
            <p role="status" aria-label="Rules version notice">
              This replay was recorded on rules version {replayFile.rulesVersion};
              this game is on {currentRulesVersion}. Playback continues.
            </p>
          )}
          {replayEnded && (
            <section aria-labelledby="replay-ended" className={styles.results}>
              <h2 id="replay-ended" ref={resultHeading} tabIndex={-1}>
                Replay ended
              </h2>
              <p>
                {formatSeconds(view.elapsedSeconds, 1)}, {view.hitsTaken}{" "}
                {view.hitsTaken === 1 ? "hit" : "hits"}
              </p>
              {onNextReplay && (
                <button type="button" onClick={onNextReplay}>
                  Next fight
                </button>
              )}
              <button type="button" onClick={() => runtime.current?.retry()}>
                Watch again
              </button>
              <button type="button" onClick={onHome}>
                Stop
              </button>
            </section>
          )}
          {view.result && !replayFile && (
            <ResultsPanel
              view={view}
              config={config}
              displayName={displayName}
              historySnapshot={historySnapshot}
              heading={resultHeading}
              replay={challenge ? null : replay}
              bestSaved={bestSaved}
              onWatchReplay={onWatchReplay}
              onSaveReplay={
                library
                  ? async (file) => {
                      const entry = await library.save(file, displayName);
                      return entry
                        ? { saved: entry.name }
                        : { warning: library.warning ?? "The replay could not be saved." };
                    }
                  : undefined
              }
              onRetry={() => runtime.current?.retry()}
              onHome={onHome}
              challenge={challenge}
            />
          )}
        </div>
        {replayFile && view.playback && (
          <ReplayTransport
            playback={view.playback}
            paused={view.status === "paused"}
            keysEnabled={!controlsOpen}
            onPlay={() => runtime.current?.resume()}
            onPause={() => runtime.current?.pause()}
            onSeek={(step) => runtime.current?.seekReplay(step)}
            onSeekBy={(delta) => runtime.current?.seekReplay(delta, true)}
            onSpeed={(speed) => runtime.current?.setReplaySpeed(speed)}
            onRestart={() => runtime.current?.retry()}
          />
        )}
        {phaseOpen && (
          <PhaseSelector
            mode="live"
            phases={phases}
            drill={drill}
            activePhaseIndex={view.phaseIndex}
            activePhaseLabel={view.phaseLabel}
            onChange={onDrillChange}
            onApply={() => runtime.current?.applyDrill(drill)}
            onClose={closePhasePanel}
          />
        )}
      </div>
      {controlsOpen && (
        <OptionsDialog onClose={() => showControls(false)} />
      )}
    </div>
  );
}
