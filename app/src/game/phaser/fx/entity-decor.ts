import type Phaser from "phaser";
import type { SimulationState } from "../../simulation/simulation";

/**
 * Presentation-only decoration of the player and enemies (shadows, detail,
 * wings ...), drawn around the hitbox polygons `ArenaRenderer` keeps drawing.
 * Shared by the live encounter and the Home preview. Stub until implemented.
 */
export class EntityDecor {
  // oxlint-disable-next-line no-useless-constructor -- stub keeps the final signature
  constructor(_scene: Phaser.Scene, _getState: () => SimulationState) {}
  /** Called once per drawn frame, after the bodies and projectiles. */
  draw(_zoom: number, _cameraRotation: number): void {}
  destroy(): void {}
}
