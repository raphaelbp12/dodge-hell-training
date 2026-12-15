import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { afterEach, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { playlistRulesVersion, resolveChallengeEntry } from "../game/config/challenge-entry";
import { encounterConfigOf } from "../game/config/encounter";
import { ENCOUNTER_CONFIG } from "../game/config/encounter/build";
import { PLAYLISTS } from "../game/config/playlists";
import { createEncounter, type EncounterHandle, type EncounterView } from "../game/phaser/encounter";
import { createPhasePreview } from "../game/phaser/phase-preview";
import type { ReplayFile } from "../game/replay/replay";
import type { ReplayLibrary } from "../storage/replays";
import { AttemptHistory, HISTORY_STORAGE_KEY } from "../storage/attempts";
import { ChallengeBestStore, CHALLENGE_STORAGE_KEY } from "../storage/challenge";
import { encounterView } from "../test/encounter-view";
import { challengeGoalOf, encounterName, playlistDifficultyLines } from "./challenge/goal";
import { ChallengeScreen } from "./ChallengeScreen";
import { selectedRulesVersion } from "./historyModel";

// There is no prop seam for the Phaser runtime, so the module that creates it is faked.
vi.mock("../game/phaser/encounter", () => ({ createEncounter: vi.fn() }));
// The landing's live preview loads Phaser when motion is allowed.
vi.mock("../game/phaser/phase-preview", () => ({ createPhasePreview: vi.fn() }));

type Options = NonNullable<Parameters<typeof createEncounter>[2]>;
type Props = Parameters<typeof ChallengeScreen>[0];

let publish: (view: EncounterView) => void;
let options: Options;
let created: Options[];
let handle: { [K in keyof EncounterHandle]: ReturnType<typeof vi.fn> };
let storage: Map<string, string>;

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute("open");
  };
});

beforeEach(() => {
  storage = new Map();
  created = [];
  handle = {
    destroy: vi.fn(),
    resume: vi.fn(),
    pause: vi.fn(),
    retry: vi.fn(),
    applyDrill: vi.fn(),
    setMuted: vi.fn(),
    setMusicEnabled: vi.fn(),
    setControlsOpen: vi.fn(),
    setDebugSettings: vi.fn(),
    advanceSubPhase: vi.fn(),
    seekReplay: vi.fn(),
    setReplaySpeed: vi.fn(),
  };
  vi.mocked(createEncounter).mockImplementation((_host, onView, opts) => {
    publish = (view) => act(() => onView(view));
    options = opts as Options;
    created.push(options);
    return handle as unknown as EncounterHandle;
  });
});

afterEach(() => {
  vi.mocked(createEncounter).mockReset();
});

const adapter = () => ({
  getItem: (key: string) => storage.get(key) ?? null,
  setItem: (key: string, value: string) => void storage.set(key, value),
});

function mount(overrides: Partial<Props> = {}) {
  const props: Props = {
    zoomPreference: { current: 1 },
    overlaysPreference: { current: true },
    zoomStorage: { set: vi.fn() } as unknown as Props["zoomStorage"],
    muted: false,
    history: new AttemptHistory(adapter),
    historySnapshot: { records: [], warning: null },
    onHistoryChange: vi.fn(),
    bests: new ChallengeBestStore(adapter),
    sessionTools: <span>tools</span>,
    startButton: createRef(),
    ...overrides,
  };
  return { props, ...render(<ChallengeScreen {...props} />) };
}

const playlist = (id: string) => PLAYLISTS.find((entry) => entry.id === id)!;
const entryOf = (id: string, index: number) => resolveChallengeEntry(playlist(id).entries[index]);
/** Selects a difficulty and starts its run, as a player does on the landing. */
const startRunOf = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
  await user.click(screen.getByRole("radio", { name }));
  await user.click(screen.getByRole("button", { name: "Start run" }));
};
const storeBests = (playlists: Record<string, { entriesCleared: number; completed: boolean }>) =>
  storage.set(CHALLENGE_STORAGE_KEY, JSON.stringify({ schemaVersion: 1, playlists }));const survivedView = (extra: Partial<EncounterView> = {}) =>
  encounterView({ status: "running", elapsedSeconds: 10, ...extra });
const finish = (outcome: "cleared" | "death", rulesVersion = "x") =>
  act(() =>
    options.onResult!({ attemptId: created.length, rulesVersion, elapsedSeconds: 12, hitsTaken: 1, outcome }),
  );
const endedView = (outcome: "cleared" | "death") =>
  encounterView({
    status: "ended",
    result: { attemptId: 1, rulesVersion: "x", elapsedSeconds: 12, hitsTaken: 1, outcome },
  });

test("a first-time player gets Easy, with a 0 of 7 best and nothing started", () => {
  mount();
  const radios = within(screen.getByRole("group", { name: "Difficulty" })).getAllByRole("radio");
  expect(radios.map((radio) => radio.closest("label")!.textContent)).toEqual(["Easy", "Normal", "Hard"]);
  expect(screen.getByRole("radio", { name: "Easy" })).toBeChecked();
  expect(within(screen.getByRole("region", { name: "Easy" })).getByText("Best run: 0 of 7 fights")).toBeVisible();
  expect(createEncounter).not.toHaveBeenCalled();
});

test("the selected difficulty lists each fight with its goal and the drilled phase label", async () => {
  const user = userEvent.setup();
  mount();
  await user.click(screen.getByRole("radio", { name: "Hard" }));
  const hard = screen.getByRole("region", { name: "Hard" });
  const items = within(within(hard).getByRole("list", { name: "Fights" })).getAllByRole("listitem");
  expect(items).toHaveLength(7);
  expect(items[0]).toHaveTextContent("Crystal Worm");
  expect(items[2]).toHaveTextContent("Killer Bee Queen");
  expect(items[2]).toHaveTextContent("Phase 3");
  expect(items[5]).toHaveTextContent("Orrery");
  expect(items[6]).toHaveTextContent("Celestial");
  // Each fight says what clears it, so a survive fight and a defeat fight are told apart before Start.
  playlist("hard").entries.forEach((entry, index) =>
    expect(items[index]).toHaveTextContent(challengeGoalOf(entry).title),
  );
  expect(items[0]).toHaveTextContent(/Survive \d+ s/);
  expect(items[2]).toHaveTextContent(/Cut the boss to \d+% health/);
  expect(createEncounter).not.toHaveBeenCalled();
});

test("selecting a difficulty only selects: its region, changes and best follow", async () => {
  const user = userEvent.setup();
  storeBests({ normal: { entriesCleared: 4, completed: false } });
  mount();
  for (const id of ["hard", "normal", "easy"]) {
    await user.click(screen.getByRole("radio", { name: playlist(id).displayName }));
    // One region, named for the selected difficulty only.
    expect(PLAYLISTS.filter(({ displayName }) => screen.queryByRole("region", { name: displayName }))).toEqual([
      playlist(id),
    ]);
    const region = screen.getByRole("region", { name: playlist(id).displayName });
    const rows = within(within(region).getByRole("list", { name: "What this difficulty changes" })).getAllByRole("listitem");
    expect(rows.map((row) => row.textContent)).toEqual(playlistDifficultyLines(playlist(id)));
    expect(rows).toHaveLength(4);
  }
  await user.click(screen.getByRole("radio", { name: "Normal" }));
  expect(within(screen.getByRole("region", { name: "Normal" })).getByText("Best run: 4 of 7 fights")).toBeVisible();
  expect(createEncounter).not.toHaveBeenCalled();
});

test("A, D and the arrows move the difficulty from anywhere on the landing, around the ends", async () => {
  const user = userEvent.setup();
  mount();
  const checked = () => screen.getAllByRole("radio").find((radio) => (radio as HTMLInputElement).checked);
  (document.activeElement as HTMLElement).blur();
  for (const [key, name] of [
    ["d", "Normal"],
    ["{ArrowRight}", "Hard"],
    ["d", "Easy"],
    ["a", "Hard"],
    ["{ArrowLeft}", "Normal"],
  ]) {
    await user.keyboard(key);
    expect(checked()).toHaveAccessibleName(name);
  }
  // On a focused difficulty the arrows are the radio group's own: one step, not two.
  screen.getByRole("radio", { name: "Normal" }).focus();
  await user.keyboard("{ArrowRight}");
  expect(checked()).toHaveAccessibleName("Hard");
  expect(createEncounter).not.toHaveBeenCalled();
});

test("Enter starts the selected difficulty with focus on the page or on a difficulty, not on another control", async () => {
  const user = userEvent.setup();
  render(<button type="button">Elsewhere</button>);
  const { unmount } = mount();
  screen.getByRole("button", { name: "Elsewhere" }).focus();
  await user.keyboard("{Enter}");
  expect(created).toHaveLength(0);
  await user.click(screen.getByRole("radio", { name: "Hard" }));
  await user.keyboard("{Enter}");
  expect(created).toHaveLength(1);
  expect(options.config).toEqual(entryOf("hard", 0).config);
  unmount();
  mount();
  (document.activeElement as HTMLElement).blur();
  await user.keyboard("{Enter}");
  expect(created).toHaveLength(2);
});

test("the default difficulty is the first one not completed, or the last when all are", () => {
  storeBests({ easy: { entriesCleared: 6, completed: true }, normal: { entriesCleared: 4, completed: false } });
  const first = mount();
  expect(screen.getByRole("radio", { name: "Normal" })).toBeChecked();
  first.unmount();
  storeBests({
    easy: { entriesCleared: 6, completed: true },
    normal: { entriesCleared: 6, completed: true },
    hard: { entriesCleared: 6, completed: true },
  });
  mount();
  expect(screen.getByRole("radio", { name: "Hard" })).toBeChecked();
  expect(within(screen.getByRole("region", { name: "Hard" })).getByText("Completed")).toBeVisible();
});

test("Start run carries the start-button ref and follows the picker in the tab order", async () => {
  const user = userEvent.setup();
  const startButton = createRef<HTMLButtonElement>();
  mount({ startButton });
  expect(startButton.current).toBe(screen.getByRole("button", { name: "Start run" }));
  await user.tab();
  expect(screen.getByRole("radio", { name: "Easy" })).toHaveFocus();
  await user.tab();
  expect(screen.getByRole("button", { name: "Start run" })).toHaveFocus();
});

test("the preview shows O3: Celestial with its fight number, then Shatters: Patience every 25 s", async () => {
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  const preview = { destroy: vi.fn(), setPhase: vi.fn() };
  vi.mocked(createPhasePreview).mockReturnValue(preview as never);
  try {
    mount();
    // The preview loads through a dynamic import; each one is awaited so none outlives the test.
    await vi.waitFor(() => expect(createPhasePreview).toHaveBeenCalledTimes(1));
    const fightOf = (id: string) => playlist("easy").entries.findIndex((entry) => entry.encounterId === id) + 1;
    const captionOf = (id: string) => `Fight ${fightOf(id)} of 7 - ${encounterName(id)}`;
    const showcased = () =>
      within(screen.getByRole("list", { name: "Fights" }))
        .getAllByRole("listitem")
        .filter((cell) => cell.hasAttribute("data-showcase"));
    expect(screen.getByText(captionOf("celestial"))).toBeInTheDocument();
    expect(showcased()).toHaveLength(1);
    expect(showcased()[0]).toHaveTextContent(encounterName("celestial"));
    act(() => vi.advanceTimersByTime(25_000));
    // One preview at a time: the Celestial one is destroyed before the Patience one is made.
    await vi.waitFor(() => expect(createPhasePreview).toHaveBeenCalledTimes(2));
    expect(preview.destroy).toHaveBeenCalledTimes(1);
    expect(vi.mocked(createPhasePreview).mock.calls[1][1]).toBe(encounterConfigOf("patience"));
    expect(screen.getByText(captionOf("patience"))).toBeInTheDocument();
    expect(showcased()[0]).toHaveTextContent(encounterName("patience"));
    expect(document.querySelectorAll("[data-phase-preview]")).toHaveLength(1);
    act(() => vi.advanceTimersByTime(25_000));
    await vi.waitFor(() => expect(createPhasePreview).toHaveBeenCalledTimes(3));
    expect(screen.getByText(captionOf("celestial"))).toBeInTheDocument();
  } finally {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});

test("under reduced motion the preview stays on O3: Celestial", () => {
  vi.useFakeTimers();
  try {
    mount();
    act(() => vi.advanceTimersByTime(60_000));
    expect(screen.getByText(new RegExp(`- ${encounterName("celestial")}$`))).toBeInTheDocument();
    expect(screen.queryByText(new RegExp(`- ${encounterName("patience")}$`))).not.toBeInTheDocument();
  } finally {
    vi.useRealTimers();
  }
});

test("Start plays entry 1 with its challenge identity, no debug settings and no replay", async () => {
  const user = userEvent.setup();
  mount();
  await startRunOf(user, "Normal");
  expect(created).toHaveLength(1);
  const expected = entryOf("normal", 0);
  expect(options.config).toEqual(expected.config);
  expect(options.config!.rulesVersion).toMatch(/-challenge-normal-d\d+$/);
  expect(options.drill).toEqual({ drill: null });
  expect(options.replay).toBeUndefined();
  expect(options.initialDebugSettings).toBeUndefined();
});

test("a run hides the phase selector, debug and replay controls and shows the fight line and its goal", async () => {
  const user = userEvent.setup();
  mount();
  await startRunOf(user, "Hard");
  publish(survivedView());
  expect(screen.queryByRole("button", { name: "Phases" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Debug" })).not.toBeInTheDocument();
  expect(screen.queryByText(/Load replay/)).not.toBeInTheDocument();
  expect(screen.getByLabelText("Challenge entry")).toHaveTextContent("Fight 1 of 7, Hard");
  expect(screen.getByRole("button", { name: "Resume" })).toBeInTheDocument();
  expect(screen.getByLabelText("Session HUD")).toHaveTextContent(challengeGoalOf(playlist("hard").entries[0]).title);
});

test("the countdown and the pause screen state the goal and how to meet it", async () => {
  const user = userEvent.setup();
  mount();
  await startRunOf(user, "Easy");
  const goal = challengeGoalOf(playlist("easy").entries[0]);
  publish(encounterView({ status: "countdown", countdownRemainingSeconds: 2 }));
  expect(screen.getAllByText(goal.title).length).toBeGreaterThan(1);
  expect(screen.getAllByText(goal.hint).length).toBeGreaterThan(0);
  // Mid-fight the how-to is gone: the goal and its progress stay.
  publish(survivedView());
  expect(screen.queryByText(goal.hint)).not.toBeInTheDocument();
  expect(screen.getByText(goal.title)).toBeVisible();
  publish(encounterView({ status: "paused", elapsedSeconds: 10 }));
  expect(within(screen.getByLabelText("Paused overlay")).getByText(goal.title)).toBeVisible();
});

test("the countdown shows only on a survive entry and reads the published survive clock", async () => {
  const user = userEvent.setup();
  mount();
  await startRunOf(user, "Normal");
  const seconds = entryOf("normal", 0).config.surviveSeconds!;
  publish(survivedView({ surviveClockSeconds: 10 }));
  expect(screen.getByLabelText("Time remaining")).toHaveTextContent(`${(seconds - 10).toFixed(1)} s`);
  publish(survivedView({ surviveClockSeconds: seconds + 5 }));
  expect(screen.getByLabelText("Time remaining")).toHaveTextContent("0.0 s");
});

test("a defeat entry shows no countdown and drills its phase once", async () => {
  const user = userEvent.setup();
  mount();
  await startRunOf(user, "Hard");
  publish(survivedView());
  finish("cleared");
  publish(endedView("cleared"));
  await user.click(screen.getByRole("button", { name: "Next" }));
  publish(survivedView());
  finish("cleared");
  publish(endedView("cleared"));
  await user.click(screen.getByRole("button", { name: "Next" }));
  expect(options.drill).toEqual({ drill: entryOf("hard", 2).drill });
  publish(survivedView({ phaseIndex: 2, phaseCount: 3, bossHealthFraction: 0.7 }));
  expect(screen.getByLabelText("Challenge entry")).toHaveTextContent("Fight 3 of 7, Hard");
  expect(screen.queryByLabelText("Time remaining")).not.toBeInTheDocument();
  // It says to attack instead: the goal is a boss health, with the health now beside it.
  const hud = screen.getByLabelText("Session HUD");
  expect(hud).toHaveTextContent(challengeGoalOf(playlist("hard").entries[2]).title);
  expect(hud).toHaveTextContent("Boss at 70%");
});

test("the History panel reads the current entry's challenge identity, on the results panel and not under the fight", async () => {
  const user = userEvent.setup();
  const identity = entryOf("easy", 0).config.rulesVersion;
  const records = [{ id: "a", rulesVersion: identity, elapsedSeconds: 33.5, hitsTaken: 2, outcome: "death" as const }];
  mount({ historySnapshot: { records, warning: null } });
  await startRunOf(user, "Easy");
  publish(survivedView());
  // Nothing sits under the playfield during a fight: the fight keeps the window.
  expect(screen.queryByRole("region", { name: "Attempt history" })).not.toBeInTheDocument();
  finish("death");
  publish(endedView("death"));
  expect(within(screen.getByRole("region", { name: "Attempt history" })).getAllByText(/33\.5/).length).toBeGreaterThan(0);
});

test("a baseline attempt is never written to the baseline history identity", async () => {
  const user = userEvent.setup();
  mount();
  await startRunOf(user, "Easy");
  // The runtime stamps a result with the identity of the config the screen handed it.
  finish("death", options.config!.rulesVersion);
  const entry = entryOf("easy", 0);
  const challengeIdentity = selectedRulesVersion(entry.config, entry.drill);
  const baselineIdentity = selectedRulesVersion(ENCOUNTER_CONFIG, null);
  expect(challengeIdentity).not.toBe(baselineIdentity);
  const saved = JSON.parse(storage.get(HISTORY_STORAGE_KEY)!).records as { rulesVersion: string }[];
  expect(saved.filter((record) => record.rulesVersion === challengeIdentity)).toHaveLength(1);
  expect(saved.filter((record) => record.rulesVersion === baselineIdentity)).toHaveLength(0);
});

test("Restart run and the R key start a new run from entry 1", async () => {
  const user = userEvent.setup();
  mount();
  await startRunOf(user, "Normal");
  publish(survivedView());
  finish("cleared");
  publish(endedView("cleared"));
  await user.click(screen.getByRole("button", { name: "Next" }));
  publish(survivedView());
  expect(screen.getByLabelText("Challenge entry")).toHaveTextContent("Fight 2 of 7");
  await user.click(screen.getByRole("button", { name: "Restart run" }));
  expect(created).toHaveLength(3);
  expect(options.config).toEqual(entryOf("normal", 0).config);
  publish(survivedView());
  expect(screen.getByLabelText("Challenge entry")).toHaveTextContent("Fight 1 of 7");
  expect(handle.retry).not.toHaveBeenCalled();
  // The runtime's own R key asks the screen instead of retrying the entry.
  act(() => options.onRetryRequest!());
  expect(created).toHaveLength(4);
});

test("an entry cleared offers Next, advances exactly one entry and starts a fresh attempt", async () => {
  const user = userEvent.setup();
  mount();
  await startRunOf(user, "Normal");
  publish(survivedView());
  finish("cleared");
  publish(endedView("cleared"));
  expect(screen.getByRole("button", { name: "Next" })).toBeVisible();
  expect(screen.getByText("Fight 1 of 7")).toBeVisible();
  // The panel names what comes next, with its goal.
  const next = playlist("normal").entries[1];
  const panel = screen.getByRole("region", { name: /^Goal met/ });
  expect(within(panel).getByText(encounterName(next.encounterId))).toBeVisible();
  expect(within(panel).getByText(challengeGoalOf(next).title)).toBeVisible();
  // Leaving between fights throws the run away, and the control says so.
  expect(screen.getByRole("button", { name: "Abandon run" })).toBeVisible();
  expect(screen.queryByRole("button", { name: "Playlists" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Retry" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Download replay/ })).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Next" }));
  expect(created).toHaveLength(2);
  expect(options.config).toEqual(entryOf("normal", 1).config);
  expect(handle.destroy).toHaveBeenCalledTimes(1);
});

test("a failed run names its entry, offers New run and the playlist screen, no entry retry", async () => {
  const user = userEvent.setup();
  mount();
  await startRunOf(user, "Normal");
  for (let entry = 0; entry < 2; entry += 1) {
    publish(survivedView());
    finish("cleared");
    publish(endedView("cleared"));
    await user.click(screen.getByRole("button", { name: "Next" }));
  }
  publish(survivedView());
  finish("death");
  publish(endedView("death"));
  expect(screen.getByText("Run over at fight 3 of 7")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Next" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Retry" })).not.toBeInTheDocument();
  expect(JSON.parse(storage.get(CHALLENGE_STORAGE_KEY)!).playlists.normal).toEqual({
    entriesCleared: 2,
    completed: false,
  });
  await user.click(screen.getByRole("button", { name: "New run" }));
  expect(options.config).toEqual(entryOf("normal", 0).config);
});

test("a failed run never lowers a stored better result", async () => {
  const user = userEvent.setup();
  storage.set(
    CHALLENGE_STORAGE_KEY,
    JSON.stringify({ schemaVersion: 1, playlists: { normal: { entriesCleared: 4, completed: false } } }),
  );
  mount();
  await startRunOf(user, "Normal");
  publish(survivedView());
  finish("death");
  publish(endedView("death"));
  await user.click(screen.getByRole("button", { name: "Playlists" }));
  expect(within(screen.getByRole("region", { name: "Normal" })).getByText("Best run: 4 of 7 fights")).toBeVisible();
});

test("clearing the last entry shows Playlist complete, records completion and has no Next", async () => {
  const user = userEvent.setup();
  mount();
  await startRunOf(user, "Easy");
  for (let entry = 0; entry < 6; entry += 1) {
    publish(survivedView());
    finish("cleared");
    publish(endedView("cleared"));
    await user.click(screen.getByRole("button", { name: "Next" }));
  }
  publish(survivedView());
  finish("cleared");
  publish(endedView("cleared"));
  expect(screen.getByText("Playlist complete")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Next" })).not.toBeInTheDocument();
  expect(JSON.parse(storage.get(CHALLENGE_STORAGE_KEY)!).playlists.easy).toEqual({
    entriesCleared: 7,
    completed: true,
  });
  await user.click(screen.getByRole("button", { name: "Playlists" }));
  expect(within(screen.getByRole("region", { name: "Easy" })).getByText("Completed")).toBeVisible();
});

test("leaving to the playlist screen abandons the run and stores nothing about it", async () => {
  const user = userEvent.setup();
  mount();
  await startRunOf(user, "Normal");
  publish(survivedView());
  await user.click(screen.getByRole("button", { name: "Quit run" }));
  // The run's difficulty stays selected on the landing.
  expect(screen.getByRole("radio", { name: "Normal" })).toBeChecked();
  expect(screen.getByRole("button", { name: "Start run" })).toBeVisible();
  expect(handle.destroy).toHaveBeenCalled();
  expect(storage.has(CHALLENGE_STORAGE_KEY)).toBe(false);
});

/** A fight's recording, told apart by its seed. */
const recording = (seed: number): ReplayFile => ({
  formatVersion: 1,
  rulesVersion: "x",
  encounterId: "loom",
  seed,
  fixedStepSeconds: 0.5,
  durationSteps: 20,
  hitsTaken: 1,
  inputs: [],
  outcome: "death",
});
const finishRecorded = (outcome: "cleared" | "death", rec: ReplayFile | undefined) =>
  act(() =>
    options.onResult!(
      { attemptId: created.length, rulesVersion: "x", elapsedSeconds: 12, hitsTaken: 1, outcome },
      rec as never,
    ),
  );
const libraryDouble = () => {
  const offerBest = vi.fn();
  return { offerBest, library: { offerBest } as unknown as ReplayLibrary };
};
const clearNext = async (user: ReturnType<typeof userEvent.setup>, rec: ReplayFile | undefined) => {
  publish(survivedView());
  finishRecorded("cleared", rec);
  publish(endedView("cleared"));
  await user.click(screen.getByRole("button", { name: "Next" }));
};

test("a run that ends in a death offers its recorded fights, in order, as the difficulty's run", async () => {
  const user = userEvent.setup();
  const { offerBest, library } = libraryDouble();
  mount({ library });
  await startRunOf(user, "Normal");
  await clearNext(user, recording(1));
  await clearNext(user, recording(2));
  publish(survivedView());
  expect(offerBest).not.toHaveBeenCalled();
  finishRecorded("death", recording(3));
  expect(offerBest).toHaveBeenCalledTimes(1);
  const normal = playlist("normal");
  expect(offerBest).toHaveBeenCalledWith(
    {
      formatVersion: 2,
      playlistId: "normal",
      rulesVersion: playlistRulesVersion(normal),
      fights: [recording(1), recording(2), recording(3)],
    },
    normal.displayName,
  );
});

test("a completed run offers every fight's recording", async () => {
  const user = userEvent.setup();
  const { offerBest, library } = libraryDouble();
  mount({ library });
  await startRunOf(user, "Easy");
  const count = playlist("easy").entries.length;
  for (let i = 1; i < count; i += 1) await clearNext(user, recording(i));
  publish(survivedView());
  finishRecorded("cleared", recording(count));
  expect(offerBest).toHaveBeenCalledTimes(1);
  const [file, name] = offerBest.mock.calls[0];
  expect(file).toMatchObject({ formatVersion: 2, playlistId: "easy" });
  expect(file.fights.map((fight: ReplayFile) => fight.seed)).toEqual(Array.from({ length: count }, (_, i) => i + 1));
  expect(name).toBe(playlist("easy").displayName);
});

test("a run with an unrecorded fight offers nothing", async () => {
  const user = userEvent.setup();
  const { offerBest, library } = libraryDouble();
  mount({ library });
  await startRunOf(user, "Normal");
  await clearNext(user, undefined);
  publish(survivedView());
  finishRecorded("death", recording(2));
  expect(offerBest).not.toHaveBeenCalled();
});

test("a new run after a finished one collects from empty", async () => {
  const user = userEvent.setup();
  const { offerBest, library } = libraryDouble();
  mount({ library });
  await startRunOf(user, "Normal");
  publish(survivedView());
  finishRecorded("death", recording(1));
  publish(endedView("death"));
  await user.click(screen.getByRole("button", { name: "New run" }));
  publish(survivedView());
  finishRecorded("death", recording(9));
  expect(offerBest).toHaveBeenCalledTimes(2);
  expect(offerBest.mock.calls[1][0].fights).toEqual([recording(9)]);
});
