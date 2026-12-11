import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { FullscreenButton } from "./FullscreenButton";

let element: Element | null = null;
const setFullscreen = (next: Element | null) => {
  element = next;
  document.dispatchEvent(new Event("fullscreenchange"));
};

function mockApi(enabled: boolean) {
  Object.defineProperty(document, "fullscreenEnabled", { configurable: true, value: enabled });
  Object.defineProperty(document, "fullscreenElement", { configurable: true, get: () => element });
  document.exitFullscreen = vi.fn(async () => setFullscreen(null));
  HTMLElement.prototype.requestFullscreen = vi.fn(async function (this: HTMLElement) {
    setFullscreen(this);
  });
}

afterEach(() => {
  element = null;
});

test("toggles fullscreen on <main>, follows Esc and hands focus back", async () => {
  mockApi(true);
  const onDone = vi.fn();
  render(
    <main>
      <FullscreenButton onDone={onDone} />
    </main>,
  );
  const lock = vi.fn(async () => undefined);
  Object.defineProperty(navigator, "keyboard", { configurable: true, value: { lock } });
  await userEvent.click(screen.getByRole("button", { name: "Fullscreen" }));
  expect(element?.tagName).toBe("MAIN");
  // Esc stays the game's pause key in fullscreen where the browser allows it.
  expect(lock).toHaveBeenCalledWith(["Escape"]);
  expect(onDone).toHaveBeenCalledTimes(1);
  act(() => setFullscreen(null));
  expect(screen.getByRole("button", { name: "Fullscreen" })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Fullscreen" }));
  await userEvent.click(screen.getByRole("button", { name: "Exit fullscreen" }));
  expect(document.exitFullscreen).toHaveBeenCalled();
  expect(element).toBeNull();
});

test("is hidden when the browser cannot go fullscreen", () => {
  mockApi(false);
  render(<FullscreenButton onDone={() => {}} />);
  expect(screen.queryByRole("button")).toBeNull();
});
