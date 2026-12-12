/**
 * Without a GPU the browser draws WebGL and composites the page on the CPU,
 * and every screen-sized layer costs frames: on the CI runner the backdrop,
 * the particles and the playfield vignette together halved the frame rate
 * (about 20 frames per second against 40 before them). Those layers are
 * therefore skipped under a software renderer. `?effects=full` and
 * `?effects=lite` override the detection.
 */
export function isSoftwareRendererName(name: string): boolean {
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
}

/** The unmasked WebGL renderer name, or null where there is no WebGL (jsdom). */
function rendererName(): string | null {
  if (typeof WebGLRenderingContext === "undefined") return null;
  const gl = document.createElement("canvas").getContext("webgl");
  const info = gl?.getExtension("WEBGL_debug_renderer_info");
  const name = gl && info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : null;
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  return name;
}

export function decideLiteEffects(search: string, renderer: string | null): boolean {
  const override = new URLSearchParams(search).get("effects");
  if (override === "lite") return true;
  if (override === "full") return false;
  return renderer !== null && isSoftwareRendererName(renderer);
}

let cached: boolean | undefined;

/** Whether the screen-sized effect layers are skipped on this device; decided once per page. */
export function liteEffects(): boolean {
  cached ??= decideLiteEffects(location.search, rendererName());
  return cached;
}
