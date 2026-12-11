import type Phaser from "phaser";
import type { SimulationState } from "../../simulation/simulation";

/**
 * Presentation-only scenery outside and around the arena floor. Shared by the
 * live encounter and the Home preview. Stub until implemented.
 */
export class Backdrop {
  // oxlint-disable-next-line no-useless-constructor -- stub keeps the final signature
  constructor(_scene: Phaser.Scene, _getState: () => SimulationState) {}
  /** Called once, right after the arena floor is drawn. */
  drawStatic(): void {}
  /** Called once per drawn frame. */
  draw(_zoom: number, _cameraRotation: number): void {}
  destroy(): void {}
}
