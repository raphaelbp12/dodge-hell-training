import { expect, it, vi } from "vitest";
import { decideLiteEffects, isSoftwareRendererName } from "./quality";

it.each([
  "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)",
  "Google SwiftShader",
  "llvmpipe (LLVM 15.0.7, 256 bits)",
  "Microsoft Basic Render Driver",
  "Software Rasterizer",
])("treats %s as a software renderer", (name) => {
  expect(isSoftwareRendererName(name)).toBe(true);
});

it.each([
  "ANGLE (NVIDIA, NVIDIA GeForce RTX 4080 SUPER (0x00002702) Direct3D11 vs_5_0 ps_5_0, D3D11)",
  "ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11 vs_5_0 ps_5_0, D3D11)",
  "Apple M2",
  "Mali-G78",
])("treats %s as a GPU", (name) => {
  expect(isSoftwareRendererName(name)).toBe(false);
});

it("skips the heavy layers only under a software renderer", () => {
  expect(decideLiteEffects("", "Google SwiftShader")).toBe(true);
  expect(decideLiteEffects("", "Apple M2")).toBe(false);
  // No WebGL to ask (jsdom): nothing is skipped.
  expect(decideLiteEffects("", null)).toBe(false);
});

it("lets the address override the detection either way", () => {
  expect(decideLiteEffects("?seed=7&effects=full", "Google SwiftShader")).toBe(false);
  expect(decideLiteEffects("?effects=lite", "Apple M2")).toBe(true);
  expect(decideLiteEffects("?effects=other", "Apple M2")).toBe(false);
});

type FakeGl = { getExtension: (name: string) => unknown; getParameter?: (id: number) => unknown };

/** Loads a fresh copy of the module (its answer is cached per page) with a faked browser. */
async function liteWith(gl: FakeGl | null | "no-webgl", search = ""): Promise<boolean> {
  vi.resetModules();
  vi.stubGlobal("location", { search });
  if (gl !== "no-webgl") {
    vi.stubGlobal("WebGLRenderingContext", function WebGL() {});
    vi.stubGlobal("document", { createElement: () => ({ getContext: () => gl }) });
  }
  const result = (await import("./quality")).liteEffects();
  vi.unstubAllGlobals();
  return result;
}

it("reads the unmasked renderer from the WebGL context and releases the context", async () => {
  const loseContext = vi.fn();
  const extensions: Record<string, unknown> = {
    WEBGL_debug_renderer_info: { UNMASKED_RENDERER_WEBGL: 37446 },
    WEBGL_lose_context: { loseContext },
  };
  const gl = (name: string): FakeGl => ({
    getExtension: (ext) => extensions[ext] ?? null,
    getParameter: (id) => (id === 37446 ? name : "wrong parameter"),
  });
  expect(await liteWith(gl("Google SwiftShader"))).toBe(true);
  expect(loseContext).toHaveBeenCalledTimes(1);
  expect(await liteWith(gl("Apple M2"))).toBe(false);
  expect(await liteWith(gl("Google SwiftShader"), "?effects=full")).toBe(false);
});

it("reports full effects when WebGL or its renderer extension is unavailable", async () => {
  expect(await liteWith("no-webgl")).toBe(false);
  expect(await liteWith(null)).toBe(false);
  expect(await liteWith({ getExtension: () => null })).toBe(false);
});
