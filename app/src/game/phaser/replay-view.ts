import type Phaser from "phaser";
import type { Vector2 } from "../models";
import type { ReplayPlayback } from "../replay/playback";
import { REPLAY_SCAN_BUDGET_MILLISECONDS, REPLAY_SCAN_MAX_STEPS_PER_FRAME, presentation } from "./presentation";
import { replayAimPixels } from "./replay-aim";

/** Scan progress goes out at the HUD rate, but the result of a finished scan goes out at once. */
export function shouldPublishScan(remainingMilliseconds: number, verified: boolean | null): boolean {
  return remainingMilliseconds <= 0 || verified !== null;
}

/** The aim to show: the recorded one in a replay, the live pointer otherwise. */
export function shownAimRadians(playback: ReplayPlayback | null, liveAim: () => number | null): number | null {
  return playback ? (playback.inputNow().aimRadians ?? null) : liveAim();
}

/** Replay-only scene parts: the budgeted scan with its publish throttle, and the recorded-aim line and ring. */
export class ReplayView {
  private readonly aim: Phaser.GameObjects.Graphics;
  private publishRemainingMilliseconds = 0;

  constructor(scene: Phaser.Scene) {
    this.aim = scene.add.graphics().setDepth(2);
  }

  /** Runs the scan inside a wall-clock budget, also while paused, and calls `publish` when progress is due. */
  scan(playback: ReplayPlayback | null, delta: number, publish: () => void): void {
    if (!playback) return;
    this.publishRemainingMilliseconds -= delta;
    const before = playback.scannedSteps;
    const deadline = performance.now() + REPLAY_SCAN_BUDGET_MILLISECONDS;
    let steps = 0;
    playback.scan(
      () => steps++ < REPLAY_SCAN_MAX_STEPS_PER_FRAME && performance.now() < deadline,
    );
    if (playback.scannedSteps === before) return;
    if (!shouldPublishScan(this.publishRemainingMilliseconds, playback.view().verified)) return;
    this.publishRemainingMilliseconds = presentation.hudIntervalMilliseconds;
    publish();
  }

  clear(): void {
    this.aim.clear();
  }

  /** A thin line from the player to a ring at weapon length along the recorded aim. */
  drawAim(playerTiles: Vector2, aim: number, weaponLengthTiles: number, zoom: number): void {
    const style = presentation.replayAim;
    const { from, to } = replayAimPixels(playerTiles, aim, weaponLengthTiles);
    this.aim
      .lineStyle(style.lineWidthCssPixels / zoom, style.color, style.alpha)
      .lineBetween(from.x, from.y, to.x, to.y)
      .strokeCircle(to.x, to.y, style.ringRadiusCssPixels / zoom);
  }
}
