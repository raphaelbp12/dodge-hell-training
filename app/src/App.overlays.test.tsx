import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import App from "./App";
import { OPTIONS_STORAGE_KEY } from "./storage/stored-preference";

const adapter = vi.hoisted(() => ({
  initial: undefined as boolean | undefined,
  change: undefined as undefined | ((visible: boolean) => void),
}));

vi.mock("./game/phaser/encounter", () => ({
  createEncounter: (
    host: HTMLElement,
    _publish: unknown,
    options: { initialOverlaysVisible?: boolean; onOverlaysVisibleChange?: (v: boolean) => void },
  ) => {
    adapter.initial = options.initialOverlaysVisible;
    adapter.change = options.onOverlaysVisibleChange;
    const canvas = document.createElement("canvas");
    host.append(canvas);
    return {
      resume: vi.fn(),
      retry: vi.fn(),
      pause: vi.fn(),
      applyDrill: vi.fn(),
      advanceSubPhase: vi.fn(),
      setOptions: vi.fn(),
      setControlsOpen: vi.fn(),
      setDebugSettings: vi.fn(),
      destroy: () => canvas.remove(),
    };
  },
}));

test("a fresh page load starts with overlays visible; a hidden choice survives Home in memory only", async () => {
  window.history.pushState({}, "", "/?encounter=killer-bee-queen");
  localStorage.setItem(OPTIONS_STORAGE_KEY, JSON.stringify({ openOnStartup: false }));
  const writes = vi.spyOn(Storage.prototype, "setItem");
  const user = userEvent.setup();
  const first = render(<App />);
  await user.click(screen.getByRole("button", { name: "Start" }));
  expect(adapter.initial).toBe(true);
  act(() => adapter.change?.(false));
  await user.click(screen.getByRole("button", { name: "Home" }));
  await user.click(screen.getByRole("button", { name: "Start" }));
  expect(adapter.initial).toBe(false);
  expect(writes).not.toHaveBeenCalled();
  first.unmount();
  render(<App />);
  await user.click(screen.getByRole("button", { name: "Start" }));
  expect(adapter.initial).toBe(true);
});
