import { cloneSimulation } from "../bot/bot";
import type {
  AcceptedHit,
  SimulationEvent,
  SimulationInput,
} from "../models";
import {
  advanceSimulation,
  createSimulation,
  type DetonationEvent,
  type SimulationState,
} from "../simulation/simulation";
import { ReplayPlayer, replaySetupOf, type ReplayFile } from "./replay";

export const PLAYBACK_SPEEDS = [0.25, 0.5, 1, 2, 4] as const;

/** A seek restores the nearest stored state at or before its target; this is the spacing of those states. */
export const CHECKPOINT_INTERVAL_SECONDS = 2;

/** Same tolerance the live replay loop always used, so frame chunking cannot change a result. */
const STEP_TOLERANCE_SECONDS = 1e-9;

/**
 * `hit.step` is the fixed step the hit landed in (the shown state at `step + 1`
 * includes it). `phase.step` is the step in which the primary enemy entered
 * `phaseIndex`; the opening phase is not marked.
 */
export type ReplayMark =
  | Readonly<{ kind: "hit"; step: number; damageHp: number }>
  | Readonly<{ kind: "phase"; step: number; phaseIndex: number }>;

export type PlaybackView = Readonly<{
  /** The fixed step the shown simulation is at. */
  step: number;
  /** Timeline length: the file's durationSteps, shortened once the scan sees the simulation finish earlier. */
  totalSteps: number;
  /** Marks and checkpoints exist up to here; a seek is clamped to it. */
  scannedSteps: number;
  fixedStepSeconds: number;
  /** Sorted by step. Keeps the same array identity until a mark is added. */
  marks: readonly ReplayMark[];
  speed: number;
  atEnd: boolean;
  /** null while the scan runs; then whether the re-simulation matched the file's hitsTaken and ended exactly at durationSteps. */
  verified: boolean | null;
}>;

export type PlaybackCallbacks = Readonly<{
  onHit?: (hit: AcceptedHit) => void;
  onDetonation?: (event: DetonationEvent) => void;
  onEvents?: (events: readonly SimulationEvent[]) => void;
}>;

const isFinished = (state: SimulationState): boolean =>
  state.phase === "ended" || state.phase === "cleared";

const primaryPhaseIndex = (state: SimulationState): number | undefined =>
  state.enemies.find(
    (enemy) => enemy.archetypeId === state.config.primaryArchetypeId,
  )?.phaseIndex;

export class ReplayPlayback {
  /** The shown simulation; replaced (not mutated) by `seek`. */
  state: SimulationState;
  private readonly file: ReplayFile;
  private readonly player: ReplayPlayer;
  private readonly fixedStepSeconds: number;
  private readonly checkpointSteps: number;
  private pendingSeconds = 0;
  private playbackSpeed = 1;

  private readonly scanState: SimulationState;
  private scanFinished = false;
  private marks: readonly ReplayMark[] = [];
  /** Index k holds the state at step k * checkpointSteps. */
  private readonly checkpoints: SimulationState[] = [];
  private lastScanPhaseIndex: number | undefined;
  private totalSteps: number;

  constructor(file: ReplayFile, setup = replaySetupOf(file)) {
    this.file = file;
    this.player = new ReplayPlayer(file);
    const { config, drill } = setup;
    this.fixedStepSeconds = config.simulation.fixedStepSeconds;
    this.checkpointSteps = Math.max(
      1,
      Math.round(CHECKPOINT_INTERVAL_SECONDS / this.fixedStepSeconds),
    );
    // The same options a live session passes, so the two simulations start alike.
    const options = { drill, playerSpeedStat: file.playerSpeedStat };
    this.state = createSimulation(config, file.seed, options);
    this.scanState = createSimulation(config, file.seed, options);
    this.lastScanPhaseIndex = primaryPhaseIndex(this.scanState);
    this.checkpoints.push(cloneSimulation(this.scanState));
    this.totalSteps = file.durationSteps;
    this.checkScanEnd();
  }

  get speed(): number {
    return this.playbackSpeed;
  }

  setSpeed(speed: number): void {
    if (!(PLAYBACK_SPEEDS as readonly number[]).includes(speed))
      throw new RangeError(`Unsupported playback speed: ${speed}`);
    this.playbackSpeed = speed;
  }

  get atEnd(): boolean {
    return isFinished(this.state) || this.state.ticksElapsed >= this.file.durationSteps;
  }

  /** The recorded input for the step the shown simulation runs next. */
  inputNow(): SimulationInput {
    return this.player.inputAt(this.state.ticksElapsed);
  }

  /** Steps the shown simulation by whole fixed steps of `elapsedSeconds * speed`. */
  advance(elapsedSeconds: number, callbacks: PlaybackCallbacks = {}): void {
    this.pendingSeconds += elapsedSeconds * this.playbackSpeed;
    while (
      this.pendingSeconds + STEP_TOLERANCE_SECONDS >= this.fixedStepSeconds &&
      !this.atEnd
    ) {
      this.pendingSeconds -= this.fixedStepSeconds;
      const result = this.step(this.state);
      for (const hit of result.acceptedHits) callbacks.onHit?.(hit);
      for (const event of result.detonations) callbacks.onDetonation?.(event);
      callbacks.onEvents?.(result.events);
    }
    if (this.atEnd) this.pendingSeconds = 0;
  }

  /** Moves the shown simulation to `step`, silently and exactly as a straight run would reach it. */
  seek(step: number): void {
    const target = Math.max(0, Math.min(Math.trunc(step), this.scannedSteps));
    const checkpoint = this.checkpoints[Math.floor(target / this.checkpointSteps)];
    this.state = cloneSimulation(checkpoint);
    while (this.state.ticksElapsed < target && !isFinished(this.state))
      this.step(this.state);
    this.pendingSeconds = 0;
  }

  /** Runs the scan simulation while `shouldContinue()` holds; the scene bounds it by wall-clock time. */
  scan(shouldContinue: () => boolean): void {
    const added: ReplayMark[] = [];
    while (!this.scanFinished && shouldContinue()) {
      const step = this.scanState.ticksElapsed;
      const result = this.step(this.scanState);
      for (const hit of result.acceptedHits)
        added.push({ kind: "hit", step, damageHp: hit.damageHp });
      const phaseIndex = primaryPhaseIndex(this.scanState);
      if (phaseIndex !== undefined && phaseIndex !== this.lastScanPhaseIndex)
        added.push({ kind: "phase", step, phaseIndex });
      this.lastScanPhaseIndex = phaseIndex ?? this.lastScanPhaseIndex;
      if (this.scanState.ticksElapsed % this.checkpointSteps === 0)
        this.checkpoints.push(cloneSimulation(this.scanState));
      this.checkScanEnd();
    }
    if (added.length > 0) this.marks = [...this.marks, ...added];
  }

  get scannedSteps(): number {
    return this.scanState.ticksElapsed;
  }

  view(): PlaybackView {
    return {
      step: this.state.ticksElapsed,
      totalSteps: this.totalSteps,
      scannedSteps: this.scannedSteps,
      fixedStepSeconds: this.fixedStepSeconds,
      marks: this.marks,
      speed: this.playbackSpeed,
      atEnd: this.atEnd,
      verified: this.scanFinished
        ? this.scanState.ticksElapsed === this.file.durationSteps &&
          this.scanState.hitsTaken === this.file.hitsTaken
        : null,
    };
  }

  private checkScanEnd(): void {
    if (
      isFinished(this.scanState) ||
      this.scanState.ticksElapsed >= this.file.durationSteps
    ) {
      this.scanFinished = true;
      this.totalSteps = this.scanState.ticksElapsed;
    }
  }

  /** Exactly one fixed step: the accumulator is cleared so no remainder can add or drop a tick. */
  private step(state: SimulationState): ReturnType<typeof advanceSimulation> {
    state.accumulatorSeconds = 0;
    return advanceSimulation(
      state,
      this.fixedStepSeconds,
      this.player.inputAt(state.ticksElapsed),
    );
  }
}
