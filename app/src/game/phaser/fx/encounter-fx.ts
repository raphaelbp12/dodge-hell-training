import type Phaser from "phaser";
import type { AttemptResult } from "../../session/session";
import { createAudioFx, type AudioFx } from "./audio";
import { FrameEventTracker } from "./frame-events";
import { createJuiceFx } from "./juice";
import type { EncounterFxListener, FxFrame } from "./types";

export type FrameInput = Omit<FxFrame, "derived"> & {
  countdownRemainingSeconds: number;
  result: AttemptResult | null;
};

/**
 * The encounter scene's single door to every presentation-only effect layer
 * (visual juice and audio). The scene reports each frame once; this derives
 * the frame's events and fans it out.
 */
export class EncounterFx {
  private readonly tracker = new FrameEventTracker();
  private readonly audio: AudioFx;
  private readonly listeners: readonly EncounterFxListener[];

  constructor(
    scene: Phaser.Scene,
    host: HTMLElement,
    getAudioContext: () => AudioContext | null,
  ) {
    this.audio = createAudioFx(getAudioContext);
    this.listeners = [createJuiceFx(scene, host), this.audio];
  }

  frame(input: FrameInput): void {
    const { countdownRemainingSeconds, result, ...frame } = input;
    const derived = this.tracker.step(
      input.state,
      input.sessionPhase,
      countdownRemainingSeconds,
      result,
    );
    for (const listener of this.listeners) listener.frame({ ...frame, derived });
  }

  reset(): void {
    this.tracker.reset();
    for (const listener of this.listeners) listener.reset();
  }

  setPaused(paused: boolean): void {
    for (const listener of this.listeners) listener.setPaused(paused);
  }

  setMuted(muted: boolean): void {
    this.audio.setMuted(muted);
  }

  setMusicEnabled(enabled: boolean): void {
    this.audio.setMusicEnabled(enabled);
  }

  destroy(): void {
    for (const listener of this.listeners) listener.destroy();
  }
}
