import type { GraphicsOptions } from "../../config/options";
import type { AcceptedHit, EnemyState, SimulationEvent, Vector2 } from "../../models";
import type { AttemptResult, SessionController } from "../../session/session";
import type { DetonationEvent, SimulationState } from "../../simulation/simulation";

export type SessionPhase = SessionController["phase"];

/**
 * What changed between two frames, derived by `FrameEventTracker` from state
 * alone. Presentation only: nothing here feeds back into the simulation.
 */
export type FrameEvents = Readonly<{
  /** The whole second the start countdown just reached (3, 2, 1); null otherwise. */
  countdownTick: number | null;
  /** True on the frame the countdown ends and play begins. */
  started: boolean;
  /** Set on the frame the primary enemy enters another top-level phase. */
  phaseChange: Readonly<{ phaseIndex: number; telegraphColor: string }> | null;
  enemiesSpawned: readonly EnemyState[];
  enemiesRemoved: readonly Readonly<{
    id: number;
    archetypeId: string;
    positionTiles: Vector2;
  }>[];
  /** Shards and bombs created since the previous frame. */
  shotsFired: number;
  /** Shards that first came within graze range of the player this frame (capped). */
  grazes: readonly Vector2[];
  /** Set on the single frame the attempt ends. */
  ended: AttemptResult | null;
}>;

/** Everything one rendered frame knows; handed to every effect listener. */
export type FxFrame = Readonly<{
  state: SimulationState;
  /** "countdown" is the start countdown. No frame is sent while paused. */
  sessionPhase: SessionPhase;
  zoom: number;
  /** The Phaser camera rotation in radians. */
  cameraRotation: number;
  /** Simulated seconds this frame advanced; 0 during the countdown and after the end. */
  activeSeconds: number;
  /** Wall-clock seconds of this frame. */
  deltaSeconds: number;
  /** Hits the player took this frame. */
  hits: readonly AcceptedHit[];
  detonations: readonly DetonationEvent[];
  events: readonly SimulationEvent[];
  derived: FrameEvents;
  /** The weapon aim in radians (as the scene passes it to the session), null when none. */
  aimRadians: number | null;
}>;

/**
 * One presentation-only effect layer (particles, audio, ...). It may read the
 * frame and own Phaser or Web Audio objects; it must never write to the state.
 */
export interface EncounterFxListener {
  frame(frame: FxFrame): void;
  /** A new attempt began (Retry or a drill was applied): drop every transient effect. */
  reset(): void;
  setPaused(paused: boolean): void;
  /** The graphics switches as drawn (plan V63); applies at once, also to a paused scene. */
  setGraphics?(graphics: GraphicsOptions): void;
  destroy(): void;
}
