import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import App from "./App";

vi.mock("./game/phaser/encounter", () => ({
  createEncounter: (host: HTMLElement) => {
    const canvas = document.createElement("canvas");
    host.append(canvas);
    const noop = () => {};
    return {
      resume: noop,
      retry: noop,
      pause: noop,
      applyDrill: noop,
      advanceSubPhase: noop,
      setMuted: noop,
      setControlsOpen: noop,
      setDebugSettings: noop,
      destroy: () => canvas.remove(),
    };
  },
}));

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  window.history.pushState({}, "", "/");
});

const DISCORD_NAME = "Join our Discord to report bugs and send suggestions";

test("Home shows the Discord header link and a launched session does not", async () => {
  const user = userEvent.setup();
  render(<App />);
  const header = screen.getByRole("banner");
  expect(within(header).getByRole("link", { name: DISCORD_NAME })).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Start" }));
  expect(screen.queryByRole("link", { name: DISCORD_NAME })).toBeNull();
});

test("Home shows the Discord card after the phase selector and a launched session does not", async () => {
  const user = userEvent.setup();
  render(<App />);
  const card = screen.getByText(
    "Found a bug or have a suggestion? Tell us on Discord.",
  );
  const start = screen.getByRole("button", { name: "Start" });
  expect(
    start.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  await user.click(start);
  expect(
    screen.queryByText("Found a bug or have a suggestion? Tell us on Discord."),
  ).toBeNull();
});
