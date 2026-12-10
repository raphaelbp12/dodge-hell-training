/**
 * Pure time-counter label and placement (plan V48 D-48-3 to D-48-6): no Phaser,
 * DOM or React. The scene only creates, positions and counter-rotates the text.
 */

const TENTHS_PER_SECOND = 10;
const TENTHS_PER_MINUTE = 600;
/** Absorbs only binary rounding (for example 4503.2 * 10 = 45031.99999...) before the floor, in tenths. */
const TENTHS_TOLERANCE = 1e-9;

/** The counter's text: `5.9s` under a minute, `1m 10.3s` from one minute; tenths rounded down; negative or non-finite input reads as zero. */
export function formatTimeCounter(elapsedSeconds: number): string {
  const clamped = Number.isFinite(elapsedSeconds) ? Math.max(0, elapsedSeconds) : 0;
  const tenths = Math.floor(clamped * TENTHS_PER_SECOND + TENTHS_TOLERANCE);
  const minutes = Math.floor(tenths / TENTHS_PER_MINUTE);
  const seconds = ((tenths % TENTHS_PER_MINUTE) / TENTHS_PER_SECOND).toFixed(1);
  return minutes === 0 ? `${seconds}s` : `${minutes}m ${seconds}s`;
}

/** The new label when it differs from `current`, else `null`, so the text is set only on change. */
export function nextTimeCounterLabel(
  current: string | null,
  elapsedSeconds: number,
): string | null {
  const label = formatTimeCounter(elapsedSeconds);
  return label === current ? null : label;
}

export interface TimeCounterPlacementInput {
  /** Smallest local y of the body, in tiles (negative above the centre). */
  topTiles: number;
  pixelsPerTile: number;
  zoom: number;
  /** Gap between the body's top and the label's bottom edge, in CSS pixels. */
  gapCssPixels: number;
}

/** Local y of the label's bottom edge, in world pixels; the gap shrinks with zoom as the health bar's does. */
export function timeCounterOffsetY(input: TimeCounterPlacementInput): number {
  return input.topTiles * input.pixelsPerTile - input.gapCssPixels / input.zoom;
}
