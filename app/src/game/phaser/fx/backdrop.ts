import type Phaser from "phaser";
import type { SimulationState } from "../../simulation/simulation";
import { pixelsPerTile } from "../presentation";
import { animationAt, buildScenery, type Prim, type Scenery } from "./backdrop/layout";

/** Below the floor (depth 0): static scenery, then the animated touches. */
const stillDepth = -3;
const animatedDepth = -2;

function drawPrim(g: Phaser.GameObjects.Graphics, prim: Prim, alpha: number, dx: number, dy: number): void {
  const p = pixelsPerTile;
  const { pts } = prim;
  g.fillStyle(prim.colour, alpha);
  if (prim.shape === "circle") {
    g.fillCircle((pts[0]! + dx) * p, (pts[1]! + dy) * p, pts[2]! * p);
  } else if (prim.shape === "line") {
    g.lineStyle(Math.max(1, (prim.widthTiles ?? 0.1) * p), prim.colour, alpha);
    g.lineBetween((pts[0]! + dx) * p, (pts[1]! + dy) * p, (pts[2]! + dx) * p, (pts[3]! + dy) * p);
  } else {
    g.beginPath();
    g.moveTo((pts[0]! + dx) * p, (pts[1]! + dy) * p);
    for (let i = 2; i < pts.length; i += 2) g.lineTo((pts[i]! + dx) * p, (pts[i + 1]! + dy) * p);
    g.closePath();
    g.fillPath();
  }
}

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
  private still: Phaser.GameObjects.Graphics | null = null;
  private animated: Phaser.GameObjects.Graphics | null = null;
  private scenery: Scenery | null = null;
  private lastSeconds = Number.NaN;
  private readonly reducedMotion: boolean;

  constructor(scene: Phaser.Scene, getState: () => SimulationState) {
    this.scene = scene;
    this.getState = getState;
    this.reducedMotion =
      typeof window !== "undefined" &&
      (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);
  }

  /** Called once, right after the arena floor is drawn. */
  drawStatic(): void {
    this.destroy();
    const { config } = this.getState();
    const scenery = buildScenery(config.arena.shape, config.primaryArchetypeId);
    this.scenery = scenery;
    const g = this.scene.add.graphics().setDepth(stillDepth);
    const p = pixelsPerTile;
    const { x, y } = scenery.centre;
    const h = scenery.baseHalfTiles;
    g.fillStyle(scenery.baseColour, 1).fillRect((x - h) * p, (y - h) * p, 2 * h * p, 2 * h * p);
    for (const prim of scenery.still) drawPrim(g, prim, prim.alpha, 0, 0);
    this.still = g;
    this.animated = this.scene.add.graphics().setDepth(animatedDepth);
    this.lastSeconds = Number.NaN;
    this.draw(1, 0);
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
      drawPrim(animated, prim, prim.alpha * alpha, dx, dy);
    }
  }

  destroy(): void {
    this.still?.destroy();
    this.animated?.destroy();
    this.still = null;
    this.animated = null;
    this.scenery = null;
  }
}
