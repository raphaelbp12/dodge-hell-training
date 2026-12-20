import type Phaser from "phaser";
import type { SimulationState } from "../../simulation/simulation";
import { pixelsPerTile } from "../presentation";
import { animationAt, bakeScale, buildScenery, type Prim, type Scenery } from "./backdrop/layout";
import { liteEffects } from "./quality";
import { prefersReducedMotion } from "../../reduced-motion";

/** Below the floor (depth 0): static scenery, then the animated touches. */
const stillDepth = -3;
const animatedDepth = -2;
const worldView: View = { originX: 0, originY: 0, scale: 1 };

/** Maps world tiles to graphics pixels: (tile - origin) * pixelsPerTile * scale. */
type View = Readonly<{ originX: number; originY: number; scale: number }>;

function drawPrim(g: Phaser.GameObjects.Graphics, prim: Prim, view: View, alpha: number, dx: number, dy: number): void {
  const k = pixelsPerTile * view.scale;
  const X = (t: number) => (t + dx - view.originX) * k;
  const Y = (t: number) => (t + dy - view.originY) * k;
  const { pts } = prim;
  g.fillStyle(prim.colour, alpha);
  if (prim.shape === "circle") {
    g.fillCircle(X(pts[0]!), Y(pts[1]!), pts[2]! * k);
  } else if (prim.shape === "line") {
    g.lineStyle(Math.max(1, (prim.widthTiles ?? 0.1) * k), prim.colour, alpha);
    g.lineBetween(X(pts[0]!), Y(pts[1]!), X(pts[2]!), Y(pts[3]!));
  } else {
    g.beginPath();
    g.moveTo(X(pts[0]!), Y(pts[1]!));
    for (let i = 2; i < pts.length; i += 2) g.lineTo(X(pts[i]!), Y(pts[i + 1]!));
    g.closePath();
    g.fillPath();
  }
}

let nextTextureId = 0;

/**
 * Presentation-only scenery outside and around the arena floor, plus a rim
 * that makes the floor read as a platform. Shared by the live encounter and
 * the Home preview. World space, below the floor, so it never touches the
 * floor's own pixels. Animation reads the simulation clock, so it freezes in
 * pause.
 */
export class Backdrop {
  private readonly scene: Phaser.Scene;
  private readonly getState: () => SimulationState;
  private still: Phaser.GameObjects.Image | null = null;
  private textureKey: string | null = null;
  private animated: Phaser.GameObjects.Graphics | null = null;
  private scenery: Scenery | null = null;
  private lastSeconds = Number.NaN;
  private readonly reducedMotion: boolean;
  private visible = true;

  constructor(scene: Phaser.Scene, getState: () => SimulationState) {
    this.scene = scene;
    this.getState = getState;
    this.reducedMotion = prefersReducedMotion();
  }

  /** Called once, right after the arena floor is drawn. */
  drawStatic(): void {
    this.destroy();
    if (liteEffects()) return;
    const { config } = this.getState();
    const scenery = buildScenery(config.arena.shape, config.primaryArchetypeId);
    this.scenery = scenery;
    // Bake once: an immediate-mode Graphics would resubmit every primitive each frame.
    const { x, y } = scenery.centre;
    const side = Math.round(2 * scenery.baseHalfTiles * pixelsPerTile * bakeScale);
    const g = this.scene.make.graphics({}, false);
    const bakeView = { originX: x - scenery.baseHalfTiles, originY: y - scenery.baseHalfTiles, scale: bakeScale };
    for (const prim of scenery.still) drawPrim(g, prim, bakeView, prim.alpha, 0, 0);
    const key = `backdrop-${nextTextureId++}`;
    g.generateTexture(key, side, side);
    g.destroy();
    this.textureKey = key;
    this.still = this.scene.add
      .image(x * pixelsPerTile, y * pixelsPerTile, key)
      .setScale(1 / bakeScale)
      .setDepth(stillDepth);
    this.animated = this.scene.add.graphics().setDepth(animatedDepth);
    this.lastSeconds = Number.NaN;
    this.setVisible(this.visible);
    this.draw(1, 0);
  }

  /** The "Animated background" option (DC-V63-36): the whole layer, its still scenery included. */
  setVisible(visible: boolean): void {
    this.visible = visible;
    this.still?.setVisible(visible);
    this.animated?.setVisible(visible);
  }

  /** Called once per drawn frame. */
  draw(_zoom: number, _cameraRotation: number): void {
    const { animated, scenery } = this;
    if (!animated || !scenery) return;
    const seconds = this.reducedMotion ? 0 : this.getState().elapsedSeconds;
    if (seconds === this.lastSeconds) return;
    this.lastSeconds = seconds;
    animated.clear();
    for (const prim of scenery.animated) {
      const { alpha, dx, dy } = animationAt(prim.anim!, seconds);
      drawPrim(animated, prim, worldView, prim.alpha * alpha, dx, dy);
    }
  }

  destroy(): void {
    this.still?.destroy();
    if (this.textureKey && this.scene.textures.exists(this.textureKey)) this.scene.textures.remove(this.textureKey);
    this.textureKey = null;
    this.animated?.destroy();
    this.still = null;
    this.animated = null;
    this.scenery = null;
  }
}
