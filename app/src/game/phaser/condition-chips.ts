import type Phaser from "phaser";
import { conditionChipLabel, type VisibleCondition } from "../simulation/conditions";
import { presentation } from "./presentation";
import { uprightPlacement } from "./camera-upright";

/** Draws one labelled chip per condition below the health bar and returns the created texts. */
export function drawConditionChipsFor(
  scene: Phaser.Scene,
  chips: Phaser.GameObjects.Graphics,
  conditions: readonly VisibleCondition[],
  anchor: { x: number; y: number },
  left: number,
  topOfBar: number,
  border: number,
  zoom: number,
  cameraRotation: number,
): Phaser.GameObjects.Text[] {
  const policy = presentation.conditionChip;
  const texts: Phaser.GameObjects.Text[] = [];
  chips.clear();
  let top = topOfBar + border + policy.gapAboveHealthBarCssPixels / zoom;
  for (const condition of conditions) {
    const text = scene.add
      .text(0, 0, conditionChipLabel(condition), {
        fontFamily: '"Barlow Semi Condensed", sans-serif',
        fontStyle: "600",
        fontSize: `${policy.fontSizeCssPixels}px`,
        color: condition.inert ? policy.inertTextColor : policy.activeTextColor,
      })
      .setOrigin(0, 0)
      .setScale(1 / zoom)
      .setDepth(4);
    const width = text.width / zoom + (policy.horizontalPaddingCssPixels * 2) / zoom;
    const height = policy.heightCssPixels / zoom;
    chips
      .fillStyle(condition.inert ? policy.inertFill : policy.activeFill)
      .fillRect(left, top, width, height);
    const placed = uprightPlacement(
      anchor,
      {
        x: left + policy.horizontalPaddingCssPixels / zoom,
        y: top + (height - text.height / zoom) / 2,
      },
      cameraRotation,
    );
    text.setRotation(placed.rotation).setPosition(placed.x, placed.y);
    texts.push(text);
    top += height + policy.gapBetweenCssPixels / zoom;
  }
  return texts;
}
