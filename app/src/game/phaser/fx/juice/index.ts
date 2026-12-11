import type Phaser from "phaser";
import type { EncounterFxListener } from "../types";

/** Visual juice for the live encounter: particles, trails, shake. Stub until implemented. */
export function createJuiceFx(
  _scene: Phaser.Scene,
  _host: HTMLElement,
): EncounterFxListener {
  return { frame() {}, reset() {}, setPaused() {}, destroy() {} };
}
