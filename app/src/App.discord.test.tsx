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
      setMusicEnabled: noop,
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
const CARD_TEXT = "Found a bug or have a suggestion? Tell us on Discord.";

test("the navbar ends with the Discord link right after Controls, and a launched session has neither", async () => {
  const user = userEvent.setup();
  window.history.pushState({}, "", "/?encounter=killer-bee-queen");
  render(<App />);
  const header = screen.getByRole("banner");
  const link = within(header).getByRole("link", { name: DISCORD_NAME });
  expect(link).toBeVisible();
  const controls = within(header).getByRole("button", { name: "Controls" });
  expect(link.parentElement).toBe(controls.parentElement);
  expect(controls.nextElementSibling).toBe(link);
  expect(link.nextElementSibling).toBeNull();
  await user.click(screen.getByRole("button", { name: "Start" }));
  expect(screen.queryByRole("link", { name: DISCORD_NAME })).toBeNull();
});

test("the landing shows the Discord card after Start run, and Training shows none", async () => {
  const user = userEvent.setup();
  render(<App />);
  const card = screen.getByText(CARD_TEXT);
  const start = screen.getByRole("button", { name: "Start run" });
  expect(start.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "Training" }));
  expect(screen.getByRole("button", { name: "Start" })).toBeVisible();
  expect(screen.queryByText(CARD_TEXT)).toBeNull();
});
