import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import App from "./App";
import type { EncounterView } from "./game/phaser/encounter";
import { encounterView } from "./test/encounter-view";

const adapter = vi.hoisted(() => ({
  created: 0,
  destroyed: 0,
  publish: null as null | ((view: EncounterView) => void),
  config: undefined as undefined | { rulesVersion: string },
}));

vi.mock("./game/phaser/encounter", () => ({
  createEncounter: (
    host: HTMLElement,
    publish: (view: EncounterView) => void,
    options: { config?: { rulesVersion: string } },
  ) => {
    adapter.created++;
    adapter.publish = publish;
    adapter.config = options.config;
    host.append(document.createElement("canvas"));
    return {
      resume: vi.fn(),
      retry: vi.fn(),
      pause: vi.fn(),
      applyDrill: vi.fn(),
      advanceSubPhase: vi.fn(),
      setMuted: vi.fn(),
      setMusicEnabled: vi.fn(),
      setControlsOpen: vi.fn(),
      setDebugSettings: vi.fn(),
      destroy: () => {
        adapter.destroyed++;
      },
    };
  },
}));

beforeEach(() => {
  localStorage.clear();
  adapter.created = 0;
  adapter.destroyed = 0;
  window.history.pushState({}, "", "/");
});

test("Training is the default and shows the existing home page beside the mode switch", () => {
  render(<App />);
  expect(screen.getByRole("button", { name: "Training" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("button", { name: "Challenge" })).toHaveAttribute("aria-pressed", "false");
  expect(screen.getByRole("group", { name: "Encounter" })).toBeVisible();
  expect(screen.getByRole("button", { name: "Start" })).toBeVisible();
  expect(screen.queryByRole("region", { name: "Easy" })).not.toBeInTheDocument();
});

test("an encounter link still opens Training", () => {
  window.history.pushState({}, "", "/?encounter=loom");
  render(<App />);
  expect(screen.getByRole("button", { name: "Training" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("radio", { name: "Loom" })).toBeChecked();
});

test("the switch is keyboard operable and Challenge lists the playlists", async () => {
  const user = userEvent.setup();
  render(<App />);
  const challenge = screen.getByRole("button", { name: "Challenge" });
  challenge.focus();
  await user.keyboard("{Enter}");
  expect(challenge).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("region", { name: "Hard" })).toBeVisible();
  expect(screen.queryByRole("group", { name: "Encounter" })).not.toBeInTheDocument();
  expect(window.location.search).toBe("");
});

test("a difficulty on Home starts that playlist's run at once, and leaving it shows the playlist screen", async () => {
  const user = userEvent.setup();
  render(<App />);
  await user.click(
    within(screen.getByRole("group", { name: "Challenge run" })).getByRole("button", { name: "Hard" }),
  );
  expect(adapter.created).toBe(1);
  act(() => adapter.publish!(encounterView({ status: "running" })));
  expect(screen.getByLabelText("Challenge entry")).toHaveTextContent("Hard");
  expect(screen.queryByRole("button", { name: "Training" })).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Quit run" }));
  await user.click(screen.getByRole("button", { name: "Training" }));
  await user.click(screen.getByRole("button", { name: "Challenge" }));
  expect(screen.getByRole("region", { name: "Hard" })).toBeVisible();
  expect(screen.queryByLabelText("Challenge entry")).not.toBeInTheDocument();
  expect(adapter.created).toBe(1);
});

test("quitting a run, then switching to Training and back, shows the playlist screen with no run in progress", async () => {
  const user = userEvent.setup();
  render(<App />);
  await user.click(screen.getByRole("button", { name: "Challenge" }));
  await user.click(within(screen.getByRole("region", { name: "Easy" })).getByRole("button", { name: "Start" }));
  expect(adapter.created).toBe(1);
  act(() => adapter.publish!(encounterView({ status: "running" })));
  expect(screen.getByLabelText("Challenge entry")).toBeVisible();
  // A run takes the whole window: the header and its mode switch come back when the run is left.
  expect(screen.queryByRole("button", { name: "Training" })).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Quit run" }));
  expect(adapter.destroyed).toBe(1);
  await user.click(screen.getByRole("button", { name: "Training" }));
  expect(screen.getByRole("group", { name: "Encounter" })).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Challenge" }));
  expect(screen.getByRole("region", { name: "Easy" })).toBeVisible();
  expect(screen.queryByLabelText("Challenge entry")).not.toBeInTheDocument();
  expect(adapter.created).toBe(1);
});
