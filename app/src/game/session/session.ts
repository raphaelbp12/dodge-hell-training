import {
  ENCOUNTER_CONFIG,
  ENCOUNTER_CONFIGS,
  type EncounterConfig,
} from "../config/encounter";
import { DEBUG_RULES_VERSION } from "../config/debug";
import type { GameOptions } from "../config/options";
import { assertNonnegative, PALADIN_STATS } from "../config/stats";
import type {
  AcceptedHit,
  DrillSelection,
  SessionPhase,
  SimulationEvent,
  SimulationInput,
} from "../models";
import type {
  CreateSimulationOptions,
  SimulationState,
} from "../simulation/simulation";
import {
  advanceSimulation,
  type DetonationEvent,
  createSimulation,
  setDebugSettings,
} from "../simulation/simulation";
import { ReplayPlayback } from "../replay/playback";
import { ReplayRecorder, replaySetupOf, type ReplayFile } from "../replay/replay";
import type { PlaylistEntry } from "../config/playlists";
import { arbitrarySeed } from "../simulation/random";
import {
  DEFAULT_DEBUG_SETTINGS,
  validateDebugSettings,
  type DebugSettings,
} from "../config/debug";

export type AttemptResult = Readonly<{
  attemptId: number;
  rulesVersion: string;
  elapsedSeconds: number;
  /** Plan V59: the time the survive goal is measured in; equals `elapsedSeconds` without a zone. */
  surviveClockSeconds?: number;
  hitsTaken: number;
  outcome: "death" | "cleared";
}>;

/**
 * Chooses the input for the fixed step an advance starts at. Live play passes
 * the player's input through; a replay player will substitute its own.
 */
export type InputSource = (
  step: number,
  liveInput: SimulationInput,
) => SimulationInput;

const liveInputSource: InputSource = (_step, liveInput) => liveInput;

function isFinished(state: SimulationState): boolean {
  return state.phase === "ended" || state.phase === "cleared";
}

function dispatchAdvance(
  advance: ReturnType<typeof advanceSimulation>,
  onHit?: (hit: AcceptedHit) => void,
  onDetonation?: (event: DetonationEvent) => void,
  onEvents?: (events: readonly SimulationEvent[]) => void,
): void {
  for (const hit of advance.acceptedHits) onHit?.(hit);
  for (const event of advance.detonations) onDetonation?.(event);
  onEvents?.(advance.events);
}

export class SessionController {
  phase: SessionPhase = "home";
  private liveSimulation: SimulationState;
  /** Set only for a replay; it owns the shown simulation, which `seek` replaces. */
  readonly playback: ReplayPlayback | null;
  countdownRemainingSeconds = 0;
  attemptId = 0;
  result: AttemptResult | null = null;
  /** The latest ended attempt's recording; kept in memory only (D-46-2). */
  recording: ReplayFile | null = null;
  inputSource: InputSource = liveInputSource;
  /** True for a playback attempt, which never writes history or best times (D-46-8). */
  isReplay = false;
  private recorder = new ReplayRecorder();
  private attemptSeed = 0;
  private readonly config: EncounterConfig;
  private readonly countdownRoundingToleranceSeconds: number;
  private phaseBeforePause: "countdown" | "playing" = "playing";
  private debugSettings = DEFAULT_DEBUG_SETTINGS;
  /** Supplies each attempt's seed; injected so a test can pin placement. */
  private nextSeed: () => number;
  /** Drill mode (step 22.5): a single phase to start in and optionally loop. */
  private drillOptions: CreateSimulationOptions;
  private readonly challengeEntry: PlaylistEntry | undefined;
  private startCountdown = true;
  private nextSpeedStat: number = PALADIN_STATS.speed;
  /** The speed of the attempt shown; a replay's own, the Paladin's in a Challenge (DC-V63-8, DC-V63-10). */
  playerSpeedStat: number = PALADIN_STATS.speed;

  constructor(
    nextSeed: () => number = arbitrarySeed,
    drillOptions: CreateSimulationOptions = {},
    config: EncounterConfig = ENCOUNTER_CONFIG,
    /** Plays this file back: its encounter and seed replace the other arguments (D-46-4). */
    replay?: ReplayFile,
    /** A Challenge fight: the entry `config` and the drill were resolved from, which its recording names. */
    challengeEntry?: PlaylistEntry,
  ) {
    this.nextSeed = replay ? () => replay.seed : nextSeed;
    this.drillOptions = drillOptions;
    this.challengeEntry = challengeEntry;
    const setup = replay && replaySetupOf(replay);
    this.config = setup ? setup.config : config;
    this.playback = replay ? new ReplayPlayback(replay, setup) : null;
    this.isReplay = replay !== undefined;
    this.playerSpeedStat = replay?.playerSpeedStat ?? PALADIN_STATS.speed;
    this.countdownRoundingToleranceSeconds =
      this.config.session.startCountdownSeconds * Number.EPSILON * 32;
    this.liveSimulation = createSimulation(
      this.config,
      this.nextSeed(),
      this.drillOptions,
    );
  }

  /** The simulation being shown; in a replay always the playback's current state. */
  get simulation(): SimulationState {
    return this.playback ? this.playback.state : this.liveSimulation;
  }

  /** The options an attempt takes; the simulation never sees them. */
  setOptions(options: Pick<GameOptions, "startCountdown" | "playerSpeedStat">): void {
    this.startCountdown = options.startCountdown;
    this.nextSpeedStat = options.playerSpeedStat;
  }

  start(): boolean {
    if (this.phase !== "home") return false;
    this.initialize(this.startCountdown ? this.config.session.startCountdownSeconds : 0);
    return true;
  }

  retry(): boolean {
    if (this.phase === "home") return false;
    // A replay restarts at once from step 0; a live attempt counts down.
    this.initialize(
      this.playback ? 0 : this.config.session.retryCountdownSeconds,
    );
    return true;
  }

  /**
   * Applies a drill selection to a live attempt: stores it, starts a fresh
   * attempt with a new seed and no countdown, then pauses so the panel can stay
   * open. Only a live attempt (playing or paused) accepts it, so Home and an
   * ended attempt cannot be resurrected. The abandoned attempt never produces a
   * result, so it cannot enter attempt history.
   *
   * `initialize` fully recreates the simulation, so the fresh primary enemy
   * is already placed by `createSimulation`'s own `spawnEnemy` call, which
   * resolves 40.1's placement rule (arena-center for the Queen, unchanged
   * farthest-from-player for the Crystal Worm). A second, explicit
   * `repositionPrimaryEnemy` pass here would be redundant for arena-center
   * and actively harmful for farthest-from-player - it would re-derive the
   * bearing with `state.enemies.length` already at 1 instead of 0, and, for
   * a player exactly at the arena centre, consume an extra random draw -
   * silently moving the Crystal Worm's spawn and breaking its `?seed=`
   * reproduction. `repositionPrimaryEnemy` stays exported from the
   * simulation module, tested on its own, for a future live-apply path that
   * mutates a running attempt in place instead of recreating it.
   */
  applyDrill(drill: DrillSelection | null): boolean {
    if (this.phase !== "playing" && this.phase !== "paused") return false;
    this.drillOptions = { drill };
    this.initialize(0);
    this.pause();
    return true;
  }

  private initialize(countdownSeconds: number): void {
    this.attemptSeed = this.nextSeed();
    if (this.playback) this.playback.seek(0);
    else {
      if (!this.challengeEntry) this.playerSpeedStat = this.nextSpeedStat;
      this.liveSimulation = createSimulation(this.config, this.attemptSeed, {
        ...this.drillOptions,
        playerSpeedStat: this.playerSpeedStat,
      });
    }
    setDebugSettings(this.simulation, this.debugSettings);
    this.attemptId++;
    this.result = null;
    this.recording = null;
    this.recorder = new ReplayRecorder();
    this.countdownRemainingSeconds = countdownSeconds;
    this.phase = countdownSeconds > 0 ? "countdown" : "playing";
  }

  setDebugSettings(settings: DebugSettings): void {
    // A replay holds no debug flags and seeks restore stored copies, so a flag would show an inconsistent state.
    if (this.isReplay) return;
    validateDebugSettings(settings);
    this.debugSettings = { ...settings };
    if (this.phase === "ended") return;
    setDebugSettings(this.simulation, settings);
  }

  home(): void {
    this.phase = "home";
    this.result = null;
    this.countdownRemainingSeconds = 0;
  }

  pause(): void {
    if (this.phase !== "playing" && this.phase !== "countdown") return;
    this.phaseBeforePause = this.phase;
    this.phase = "paused";
  }

  resume(): void {
    if (this.phase === "paused") this.phase = this.phaseBeforePause;
  }

  /** Replay only: jumps to a step, ends a countdown, and leaves an ended replay paused. */
  seek(step: number): void {
    if (!this.playback) return;
    this.playback.seek(step);
    this.countdownRemainingSeconds = 0;
    if (this.phase === "countdown") this.phase = "playing";
    if (this.phase === "ended") {
      this.phase = "paused";
      this.result = null;
    }
    this.phaseBeforePause = "playing";
  }

  setPlaybackSpeed(speed: number): void {
    this.playback?.setSpeed(speed);
  }

  advance(
    elapsedSeconds: number,
    input: SimulationInput,
    onHit?: (hit: AcceptedHit) => void,
    onDetonation?: (event: DetonationEvent) => void,
    onEvents?: (events: readonly SimulationEvent[]) => void,
  ): AttemptResult | null {
    assertNonnegative(elapsedSeconds, "elapsedSeconds");
    if (this.phase === "countdown") {
      const remainingSeconds = this.countdownRemainingSeconds - elapsedSeconds;
      if (remainingSeconds > this.countdownRoundingToleranceSeconds) {
        this.countdownRemainingSeconds = remainingSeconds;
        return null;
      }
      this.countdownRemainingSeconds = 0;
      this.phase = "playing";
      elapsedSeconds = Math.max(0, -remainingSeconds);
      if (elapsedSeconds <= this.countdownRoundingToleranceSeconds) return null;
    }
    if (this.phase !== "playing") return null;
    if (this.playback) {
      // Playback advances in exact fixed steps, each with its own recorded
      // input, so the result cannot depend on how frames are chunked.
      this.playback.advance(elapsedSeconds, { onHit, onDetonation, onEvents });
      if (!this.playback.atEnd) return null;
    } else {
      const stepInput = this.inputSource(this.simulation.ticksElapsed, input);
      const startStep = this.simulation.ticksElapsed;
      const advance = advanceSimulation(
        this.simulation,
        elapsedSeconds,
        stepInput,
      );
      // Only steps that ran carry an input, so steps strictly increase.
      if (this.simulation.ticksElapsed > startStep)
        this.recorder.observe(startStep, stepInput);
      dispatchAdvance(advance, onHit, onDetonation, onEvents);
      if (!isFinished(this.simulation)) return null;
    }
    this.phase = "ended";
    // A recording that stops at its last step with the fight still going has no result.
    if (!isFinished(this.simulation)) return null;
    this.result = Object.freeze({
      attemptId: this.attemptId,
      rulesVersion: this.simulation.rulesVersion,
      elapsedSeconds: this.simulation.elapsedSeconds,
      ...(this.config.surviveZone
        ? { surviveClockSeconds: this.simulation.surviveClockTicks * this.simulation.config.simulation.fixedStepSeconds }
        : {}),
      hitsTaken: this.simulation.hitsTaken,
      outcome: this.simulation.phase === "cleared" ? "cleared" : "death",
    });
    this.recording = this.isReplay ? null : this.buildRecording();
    return this.result;
  }

  /**
   * A drill or a config outside the shipped encounters cannot be replayed from
   * a seed and the file's fields alone, so it records nothing. A Challenge
   * fight is the exception: its entry names the difficulty and the drill.
   */
  private buildRecording(): ReplayFile | null {
    const entry = this.challengeEntry;
    const encounterId =
      entry?.encounterId ??
      Object.keys(ENCOUNTER_CONFIGS).find(
        (id) => ENCOUNTER_CONFIGS[id] === this.config,
      );
    const { drill, startPhaseIndex } = this.drillOptions;
    if (encounterId === undefined) return null;
    if (!entry && (drill || startPhaseIndex !== undefined)) return null;
    // A replay ignores debug flags, so a debug attempt cannot be reproduced.
    if (this.simulation.rulesVersion === DEBUG_RULES_VERSION) return null;
    return {
      formatVersion: 1,
      rulesVersion: this.simulation.rulesVersion,
      encounterId,
      seed: this.attemptSeed,
      fixedStepSeconds: this.config.simulation.fixedStepSeconds,
      durationSteps: this.simulation.ticksElapsed,
      hitsTaken: this.simulation.hitsTaken,
      outcome: this.simulation.phase === "cleared" ? "cleared" : "death",
      ...(this.playerSpeedStat !== PALADIN_STATS.speed && { playerSpeedStat: this.playerSpeedStat }),
      ...(entry && {
        challenge: {
          difficulty: entry.difficulty,
          ...(entry.drillPhaseIndices && {
            drillPhaseIndices: entry.drillPhaseIndices,
          }),
        },
      }),
      inputs: this.recorder.inputs.slice(),
    };
  }
}
