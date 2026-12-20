import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import App from "./App";
import type { EncounterView } from "./game/phaser/encounter";
import { DEBUG_TUNABLE_ENCOUNTER_ID, encounterConfigOf } from "./game/config/encounter";
import type { AttemptResult } from "./game/session/session";
import { HISTORY_STORAGE_KEY } from "./storage/attempts";
import { UNAVAILABLE_WARNING } from "./storage/replays";
import type { ReplayFile } from "./game/replay/replay";
import { encounterView } from "./test/encounter-view";
import { OPTIONS_STORAGE_KEY } from "./storage/stored-preference";

const adapter = vi.hoisted(() => ({
  active: 0,
  created: 0,
  replay: undefined as unknown,
  publish: null as null | ((view: EncounterView) => void),
  onResult: null as null | ((result: AttemptResult, recording?: ReplayFile) => void),
}));

vi.mock("./game/phaser/encounter", () => ({
  createEncounter: (
    host: HTMLElement,
    publish: (view: EncounterView) => void,
    options: { replay?: unknown; onResult?: (result: AttemptResult, recording?: ReplayFile) => void },
  ) => {
    adapter.created++;
    adapter.active++;
    adapter.replay = options.replay;
    adapter.publish = publish;
    adapter.onResult = options.onResult ?? null;
    const canvas = document.createElement("canvas");
    host.append(canvas);
    const noop = () => {};
    return {
      resume: noop,
      retry: noop,
      pause: noop,
      applyDrill: noop,
      advanceSubPhase: noop,
      setOptions: noop,
      setControlsOpen: noop,
      setDebugSettings: noop,
      destroy: () => {
        adapter.active--;
        canvas.remove();
      },
    };
  },
}));

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem(OPTIONS_STORAGE_KEY, JSON.stringify({ openOnStartup: false }));
  adapter.active = 0;
  adapter.created = 0;
  adapter.replay = undefined;
});

afterEach(() => {
  window.history.pushState({}, "", "/");
});

const replayJson = (overrides: Record<string, unknown> = {}) =>
  JSON.stringify({
    formatVersion: 1,
    rulesVersion: encounterConfigOf("crystal-worm").rulesVersion,
    encounterId: "crystal-worm",
    seed: 42,
    fixedStepSeconds: 1 / 60,
    durationSteps: 10,
    hitsTaken: 0,
    inputs: [],
    ...overrides,
  });

/** Opens the Replays page from the navbar and loads a file, then watches it when it is valid. */
const pickReplay = async (content: string, watch = true) => {
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Replays" }));
  await user.upload(
    screen.getByLabelText("Load replay file"),
    new File([content], "run.json", { type: "application/json" }),
  );
  if (watch) await user.click(await screen.findByRole("button", { name: "Watch loaded replay" }));
};

test("a valid replay file starts playback of its encounter with only Stop", async () => {
  render(<App />);
  await pickReplay(replayJson());
  expect(await screen.findByRole("button", { name: "Stop" })).toBeVisible();
  expect(adapter.active).toBe(1);
  expect(adapter.replay).toMatchObject({
    seed: 42,
    encounterId: "crystal-worm",
  });
  expect(
    screen.getByRole("heading", { name: "Crystal Worm", level: 1 }),
  ).toBeVisible();
  for (const name of ["Retry", "Phases", "Resume", "Home"])
    expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
  expect(screen.queryByText(/rules version/i)).not.toBeInTheDocument();
});

test("a replay of the debug-tunable encounter shows no Debug button or panel", async () => {
  render(<App />);
  await pickReplay(replayJson({ encounterId: DEBUG_TUNABLE_ENCOUNTER_ID }));
  expect(await screen.findByRole("button", { name: "Stop" })).toBeVisible();
  expect(screen.queryByRole("button", { name: "Debug" })).not.toBeInTheDocument();
  expect(document.querySelector("[data-debug-tools]")).toBeNull();
});

test("an invalid replay file shows the validator's message on the Replays screen", async () => {
  render(<App />);
  await pickReplay(replayJson({ encounterId: "nowhere" }), false);
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Invalid replay file: encounterId Unknown encounter: nowhere",
  );
  expect(adapter.created).toBe(0);
  expect(screen.getByRole("heading", { name: "Replays", level: 2 })).toBeVisible();
});

test("a file that is not JSON shows a readable message", async () => {
  render(<App />);
  await pickReplay("not json", false);
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Invalid replay file: not valid JSON",
  );
  expect(adapter.created).toBe(0);
});

test("a rules version mismatch shows a banner naming both versions and still plays", async () => {
  render(<App />);
  await pickReplay(replayJson({ rulesVersion: "old-rules" }));
  expect(await screen.findByRole("button", { name: "Stop" })).toBeVisible();
  expect(
    screen.getByRole("status", { name: "Rules version notice" }),
  ).toHaveTextContent(`old-rules`);
  expect(
    screen.getByRole("status", { name: "Rules version notice" }),
  ).toHaveTextContent(encounterConfigOf("crystal-worm").rulesVersion);
  expect(adapter.active).toBe(1);
});

test("a custom boss's replay plays with the custom bosses hidden, and Training then shows the default boss", async () => {
  const user = userEvent.setup();
  render(<App />);
  await pickReplay(replayJson({ encounterId: "loom", rulesVersion: encounterConfigOf("loom").rulesVersion }));
  expect(await screen.findByRole("heading", { name: "Loom", level: 1 })).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Stop" }));
  await user.click(screen.getByRole("button", { name: "Training" }));
  expect(screen.getByRole("radio", { name: "Killer Bee Queen" })).toBeChecked();
});

test("Stop returns to the Replays screen it was started from", async () => {
  const user = userEvent.setup();
  render(<App />);
  await pickReplay(replayJson());
  await user.click(await screen.findByRole("button", { name: "Stop" }));
  expect(adapter.active).toBe(0);
  expect(screen.getByRole("heading", { name: "Replays", level: 2 })).toBeVisible();
  expect(screen.getByRole("button", { name: "Replays" })).toHaveAttribute("aria-current", "page");
  expect(screen.queryByRole("button", { name: "Back" })).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Training" }));
  expect(screen.getByRole("button", { name: "Start" })).toBeVisible();
});

test("a replay watched from a Training result returns to Training when stopped", async () => {
  window.history.pushState({}, "", "/?encounter=crystal-worm");
  const user = userEvent.setup();
  render(<App />);
  await user.click(screen.getByRole("button", { name: "Start" }));
  const recording = JSON.parse(replayJson()) as ReplayFile;
  const result = {
    attemptId: 1,
    rulesVersion: recording.rulesVersion,
    elapsedSeconds: 3,
    hitsTaken: 1,
    outcome: "death",
  } as const;
  act(() => adapter.onResult!(result, recording));
  act(() => adapter.publish!(encounterView({ status: "ended", result })));
  await user.click(screen.getByRole("button", { name: "Watch replay" }));
  await user.click(await screen.findByRole("button", { name: "Stop" }));
  expect(screen.getByRole("button", { name: "Training" })).toHaveAttribute("aria-current", "page");
  expect(screen.getByRole("button", { name: "Start" })).toBeVisible();
});

test("without IndexedDB the Replays screen warns and Training still works", async () => {
  const user = userEvent.setup();
  render(<App />);
  await user.click(screen.getByRole("button", { name: "Replays" }));
  expect(await screen.findByText(UNAVAILABLE_WARNING)).toHaveAttribute("role", "status");
  await user.click(screen.getByRole("button", { name: "Training" }));
  await user.click(screen.getByRole("button", { name: "Start" }));
  expect(adapter.active).toBe(1);
});

test("a finished replay never writes attempt history", async () => {
  render(<App />);
  await pickReplay(replayJson());
  await screen.findByRole("button", { name: "Stop" });
  act(() =>
    adapter.onResult!({
      attemptId: 1,
      rulesVersion: encounterConfigOf("crystal-worm").rulesVersion,
      elapsedSeconds: 3,
      hitsTaken: 1,
      outcome: "death",
    }),
  );
  expect(localStorage.getItem(HISTORY_STORAGE_KEY)).toBeNull();
});
