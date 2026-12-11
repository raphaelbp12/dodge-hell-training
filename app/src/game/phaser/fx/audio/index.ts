import type { EncounterFxListener } from "../types";

export interface AudioFx extends EncounterFxListener {
  /** Silences sound effects and music alike. */
  setMuted(muted: boolean): void;
  /** Turns only the music on or off; sound effects follow `setMuted`. */
  setMusicEnabled(enabled: boolean): void;
}

/** Synthesised sound effects and music for the live encounter. Stub until implemented. */
export function createAudioFx(
  _getContext: () => AudioContext | null,
): AudioFx {
  return {
    frame() {},
    reset() {},
    setPaused() {},
    destroy() {},
    setMuted() {},
    setMusicEnabled() {},
  };
}
