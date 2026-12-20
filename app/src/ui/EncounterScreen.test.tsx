import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { DEBUG_RULES_VERSION, DEFAULT_DEBUG_SETTINGS } from "../game/config/debug";
import { DEFAULT_GAME_OPTIONS, type GraphicsOptions } from "../game/config/options";
import { encounterConfigOf } from "../game/config/encounter";
import { PALADIN_STATS } from "../game/config/stats";
import { createEncounter, type EncounterHandle, type EncounterView } from "../game/phaser/encounter";
import type { PlaybackView } from "../game/replay/playback";
import type { ReplayFile } from "../game/replay/replay";
import { AttemptHistory, HISTORY_STORAGE_KEY } from "../storage/attempts";
import { encounterView } from "../test/encounter-view";
import type { ChallengeSession } from "./challengeSession";
import { challengeGoalOf } from "./challenge/goal";
import { EncounterScreen } from "./EncounterScreen";
import { OptionsContext } from "./options/OptionsContext";

// There is no prop seam for the Phaser runtime, so the module that creates it is faked.
vi.mock("../game/phaser/encounter", () => ({ createEncounter: vi.fn() }));

const config = encounterConfigOf("killer-bee-queen");

type Options = NonNullable<Parameters<typeof createEncounter>[2]>;

let publish: (view: EncounterView) => void;
let options: Options;
let handle: { [K in keyof EncounterHandle]: ReturnType<typeof vi.fn> };

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute("open");
  };
});

beforeEach(() => {
  handle = {
    destroy: vi.fn(),
    resume: vi.fn(),
    pause: vi.fn(),
    retry: vi.fn(),
    applyDrill: vi.fn(),
    setOptions: vi.fn(),
    setControlsOpen: vi.fn(),
    setDebugSettings: vi.fn(),
    advanceSubPhase: vi.fn(),
    seekReplay: vi.fn(),
    setReplaySpeed: vi.fn(),
  };
  vi.mocked(createEncounter).mockImplementation((_host, onView, opts) => {
    publish = (view) => act(() => onView(view));
    options = opts as Options;
    return handle as unknown as EncounterHandle;
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.mocked(createEncounter).mockReset();
});

type Props = Parameters<typeof EncounterScreen>[0];

function mount(
  overrides: Partial<Props> = {},
  graphics: Partial<GraphicsOptions> = {},
  game: Partial<typeof DEFAULT_GAME_OPTIONS> = {},
) {
  const options = { ...DEFAULT_GAME_OPTIONS, ...game, graphics: { ...DEFAULT_GAME_OPTIONS.graphics, ...graphics } };
  const saved: string[] = [];
  const history = new AttemptHistory(() => ({
    getItem: () => null,
    setItem: (key, value) => {
      if (key === HISTORY_STORAGE_KEY) saved.push(value);
    },
  }));
  const onHistoryChange = vi.fn<Props["onHistoryChange"]>();
  const zoomSet = vi.fn<(zoom: number) => void>();
  const props: Props = {
    zoomPreference: { current: 1 },
    overlaysPreference: { current: true },
    zoomStorage: { set: zoomSet } as unknown as Props["zoomStorage"],
    debugSettings: DEFAULT_DEBUG_SETTINGS,
    onHome: vi.fn(),
    history,
    historySnapshot: history.snapshot(),
    onHistoryChange,
    encounterHandle: { current: null as EncounterHandle | null },
    config,
    displayName: "Killer Bee Queen",
    drill: null,
    onDrillChange: vi.fn(),
    ...overrides,
  };
  // Inside <main>, as the app renders it: the screen asks whether focus is in there.
  const utils = render(<EncounterScreen {...props} />, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <OptionsContext.Provider value={{ options, update: () => {} }}>
        <main>{children}</main>
      </OptionsContext.Provider>
    ),
  });
  return { ...utils, props, saved, onHistoryChange, zoomSet };
}

test("creates the encounter in a labelled region and shares its handle", () => {
  const { props } = mount();
  expect(screen.getByRole("region", { name: "Encounter" })).toBeInTheDocument();
  expect(createEncounter).toHaveBeenCalledTimes(1);
  expect(options.config).toBe(config);
  expect(props.encounterHandle.current).toBe(handle);
});

test("starts on a countdown that names the phase and the controls", () => {
  mount();
  const keys = screen.getByLabelText("Fight keys");
  expect(keys.parentElement).toHaveTextContent(String(Math.ceil(config.session.startCountdownSeconds)));
  for (const hint of ["WASDMove", "MouseAim weapon", "QERotate camera", "OPZoom", "HHide overlays", "RRetry", "EscPause", "KOptions"])
    expect(keys).toHaveTextContent(hint);
});

test("renders each published view in the HUD", () => {
  mount();
  publish(encounterView({ status: "running", healthHp: 300, elapsedSeconds: 8.25, hitsTaken: 2, phaseCount: 8 }));
  expect(screen.getByRole("status", { name: "Session status" })).toHaveTextContent("Active");
  expect(screen.getByText(`300 / ${PALADIN_STATS.healthHp} HP`)).toBeInTheDocument();
  expect(screen.getByLabelText("Survival time")).toHaveTextContent("8.3 s");
  expect(screen.queryByLabelText("Fight keys")).not.toBeInTheDocument();
});

test("a normal fight with a survive goal shows the survive clock against it and x2 while the zone is lit", () => {
  const orrery = encounterConfigOf("orrery");
  mount({ config: orrery, displayName: "Orrery" });
  const goal = orrery.surviveSeconds!;
  publish(encounterView({ status: "running", surviveClockSeconds: 30, surviveZone: { chargeFraction: 1, lit: false, clockMultiplier: null } }));
  expect(screen.getByText(`${(goal - 30).toFixed(1)} s`)).toBeInTheDocument();
  expect(screen.queryByText(/x2/)).not.toBeInTheDocument();
  publish(encounterView({ status: "running", surviveClockSeconds: 30, surviveZone: { chargeFraction: 1, lit: true, clockMultiplier: 2 } }));
  expect(screen.getByText(/x2/)).toBeInTheDocument();
});

test("a normal fight without a survive goal shows no survive clock", () => {
  mount();
  publish(encounterView({ status: "running", surviveClockSeconds: 30 }));
  expect(screen.queryByText(/Survive/)).not.toBeInTheDocument();
});

test("a paused view shows the paused overlay", () => {
  mount();
  publish(encounterView({ status: "paused" }));
  expect(screen.getByLabelText("Paused overlay")).toHaveTextContent("Press Esc to resume");
  expect(screen.getByLabelText("Paused overlay")).toHaveTextContent("Check the menu on the left");
  for (const hint of ["WASDMove", "RRetry", "ZReset camera", "HHide overlays", "KOptions"])
    expect(screen.getByLabelText("Fight keys")).toHaveTextContent(hint);
});

test("health below a quarter of full marks the arena as dangerous", () => {
  const { container } = mount();
  publish(encounterView({ status: "running", healthHp: PALADIN_STATS.healthHp * 0.2 }));
  expect(container.querySelector('[class*="danger"]')).not.toBeNull();
  publish(encounterView({ status: "running", healthHp: PALADIN_STATS.healthHp }));
  expect(container.querySelector('[class*="danger"]')).toBeNull();
});

test("a phase change while running shows a banner that clears after two seconds", () => {
  vi.useFakeTimers();
  const { container } = mount();
  publish(encounterView({ status: "running", phaseIndex: 0, phaseCount: 8 }));
  publish(encounterView({ status: "running", phaseIndex: 1, phaseCount: 8, phaseLabel: "Phase 2 - Color Chase" }));
  const banner = () => container.querySelector('[class*="phaseBanner"]');
  expect(banner()).toHaveTextContent("Phase 2 - Color Chase");
  act(() => {
    vi.advanceTimersByTime(2000);
  });
  expect(banner()).toBeNull();
});

test("a finished attempt shows the results and saves one history record", () => {
  const { onHistoryChange } = mount();
  const result = { attemptId: 4, rulesVersion: config.rulesVersion, elapsedSeconds: 33.5, hitsTaken: 6, outcome: "death" as const };
  act(() => options.onResult?.(result));
  act(() => options.onResult?.(result));
  expect(onHistoryChange).toHaveBeenCalledTimes(1);
  expect(onHistoryChange.mock.calls[0][0].records[0]).toMatchObject({
    elapsedSeconds: 33.5,
    hitsTaken: 6,
    outcome: "death",
  });
  publish(encounterView({ status: "ended", result, elapsedSeconds: 33.5, hitsTaken: 6 }));
  expect(screen.getByRole("heading", { name: "Attempt complete" })).toHaveFocus();
});

test("a debug attempt is never saved", () => {
  const { onHistoryChange } = mount();
  act(() =>
    options.onResult?.({ attemptId: 1, rulesVersion: DEBUG_RULES_VERSION, elapsedSeconds: 2, hitsTaken: 1, outcome: "death" }),
  );
  expect(onHistoryChange).not.toHaveBeenCalled();
});

test("Retry and Resume reach the handle, Home reaches the caller", async () => {
  const user = userEvent.setup();
  const { props } = mount();
  publish(encounterView({ status: "paused" }));
  await user.click(screen.getByRole("button", { name: "Resume" }));
  expect(handle.resume).toHaveBeenCalledTimes(1);
  await user.click(screen.getByRole("button", { name: "Retry" }));
  expect(handle.retry).toHaveBeenCalledTimes(1);
  await user.click(screen.getByRole("button", { name: "Home" }));
  expect(props.onHome).toHaveBeenCalledTimes(1);
});

test("Phases pauses and opens the selector, and closing it resumes", async () => {
  const user = userEvent.setup();
  mount();
  publish(encounterView({ status: "running", phaseCount: 8 }));
  await user.click(screen.getByRole("button", { name: "Phases" }));
  expect(handle.pause).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("button", { name: "Phases" })).toHaveAttribute("aria-expanded", "true");
  await user.click(screen.getByRole("button", { name: "Phases" }));
  expect(handle.resume).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("button", { name: "Phases" })).toHaveAttribute("aria-expanded", "false");
});

test("Controls opens the dialog and closing it tells the handle", async () => {
  const user = userEvent.setup();
  mount();
  publish(encounterView({ status: "running" }));
  await user.click(screen.getByRole("button", { name: "Options" }));
  expect(handle.setControlsOpen).toHaveBeenLastCalledWith(true);
  expect(screen.getByRole("dialog", { name: "Options" })).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Close" }));
  expect(handle.setControlsOpen).toHaveBeenLastCalledWith(false);
  expect(screen.queryByRole("dialog", { name: "Options" })).not.toBeInTheDocument();
});

test("changed debug settings reach the handle", () => {
  const { rerender, props } = mount();
  rerender(<EncounterScreen {...props} debugSettings={{ ...DEFAULT_DEBUG_SETTINGS }} />);
  expect(handle.setDebugSettings).toHaveBeenCalled();
});

test("a zoom change from the runtime is stored", () => {
  const { props, zoomSet } = mount();
  act(() => options.onZoomChange?.(1.5));
  expect(zoomSet).toHaveBeenCalledWith(1.5);
  expect(props.zoomPreference.current).toBe(1.5);
});

test("the overlays flag is carried into a new encounter and kept in memory only", () => {
  const { props, unmount } = mount();
  expect(options.initialOverlaysVisible).toBe(true);
  act(() => options.onOverlaysVisibleChange?.(false));
  expect(props.overlaysPreference.current).toBe(false);
  unmount();
  mount({ overlaysPreference: props.overlaysPreference });
  expect(options.initialOverlaysVisible).toBe(false);
});

test("unmounting destroys the encounter and clears the shared handle", () => {
  const { unmount, props } = mount();
  unmount();
  expect(handle.destroy).toHaveBeenCalledTimes(1);
  expect(props.encounterHandle.current).toBeNull();
});

test("mounts when crypto.randomUUID is unavailable", () => {
  vi.stubGlobal("crypto", { getRandomValues: crypto.getRandomValues.bind(crypto) });
  try {
    expect(() => mount()).not.toThrow();
  } finally {
    vi.unstubAllGlobals();
  }
});

test("mounts when crypto is undefined", () => {
  vi.stubGlobal("crypto", undefined);
  try {
    expect(() => mount()).not.toThrow();
  } finally {
    vi.unstubAllGlobals();
  }
});

test("mounts when randomUUID is not a function and getRandomValues is missing", () => {
  vi.stubGlobal("crypto", { randomUUID: "x" });
  try {
    expect(() => mount()).not.toThrow();
  } finally {
    vi.unstubAllGlobals();
  }
});

function savedId(): string {
  const { onHistoryChange } = mount();
  act(() => options.onResult?.({ attemptId: 7, rulesVersion: config.rulesVersion, elapsedSeconds: 1, hitsTaken: 0, outcome: "death" }));
  return onHistoryChange.mock.calls[0][0].records[0].id;
}

test("falls back to a version 4 uuid built from getRandomValues", () => {
  const getRandomValues = vi.fn((bytes: Uint8Array) => bytes.fill(0xab));
  vi.stubGlobal("crypto", { getRandomValues });
  try {
    // 0xab bytes, with the version nibble forced to 4 and the variant bits to 10.
    expect(savedId()).toBe("abababab-abab-4bab-abab-abababababab:7");
    expect(getRandomValues).toHaveBeenCalledTimes(1);
  } finally {
    vi.unstubAllGlobals();
  }
});

test("uses crypto.randomUUID when it exists", () => {
  vi.stubGlobal("crypto", { randomUUID: () => "fixed-uuid", getRandomValues: crypto.getRandomValues.bind(crypto) });
  try {
    expect(savedId()).toBe("fixed-uuid:7");
  } finally {
    vi.unstubAllGlobals();
  }
});

const replayFile: ReplayFile = {
  formatVersion: 1,
  rulesVersion: config.rulesVersion,
  encounterId: "killer-bee-queen",
  seed: 1,
  fixedStepSeconds: 0.1,
  durationSteps: 300,
  hitsTaken: 1,
  inputs: [],
};
const playback: PlaybackView = {
  step: 100,
  totalSteps: 300,
  scannedSteps: 300,
  fixedStepSeconds: 0.1,
  marks: [],
  speed: 1,
  atEnd: false,
  verified: true,
};

test("the transport shows only in a replay with a playback view, and drives the handle", async () => {
  mount({ replayFile });
  expect(screen.queryByRole("group", { name: "Replay controls" })).toBeNull();
  publish(encounterView({ status: "running", playback }));
  expect(screen.getByRole("group", { name: "Replay controls" })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Pause" }));
  expect(handle.pause).toHaveBeenCalled();
  publish(encounterView({ status: "paused", playback }));
  await userEvent.click(screen.getByRole("button", { name: "Play" }));
  expect(handle.resume).toHaveBeenCalled();
  await userEvent.click(screen.getByRole("button", { name: "Forward 5 seconds" }));
  expect(handle.seekReplay).toHaveBeenLastCalledWith(50, true);
  await userEvent.click(screen.getByRole("button", { name: "Next frame" }));
  expect(handle.seekReplay).toHaveBeenLastCalledWith(1, true);  await userEvent.click(screen.getByRole("radio", { name: "2x" }));
  expect(handle.setReplaySpeed).toHaveBeenCalledWith(2);
  await userEvent.click(screen.getByRole("button", { name: "Restart" }));
  expect(handle.retry).toHaveBeenCalled();
});

test("a live attempt has no transport", () => {
  mount();
  publish(encounterView({ status: "running", playback }));
  expect(screen.queryByRole("group", { name: "Replay controls" })).toBeNull();
});

test("the ended section follows playback.atEnd, even with no result", async () => {
  mount({ replayFile });
  publish(encounterView({ status: "running", result: null, playback: { ...playback, atEnd: true, step: 300 } }));
  const ended = screen.getByRole("region", { name: "Replay ended" });
  expect(ended).toBeInTheDocument();
  expect(screen.getByRole("group", { name: "Replay controls" })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Watch again" }));
  expect(handle.retry).toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "Stop" })).toBeInTheDocument();
  publish(encounterView({ status: "paused", result: null, playback }));
  expect(screen.queryByRole("region", { name: "Replay ended" })).toBeNull();
  expect(screen.getByRole("button", { name: "Stop" })).toBeInTheDocument();
});

test("K opens Controls and closes it again, telling the handle each time", async () => {
  const user = userEvent.setup();
  mount();
  publish(encounterView({ status: "running" }));
  await user.keyboard("k");
  expect(handle.setControlsOpen).toHaveBeenLastCalledWith(true);
  expect(screen.getByRole("dialog", { name: "Options" })).toBeInTheDocument();
  await user.keyboard("k");
  expect(handle.setControlsOpen).toHaveBeenLastCalledWith(false);
  expect(screen.queryByRole("dialog", { name: "Options" })).not.toBeInTheDocument();
});

// PR #186 review: the scene exists before its create() has run, and telling it about Controls that early threw and left it stuck.
test("the Controls button and K do nothing until the scene has published its first view", async () => {
  const user = userEvent.setup();
  mount();
  await user.keyboard("k");
  await user.click(screen.getByRole("button", { name: "Options" }));
  expect(handle.setControlsOpen).not.toHaveBeenCalled();
  expect(screen.queryByRole("dialog", { name: "Options" })).not.toBeInTheDocument();
  publish(encounterView({ status: "countdown" }));
  await user.keyboard("k");
  expect(handle.setControlsOpen).toHaveBeenLastCalledWith(true);
  expect(screen.getByRole("dialog", { name: "Options" })).toBeInTheDocument();
});

// PR #186 review: K removed the focused Phases panel, focus fell to <body>, and the scene hears no key from there.
test("K over the open Phases panel hands focus to the arena, so Esc and R reach the fight once Controls closes", async () => {
  const user = userEvent.setup();
  mount();
  publish(encounterView({ status: "running", phaseCount: 8 }));
  await user.click(screen.getByRole("button", { name: "Phases" }));
  expect(document.activeElement?.closest("#phase-selector")).not.toBeNull();
  await user.keyboard("k");
  expect(screen.getByRole("dialog", { name: "Options" })).toBeInTheDocument();
  await user.keyboard("k");
  expect(screen.getByRole("region", { name: "Encounter" })).toHaveFocus();
});

test("the Controls button keeps the focus it was given, also over the open Phases panel", async () => {
  const user = userEvent.setup();
  mount();
  publish(encounterView({ status: "running", phaseCount: 8 }));
  await user.click(screen.getByRole("button", { name: "Phases" }));
  await user.click(screen.getByRole("button", { name: "Options" }));
  await user.click(screen.getByRole("button", { name: "Close" }));
  expect(screen.getByRole("button", { name: "Options" })).toHaveFocus();
});

test("Escape on Controls opened over the pause card closes the dialog and resumes nothing", async () => {
  const user = userEvent.setup();
  mount();
  publish(encounterView({ status: "paused" }));
  await user.keyboard("k");
  const dialog = screen.getByRole("dialog", { name: "Options" });
  // jsdom has no close watcher: the browser turns Escape on a modal dialog into this event.
  act(() => void dialog.dispatchEvent(new Event("cancel", { cancelable: true })));
  expect(screen.queryByRole("dialog", { name: "Options" })).not.toBeInTheDocument();
  expect(handle.setControlsOpen).toHaveBeenLastCalledWith(false);
  expect(screen.getByLabelText("Paused overlay")).toBeInTheDocument();
  expect(handle.resume).not.toHaveBeenCalled();
});

test("a replay's menu opens Options and pauses it there, and closing leaves it paused", async () => {
  const user = userEvent.setup();
  mount({ replayFile });
  publish(encounterView({ status: "running", playback }));
  await user.click(screen.getByRole("button", { name: "Options" }));
  expect(screen.getByRole("dialog", { name: "Options" })).toBeInTheDocument();
  expect(handle.setControlsOpen).toHaveBeenLastCalledWith(true);
  await user.click(screen.getByRole("button", { name: "Close" }));
  expect(handle.setControlsOpen).toHaveBeenLastCalledWith(false);
  expect(handle.resume).not.toHaveBeenCalled();
});

test("K opens nothing in a replay, where it plays and pauses, or once the attempt has ended", async () => {
  const user = userEvent.setup();
  const replay = mount({ replayFile });
  await user.keyboard("k");
  expect(screen.queryByRole("dialog", { name: "Options" })).not.toBeInTheDocument();
  replay.unmount();
  mount();
  const result = { attemptId: 1, rulesVersion: config.rulesVersion, elapsedSeconds: 5, hitsTaken: 0, outcome: "death" as const };
  publish(encounterView({ status: "ended", result }));
  await user.keyboard("k");
  expect(screen.queryByRole("dialog", { name: "Options" })).not.toBeInTheDocument();
});

test("a replay never shows the paused overlay, a live attempt does", () => {
  const replay = mount({ replayFile });
  publish(encounterView({ status: "paused", playback }));
  expect(screen.queryByLabelText("Paused overlay")).toBeNull();
  replay.unmount();
  mount();
  publish(encounterView({ status: "paused" }));
  expect(screen.getByLabelText("Paused overlay")).toBeInTheDocument();
});

test("a debug attempt after a saved best run clears the best-run line", async () => {
  const library = { offerBest: vi.fn().mockResolvedValue({ name: "Quiet Ember" }) };
  mount({ library: library as unknown as Props["library"] });
  const ok = { attemptId: 1, rulesVersion: config.rulesVersion, elapsedSeconds: 5, hitsTaken: 0, outcome: "death" as const };
  await act(async () => options.onResult?.(ok, replayFile));
  publish(encounterView({ status: "ended", result: ok, elapsedSeconds: 5, hitsTaken: 0 }));
  expect(screen.getByText("Best run saved to Replays")).toBeVisible();
  act(() => options.onResult?.({ ...ok, attemptId: 2, rulesVersion: DEBUG_RULES_VERSION }));
  expect(screen.queryByText("Best run saved to Replays")).not.toBeInTheDocument();
});

const challengeSession = (): ChallengeSession => ({
  entryLine: "Fight 1 of 6, Easy",
  entry: { encounterId: "killer-bee-queen", difficulty: "easy" },
  goal: challengeGoalOf({ encounterId: "killer-bee-queen", difficulty: "easy" }),
  next: null,
  runStatus: "playing",
  entryNumber: 1,
  entryCount: 6,
  onOutcome: vi.fn(),
  onNext: vi.fn(),
  onNewRun: vi.fn(),
  onPlaylists: vi.fn(),
});
const endedAtEnd = () =>
  publish(encounterView({ status: "running", result: null, playback: { ...playback, atEnd: true, step: 300 } }));

test("Next fight shows on an ended replay only when onNextReplay is given, before Watch again, and calls it", async () => {
  const first = mount({ replayFile });
  endedAtEnd();
  expect(screen.queryByRole("button", { name: "Next fight" })).toBeNull();
  first.unmount();
  const onNextReplay = vi.fn();
  mount({ replayFile, onNextReplay });
  endedAtEnd();
  const ended = screen.getByRole("region", { name: "Replay ended" });
  const names = Array.from(ended.querySelectorAll("button")).map((b) => b.textContent);
  expect(names.indexOf("Next fight")).toBeGreaterThanOrEqual(0);
  expect(names.indexOf("Next fight")).toBeLessThan(names.indexOf("Watch again"));
  await userEvent.click(screen.getByRole("button", { name: "Next fight" }));
  expect(onNextReplay).toHaveBeenCalledTimes(1);
});

test("createEncounter receives the challenge entry, and none in Training", () => {
  const challenge = challengeSession();
  const first = mount({ challenge });
  expect(options.challengeEntry).toEqual(challenge.entry);
  first.unmount();
  mount();
  expect(options.challengeEntry).toBeUndefined();
});

test("a challenge fight's outcome reaches the session with its recording, or null without one", () => {
  const challenge = challengeSession();
  mount({ challenge });
  const result = { attemptId: 1, rulesVersion: config.rulesVersion, elapsedSeconds: 5, hitsTaken: 0, outcome: "death" as const };
  act(() => options.onResult?.(result, replayFile));
  expect(challenge.onOutcome).toHaveBeenLastCalledWith("death", replayFile);
  act(() => options.onResult?.({ ...result, attemptId: 2 }));
  expect(challenge.onOutcome).toHaveBeenLastCalledWith("death", null);
});

test("the best run is offered, and Save replay saves, under the display name", async () => {
  const entry = { name: "Killer Bee Queen" };
  const library = { offerBest: vi.fn().mockResolvedValue(entry), save: vi.fn().mockResolvedValue(entry), warning: null };
  mount({ library: library as unknown as Props["library"] });
  const ok = { attemptId: 1, rulesVersion: config.rulesVersion, elapsedSeconds: 5, hitsTaken: 0, outcome: "death" as const };
  await act(async () => options.onResult?.(ok, replayFile));
  expect(library.offerBest).toHaveBeenCalledWith(replayFile, "Killer Bee Queen");
  publish(encounterView({ status: "ended", result: ok, elapsedSeconds: 5, hitsTaken: 0 }));
  await userEvent.click(screen.getByRole("button", { name: "Save replay" }));
  expect(library.save).toHaveBeenCalledWith(replayFile, "Killer Bee Queen");
});

test.each([
  ["screenFlashes", ["hitFlash", "danger"]],
  ["animatedBackground", ["vignette"]],
  ["phaseBanner", ["goFlash", "phaseBanner"]],
] as const)("with %s off only its own overlays are gone", (key, gone) => {
  const all = ["hitFlash", "danger", "vignette", "goFlash", "phaseBanner"];
  const shown = (graphics: Partial<GraphicsOptions>) => {
    const { container, unmount } = mount({}, graphics);
    publish(encounterView({ status: "running", phaseIndex: 0, phaseCount: 8 }));
    publish(
      encounterView({
        status: "running",
        phaseIndex: 1,
        phaseCount: 8,
        hitsTaken: 1,
        elapsedSeconds: 0.1,
        healthHp: PALADIN_STATS.healthHp * 0.2,
      }),
    );
    const found = all.filter((name) => container.querySelector(`[class*="${name}"]`));
    unmount();
    return found;
  };
  expect(shown({})).toEqual(all);
  expect(shown({ [key]: false })).toEqual(all.filter((name) => !(gone as readonly string[]).includes(name)));
});

test("with the start countdown off the overlay is never rendered", () => {
  mount({}, {}, { startCountdown: false });
  expect(screen.queryByLabelText("Fight keys")).not.toBeInTheDocument();
  publish(encounterView({ status: "countdown", countdownRemainingSeconds: 0 }));
  expect(screen.queryByLabelText("Fight keys")).not.toBeInTheDocument();
});

test("a replay at another speed of the current rules is not called outdated", () => {
  mount({ replayFile: { ...replayFile, playerSpeedStat: 60, rulesVersion: `${config.rulesVersion}-spd60` } });
  expect(screen.queryByRole("status", { name: "Rules version notice" })).not.toBeInTheDocument();
});
