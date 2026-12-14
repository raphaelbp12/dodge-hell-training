import type Phaser from "phaser";
import { overlayTextStyle, presentation } from "./presentation";

/** One floating "-N" damage label, origin at its bottom centre. */
export function createNumberText(
  scene: Phaser.Scene,
  damageHp: number,
  color: string,
): Phaser.GameObjects.Text {
  const policy = presentation.hitNumbers;
  return scene.add
    .text(0, 0, `-${damageHp}`, {
      ...overlayTextStyle(policy.fontSizeCssPixels),
      color,
      stroke: policy.stroke,
      strokeThickness: policy.strokeCssPixels,
    })
    .setOrigin(0.5, 1)
    .setDepth(4);
}
