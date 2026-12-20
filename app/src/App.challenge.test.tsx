import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import App from "./App";
import { encounterConfigOf } from "./game/config/encounter";
import type { EncounterView } from "./game/phaser/encounter";
import { CUSTOM_BOSSES_STORAGE_KEY } from "./storage/featureFlags";
import { OPTIONS_STORAGE_KEY } from "./storage/stored-preference";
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
      setOptions: vi.fn(),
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
  localStorage.setItem(OPTIONS_STORAGE_KEY, JSON.stringify({ openOnStartup: false }));
  adapter.created = 0;
  adapter.destroyed = 0;
  window.history.pushState({}, "", "/");
});

const tab = (name: string) =>
  within(screen.getByRole("navigation", { name: "Pages" })).getByRole("button", { name });

test("Training is the landing page of a plain URL: its tab is current and Start has focus", () => {
  render(<App />);
  expect(tab("Training")).toHaveAttribute("aria-current", "page");
  expect(tab("Challenge")).not.toHaveAttribute("aria-current");
  expect(screen.getByRole("button", { name: "Start" })).toHaveFocus();
});

test("the Challenge tab opens Challenge: its tab is current and it has no encounter list", async () => {
  const user = userEvent.setup();
  render(<App />);
  await user.click(tab("Challenge"));
  const tabs = within(screen.getByRole("navigation", { name: "Pages" })).getAllByRole("button");
  expect(tabs.map((button) => button.textContent)).toEqual(["Challenge", "Training", "Replays", "Help"]);
  expect(tab("Challenge")).toHaveAttribute("aria-current", "page");
  expect(tab("Training")).not.toHaveAttribute("aria-current");
  expect(tab("Replays")).not.toHaveAttribute("aria-current");
  expect(screen.getByRole("button", { name: "Start run" })).toBeVisible();
  expect(screen.queryByRole("group", { name: "Encounter" })).not.toBeInTheDocument();
});

test("an encounter link opens Training with that boss selected and Start focused", () => {
  window.history.pushState({}, "", "/?encounter=crystal-worm");
  render(<App />);
  expect(tab("Training")).toHaveAttribute("aria-current", "page");
  expect(screen.getByRole("radio", { name: "Crystal Worm" })).toBeChecked();
  expect(screen.getByRole("button", { name: "Start" })).toHaveFocus();
});

test("the Custom section is hidden until Help's Custom bosses flag is ticked, and the choice is kept", async () => {
  const user = userEvent.setup();
  const { unmount } = render(<App />);
  await user.click(tab("Training"));
  expect(screen.getByRole("heading", { name: "RotMG" })).toBeVisible();
  expect(screen.queryByRole("heading", { name: "Custom" })).not.toBeInTheDocument();
  expect(screen.queryByRole("radio", { name: "Loom" })).not.toBeInTheDocument();

  await user.click(tab("Help"));
  expect(screen.getByRole("checkbox", { name: "Custom bosses" })).not.toBeChecked();
  await user.click(screen.getByRole("checkbox", { name: "Custom bosses" }));
  unmount();

  render(<App />);
  await user.click(tab("Training"));
  expect(screen.getByRole("heading", { name: "Custom" })).toBeVisible();
  expect(screen.getByRole("radio", { name: "Loom" })).toBeEnabled();
  await user.click(tab("Help"));
  expect(screen.getByRole("checkbox", { name: "Custom bosses" })).toBeChecked();
});

test("a link to a custom boss works only with the flag on", () => {
  window.history.pushState({}, "", "/?encounter=loom&phase=1");
  const { unmount } = render(<App />);
  expect(screen.queryByRole("heading", { name: "Loom" })).not.toBeInTheDocument();
  unmount();
  localStorage.setItem(CUSTOM_BOSSES_STORAGE_KEY, "true");
  render(<App />);
  expect(tab("Training")).toHaveAttribute("aria-current", "page");
  expect(screen.getByRole("radio", { name: "Loom" })).toBeChecked();
});

test("hiding the custom bosses while one is selected goes back to the default boss and its full fight", async () => {
  const user = userEvent.setup();
  localStorage.setItem(CUSTOM_BOSSES_STORAGE_KEY, "true");
  window.history.pushState({}, "", "/?encounter=loom&phase=1");
  render(<App />);
  await user.click(tab("Help"));
  await user.click(screen.getByRole("checkbox", { name: "Custom bosses" }));
  await user.click(tab("Training"));
  expect(screen.getByRole("radio", { name: "Killer Bee Queen" })).toBeChecked();
  expect(screen.getByRole("radio", { name: "Full fight" })).toBeChecked();
  await user.click(screen.getByRole("button", { name: "Start" }));
  expect(adapter.config).toBe(encounterConfigOf("killer-bee-queen"));
});

test("a link to one of Oryx 3's fights opens its card on that fight, and the picker changes the fight", async () => {
  const user = userEvent.setup();
  window.history.pushState({}, "", "/?encounter=leucoryx");
  render(<App />);
  expect(screen.getByRole("radio", { name: "Oryx 3" })).toBeChecked();
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Oryx 3");
  expect(screen.getByRole("radio", { name: "Leucoryx" })).toBeChecked();
  await user.click(screen.getByRole("radio", { name: "Celestial" }));
  expect(screen.getByRole("radio", { name: "Oryx 3" })).toBeChecked();
  await user.click(screen.getByRole("button", { name: "Start" }));
  expect(adapter.config).toBe(encounterConfigOf("celestial"));
});

test("only the Queen's and Dancer Miko's pages say they are unpolished", async () => {
  const user = userEvent.setup();
  window.history.pushState({}, "", "/?encounter=killer-bee-queen");
  render(<App />);
  expect(screen.getByText("This fight still needs tuning.")).toBeVisible();
  await user.click(screen.getByRole("radio", { name: "Dancer Miko" }));
  expect(screen.getByText("This fight still needs tuning.")).toBeVisible();
  await user.click(screen.getByRole("radio", { name: "Crystal Worm" }));
  expect(screen.queryByText("This fight still needs tuning.")).not.toBeInTheDocument();
});

test("a drill link opens Training, and so does an unknown encounter id", () => {
  window.history.pushState({}, "", "/?phase=1");
  const { unmount } = render(<App />);
  expect(tab("Training")).toHaveAttribute("aria-current", "page");
  unmount();
  window.history.pushState({}, "", "/?encounter=not-a-real-encounter");
  render(<App />);
  expect(tab("Training")).toHaveAttribute("aria-current", "page");
});

test("the tabs switch pages by keyboard without moving focus or touching the URL", async () => {
  const user = userEvent.setup();
  render(<App />);
  tab("Training").focus();
  await user.keyboard("{Enter}");
  expect(tab("Training")).toHaveAttribute("aria-current", "page");
  expect(screen.getByRole("group", { name: "Encounter" })).toBeVisible();
  expect(tab("Training")).toHaveFocus();
  tab("Replays").focus();
  await user.keyboard("{Enter}");
  expect(screen.getByRole("heading", { name: "Replays", level: 2 })).toBeVisible();
  expect(tab("Replays")).toHaveFocus();
  tab("Challenge").focus();
  await user.keyboard("{Enter}");
  expect(screen.getByRole("button", { name: "Start run" })).toBeVisible();
  expect(tab("Challenge")).toHaveFocus();
  expect(adapter.created).toBe(0);
  expect(window.location.search).toBe("");
});

test("a tab opens its page at the top, whatever the scroll of the page before", async () => {
  const user = userEvent.setup();
  render(<App />);
  const shell = screen.getByRole("main");
  shell.scrollTop = 400;
  await user.click(tab("Training"));
  expect(shell.scrollTop).toBe(0);
});

test("Start run plays the selected difficulty; quitting returns to the landing with it selected", async () => {
  const user = userEvent.setup();
  render(<App />);
  await user.click(tab("Challenge"));
  await user.click(screen.getByRole("radio", { name: "Hard" }));
  expect(adapter.created).toBe(0);
  await user.click(screen.getByRole("button", { name: "Start run" }));
  expect(adapter.created).toBe(1);
  act(() => adapter.publish!(encounterView({ status: "running" })));
  expect(screen.getByLabelText("Challenge entry")).toHaveTextContent("Fight 1 of 7, Hard");
  // A run takes the whole window: the navbar comes back when the run is left.
  expect(screen.queryByRole("navigation", { name: "Pages" })).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Quit run" }));
  expect(adapter.destroyed).toBe(1);
  expect(screen.getByRole("radio", { name: "Hard" })).toBeChecked();
  expect(screen.getByRole("button", { name: "Start run" })).toHaveFocus();
  expect(screen.queryByLabelText("Challenge entry")).not.toBeInTheDocument();
  expect(adapter.created).toBe(1);
});

test("a fight on Training hides the navbar and leaving it focuses Start again", async () => {
  const user = userEvent.setup();
  render(<App />);
  await user.click(tab("Training"));
  await user.click(screen.getByRole("button", { name: "Start" }));
  expect(screen.queryByRole("navigation", { name: "Pages" })).not.toBeInTheDocument();
  act(() => adapter.publish!(encounterView({ status: "running" })));
  await user.click(screen.getByRole("button", { name: "Home" }));
  expect(tab("Training")).toHaveAttribute("aria-current", "page");
  expect(screen.getByRole("button", { name: "Start" })).toHaveFocus();
});

test("the tour bar opens the tab it explains at the top, and is gone during a fight", async () => {
  const user = userEvent.setup();
  render(<App />);
  const message = "Try to beat yourself in the Challenges.";
  screen.getByRole("main").scrollTop = 40;
  await user.click(screen.getByRole("button", { name: message }));
  expect(tab("Challenge")).toHaveAttribute("aria-current", "page");
  expect(screen.getByRole("main").scrollTop).toBe(0);
  await user.click(screen.getByRole("button", { name: "Start run" }));
  expect(screen.queryByRole("button", { name: message })).not.toBeInTheDocument();
});
