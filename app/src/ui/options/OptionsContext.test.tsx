import { act, renderHook } from "@testing-library/react";
import { beforeEach, expect, test } from "vitest";
import { useStoredOptions } from "./OptionsContext";

beforeEach(() => localStorage.clear());

test("a change is applied and stored, and is there for the next visit", () => {
  const first = renderHook(() => useStoredOptions());
  expect(first.result.current.options.sounds.muted).toBe(false);
  act(() => first.result.current.update((now) => ({ ...now, sounds: { ...now.sounds, muted: true } })));
  act(() => first.result.current.update((now) => ({ ...now, openOnStartup: false })));
  expect(first.result.current.options.sounds.muted).toBe(true);
  first.unmount();
  const second = renderHook(() => useStoredOptions());
  expect(second.result.current.options).toMatchObject({ openOnStartup: false, sounds: { muted: true } });
});
