import Phaser from "phaser";
import type { Vector2 } from "../models";
import type { SimulationState } from "../simulation/simulation";
import { uprightPlacement } from "./camera-upright";
import { PLAYER_DRAWN_VERTICES_TILES, overlayTextStyle, pixelsPerTile, presentation } from "./presentation";
import { nextTimeCounterLabel, timeCounterOffsetY } from "./time-counter";

/** The elapsed-time label above the player (plan V48): one Phaser text, set only when its string changes. */
export class TimeCounterText {
  private readonly text: Phaser.GameObjects.Text;
  private label: string | null = null;

  constructor(scene: Phaser.Scene) {
    const policy = presentation.timeCounter;
    this.text = scene.add
      .text(0, 0, "", {
        ...overlayTextStyle(policy.fontSizeCssPixels),
        color: policy.color,
        stroke: policy.stroke,
        strokeThickness: policy.strokeCssPixels,
      })
      .setOrigin(0.5, 1)
      .setDepth(4);
  }

  /** Updates the label and keeps it upright and scaled to the zoom (D-48-6). */
  update(
    elapsedSeconds: number,
    anchor: Vector2,
    bodyVerticesTiles: readonly { y: number }[],
    zoom: number,
    cameraRotation: number,
    visible = true,
  ): void {
    this.text.setVisible(visible);
    const next = nextTimeCounterLabel(this.label, elapsedSeconds);
    if (next !== null) this.text.setText((this.label = next));
    const placed = uprightPlacement(
      anchor,
      {
        x: 0,
        y: timeCounterOffsetY({
          topTiles: Math.min(...bodyVerticesTiles.map((vertex) => vertex.y)),
          pixelsPerTile,
          zoom: zoom,
          gapCssPixels: presentation.timeCounter.gapCssPixels,
        }),
      },
      cameraRotation,
    );
    this.text.setScale(1 / zoom).setRotation(placed.rotation).setPosition(placed.x, placed.y);
  }

  inspect(): TimeCounterInspection {
    const { x, y, width, height } = this.text.getBounds();
    return { text: this.text.text, visible: this.text.visible, rotation: this.text.rotation, bounds: { x, y, width, height } };
  }
}

/** The label's text, rotation and world-pixel bounds (left, top, width, height). */
export interface TimeCounterInspection {
  text: string;
  visible: boolean;
  rotation: number;
  bounds: { x: number; y: number; width: number; height: number };
}

interface TimeCounterView {
  state: SimulationState;
  zoom: number;
  cameraRotation: number;
  overlaysVisible?: boolean;
  /** The player's drawn body for the chosen skin; omitted means the Paladin's. */
  playerVerticesTiles?: readonly Vector2[];
}

const counters = new WeakMap<Phaser.Scene, TimeCounterText>();

/** Creates the scene's counter and updates it after every scene update; `view` is read each frame. */
export function attachTimeCounter(scene: Phaser.Scene, view: () => TimeCounterView): void {
  const counter = new TimeCounterText(scene);
  counters.set(scene, counter);
  const refresh = () => {
    const { state, zoom, cameraRotation, overlaysVisible, playerVerticesTiles } = view();
    const { x, y } = state.player.positionTiles;
    const anchor = { x: x * pixelsPerTile, y: y * pixelsPerTile };
    counter.update(state.elapsedSeconds, anchor, playerVerticesTiles ?? PLAYER_DRAWN_VERTICES_TILES, zoom, cameraRotation, overlaysVisible);
  };
  scene.events.on(Phaser.Scenes.Events.POST_UPDATE, refresh);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.POST_UPDATE, refresh));
}

export function inspectTimeCounter(scene: Phaser.Scene): TimeCounterInspection | null {
  return counters.get(scene)?.inspect() ?? null;
}
