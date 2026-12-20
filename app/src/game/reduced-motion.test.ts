import { afterEach, expect, test, vi } from "vitest";
import { prefersReducedMotion } from "./reduced-motion";

afterEach(() => vi.unstubAllGlobals());

test("reads the system's reduced-motion setting, and is false where matchMedia is missing", () => {
  vi.stubGlobal("window", {});
  expect(prefersReducedMotion()).toBe(false);
  vi.stubGlobal("window", { matchMedia: (query: string) => ({ matches: query.includes("reduce") }) });
  expect(prefersReducedMotion()).toBe(true);
});
