import type { Locator } from "@playwright/test";

/** A rectangle of canvas pixels: origin at the top-left, in canvas pixels. */
export interface PixelRegion {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CanvasPixels {
  /** The region actually read, clamped to the canvas. */
  region: PixelRegion;
  /** RGBA bytes, row-major, `region.width * region.height * 4` long. */
  data: Uint8ClampedArray;
}

/**
 * The only place a spec reads canvas pixels (plan V37 D-37-8; the
 * `test-pixel-reads` lint rejects `getImageData` in every spec). Reading one
 * region, never the whole canvas by habit, keeps a measurement from matching
 * pixels it does not mean to, such as an enemy's health bar (SAFE-44).
 * Omit `region` only for a measurement that needs the whole canvas.
 */
export async function readCanvasPixels(
  canvas: Locator,
  region?: PixelRegion,
): Promise<CanvasPixels> {
  return canvas.evaluate((element, requested) => {
    if (!(element instanceof HTMLCanvasElement))
      throw new Error("Expected a canvas element");
    const copy = document.createElement("canvas");
    copy.width = element.width;
    copy.height = element.height;
    const context = copy.getContext("2d")!;
    context.drawImage(element, 0, 0);
    const x = Math.max(0, requested?.x ?? 0);
    const y = Math.max(0, requested?.y ?? 0);
    const width = Math.min(copy.width - x, requested?.width ?? copy.width);
    const height = Math.min(copy.height - y, requested?.height ?? copy.height);
    const { data } = context.getImageData(x, y, width, height);
    return { region: { x, y, width, height }, data };
  }, region);
}
