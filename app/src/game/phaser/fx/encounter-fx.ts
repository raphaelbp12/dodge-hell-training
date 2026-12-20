import type Phaser from "phaser";
import { DEFAULT_GAME_OPTIONS, type GraphicsOptions, type SoundOptions } from "../../config/options";
import type { AcceptedHit, SimulationEvent } from "../../models";
import type { SessionController } from "../../session/session";
import type { DetonationEvent } from "../../simulation/simulation";
import { createAudioFx, type AudioFx } from "./audio";
import { FrameEventTracker } from "./frame-events";
import { createJuiceFx } from "./juice";
import { liteEffects } from "./quality";
import type { EncounterFxListener } from "./types";

const MILLISECONDS_PER_SECOND = 1000;

/**
 * The encounter scene's single door to every presentation-only effect layer
 * (visual juice and audio). The scene reports each frame once; this derives
 * the frame's events and fans it out. Nothing here writes to the simulation.
 */
export class EncounterFx {
  private readonly tracker = new FrameEventTracker();
  private readonly scene: Phaser.Scene;
  private readonly getHost: () => HTMLElement;
  private readonly getAudioContext: () => AudioContext | null;
  private audio: AudioFx | null = null;
  /** Built on the first frame: a scene cannot add objects before it has booted. */
  private listeners: readonly EncounterFxListener[] | null = null;
  private sounds: SoundOptions = DEFAULT_GAME_OPTIONS.sounds;
  private graphics: GraphicsOptions = DEFAULT_GAME_OPTIONS.graphics;

  constructor(
    scene: Phaser.Scene,
    getHost: () => HTMLElement,
    getAudioContext: () => AudioContext | null,
  ) {
    this.scene = scene;
    this.getHost = getHost;
    this.getAudioContext = getAudioContext;
  }

  private layers(): readonly EncounterFxListener[] {
    if (!this.listeners) {
      this.audio = createAudioFx(this.getAudioContext);
      this.audio.setSounds(this.sounds);
      const juice = liteEffects() ? [] : [createJuiceFx(this.scene, this.getHost())];
      this.listeners = [...juice, this.audio];
      for (const listener of this.listeners) listener.setGraphics?.(this.graphics);
    }
    return this.listeners;
  }

  /** Reports one rendered frame; `activeSeconds` is the simulated time it advanced. */
  frame(
    session: SessionController,
    zoom: number,
    cameraRotation: number,
    deltaMilliseconds: number,
    activeSeconds: number,
    hits: readonly AcceptedHit[] = [],
    detonations: readonly DetonationEvent[] = [],
    events: readonly SimulationEvent[] = [],
    aimRadians: number | null = null,
  ): void {
    const state = session.simulation;
    const frame = {
      state,
      sessionPhase: session.phase,
      zoom,
      cameraRotation,
      activeSeconds,
      deltaSeconds: deltaMilliseconds / MILLISECONDS_PER_SECOND,
      hits,
      detonations,
      events,
      aimRadians,
      derived: this.tracker.step(
        state,
        session.phase,
        session.countdownRemainingSeconds,
        session.result,
      ),
    };
    for (const listener of this.layers()) listener.frame(frame);
  }

  reset(): void {
    this.tracker.reset();
    for (const listener of this.listeners ?? []) listener.reset();
  }

  setPaused(paused: boolean): void {
    for (const listener of this.listeners ?? []) listener.setPaused(paused);
  }

  setSounds(sounds: SoundOptions): void {
    this.sounds = sounds;
    this.audio?.setSounds(sounds);
  }

  setGraphics(graphics: GraphicsOptions): void {
    this.graphics = graphics;
    for (const listener of this.listeners ?? []) listener.setGraphics?.(graphics);
  }

  destroy(): void {
    for (const listener of this.listeners ?? []) listener.destroy();
    this.listeners = [];
  }
}
