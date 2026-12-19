import { expect, test, vi } from "vitest";
import type { ProjectileAppearanceSpec } from "../config/encounter";

vi.mock("phaser", () => ({
  default: { Textures: { FilterMode: { NEAREST: 1 }, WrapMode: { CLAMP_TO_EDGE: 2 } } },
}));
vi.mock("./appearance-pixels", () => ({ appearanceRgbaPixels: () => ({ width: 1, height: 1, data: new Uint8ClampedArray(4) }) }));

const { createAppearanceTextures } = await import("./projectile-textures");

/** Ids whose textures were clamped to their edges, after building one texture for each id. */
function clampedAmong(ids: readonly string[]): string[] {
  const clamped: string[] = [];
  let current = "";
  const texture = {
    context: { createImageData: () => ({ data: { set: () => {} } }), putImageData: () => {} },
    refresh: () => {},
    setFilter: () => {},
    setWrap: () => clamped.push(current),
    setSmoothPixelArt: () => {},
  };
  const scene = {
    textures: {
      exists: () => false,
      remove: () => {},
      createCanvas: (key: string) => ((current = key), texture),
    },
  };
  const appearances = ids.map((id) => ({ id, nativeWidthPixels: 1, bomb: false }) as unknown as ProjectileAppearanceSpec);
  createAppearanceTextures(scene as never, appearances);
  return [...new Set(clamped.map((key) => ids.find((id) => key.includes(id))!))];
}

test("the three dancers and Kitsune Umi clamp their textures at the edge; the other fights do not", () => {
  const ids = ["umi-star", "miko-bolt-90", "kaguya-static-ball-100", "genji-bubble-80", "red-stinger-small"];
  expect(clampedAmong(ids)).toEqual(ids.slice(0, 4));
});
