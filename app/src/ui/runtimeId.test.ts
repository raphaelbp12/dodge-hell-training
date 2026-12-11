import { afterEach, expect, test, vi } from "vitest";
import { createRuntimeId } from "./runtimeId";

afterEach(() => vi.unstubAllGlobals());

test("uses crypto.randomUUID when present", () => {
  vi.stubGlobal("crypto", { randomUUID: () => "fixed-id" });
  expect(createRuntimeId()).toBe("fixed-id");
});

test("falls back to a v4-shaped id without crypto", () => {
  vi.stubGlobal("crypto", undefined);
  expect(createRuntimeId()).toMatch(
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
  );
});
