import { createRef } from "react";
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { DEBUG_RULES_VERSION } from "../game/config/debug";
import { ENCOUNTER_CONFIG } from "../game/config/encounter";
import type { AttemptRecord } from "../storage/attempts";
import { encounterView } from "../test/encounter-view";
import { ResultsPanel } from "./ResultsPanel";
import { downloadReplay } from "./downloadReplay";
import type { ReplayFile } from "../game/replay/replay";

vi.mock("./downloadReplay", () => ({ downloadReplay: vi.fn() }));

const replay: ReplayFile = {
  formatVersion: 1,
  rulesVersion: "rules-test",
  encounterId: "crystal-worm",
  seed: 7,
  fixedStepSeconds: 1 / 60,
  durationSteps: 10,
  hitsTaken: 1,
  inputs: [],
};

const config = ENCOUNTER_CONFIG;

function record(id: string, elapsedSeconds: number): AttemptRecord {
  return { id, rulesVersion: config.rulesVersion, elapsedSeconds, hitsTaken: 2, outcome: "death" };
}

function renderPanel(options: {
  elapsedSeconds?: number;
  records?: AttemptRecord[];
  outcome?: "death" | "cleared";
  rulesVersion?: string;
  replay?: ReplayFile | null;
  panel?: Partial<Parameters<typeof ResultsPanel>[0]>;
  extra?: Parameters<typeof encounterView>[0];
}) {
  const onRetry = vi.fn();
  const onHome = vi.fn();
  const elapsedSeconds = options.elapsedSeconds ?? 30;
  render(
    <ResultsPanel
      view={encounterView({
        status: "ended",
        elapsedSeconds,
        hitsTaken: 7,
        result: {
          attemptId: 1,
          rulesVersion: options.rulesVersion ?? config.rulesVersion,
          elapsedSeconds,
          hitsTaken: 7,
          outcome: options.outcome ?? "death",
        },
        ...options.extra,
      })}
      config={config}
      displayName="Crystal Worm"
      historySnapshot={{ records: options.records ?? [], warning: null }}
      heading={createRef<HTMLHeadingElement>()}
      replay={options.replay}
      {...options.panel}
      onRetry={onRetry}
      onHome={onHome}
    />,
  );
  return { onRetry, onHome };
}

test("shows the survival time, hits and a first-attempt note", () => {
  renderPanel({ elapsedSeconds: 41.256, records: [record("a", 41.256)] });
  expect(screen.getByRole("heading", { name: "Attempt complete" })).toBeInTheDocument();
  expect(screen.getByText("Survival time").nextElementSibling).toHaveTextContent("41.26 s");
  expect(screen.getByText("Hits taken").nextElementSibling).toHaveTextContent("7");
  expect(screen.getByText("First attempt on this selection")).toBeInTheDocument();
});

test("a cleared attempt says the boss was defeated", () => {
  renderPanel({ outcome: "cleared" });
  expect(screen.getByRole("heading", { name: "Boss defeated" })).toBeInTheDocument();
});

test("a longer survival than the retained best is a new best", () => {
  renderPanel({ elapsedSeconds: 50, records: [record("new", 50), record("old", 30)] });
  expect(screen.getByText("New best")).toBeInTheDocument();
});

test("a shorter survival says how far it fell short", () => {
  renderPanel({ elapsedSeconds: 20, records: [record("new", 20), record("old", 30)] });
  expect(screen.getByText("10.00 s short of your best")).toBeInTheDocument();
});

test("a debug attempt is marked and is not compared", () => {
  renderPanel({ rulesVersion: DEBUG_RULES_VERSION });
  expect(screen.getByText("Debug attempt / not saved")).toBeInTheDocument();
  expect(screen.queryByText("First attempt on this selection")).not.toBeInTheDocument();
});

test("a boss encounter shows the phase reached and the health left", () => {
  renderPanel({ extra: { bossHealthFraction: 0.426, phaseLabel: "Phase 3 - Pond Barrage" } });
  expect(screen.getByText("Phase 3 - Pond Barrage")).toBeInTheDocument();
  expect(screen.getByText("43% left")).toBeInTheDocument();
});

test("an encounter without boss health omits the boss rows", () => {
  renderPanel({});
  expect(screen.queryByText("Boss progress")).not.toBeInTheDocument();
});

test("lists the final hit amounts only when there are some", () => {
  renderPanel({ extra: { finalHitAmounts: [64, 128] } });
  const group = screen.getByRole("group", { name: "Final hit amounts" });
  expect(group).toHaveTextContent("-64");
  expect(group).toHaveTextContent("-128");
});

test("hides the final hit group when no hit landed", () => {
  renderPanel({ extra: { finalHitAmounts: [] } });
  expect(screen.queryByRole("group", { name: "Final hit amounts" })).not.toBeInTheDocument();
});

test("Retry and Home call their callbacks once", async () => {
  const user = userEvent.setup();
  const { onRetry, onHome } = renderPanel({});
  await user.click(screen.getByRole("button", { name: "Retry" }));
  expect(onRetry).toHaveBeenCalledTimes(1);
  expect(onHome).not.toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: "Home" }));
  expect(onHome).toHaveBeenCalledTimes(1);
});

test("the download button appears only with a recording and hands it to the helper", async () => {
  renderPanel({});
  expect(
    screen.queryByRole("button", { name: "Download replay (.json)" }),
  ).not.toBeInTheDocument();
  cleanup();
  renderPanel({ replay });
  await userEvent.click(
    screen.getByRole("button", { name: "Download replay (.json)" }),
  );
  expect(downloadReplay).toHaveBeenCalledExactlyOnceWith(replay);
});

test("Watch replay, Save replay and Download follow Retry and Home, and Watch hands over the recording", async () => {
  const onWatchReplay = vi.fn();
  renderPanel({
    replay,
    panel: { onWatchReplay, onSaveReplay: vi.fn() },
  });
  expect(
    screen.getAllByRole("button").map((b) => b.textContent?.replace(/\s*R$/, "")),
  ).toEqual(["Retry", "Home", "Watch replay", "Save replay", "Download replay (.json)"]);
  await userEvent.click(screen.getByRole("button", { name: "Watch replay" }));
  expect(onWatchReplay).toHaveBeenCalledExactlyOnceWith(replay);
});

test("Save replay saves once and then shows the name on a disabled button", async () => {
  const onSaveReplay = vi.fn().mockResolvedValue({ saved: "Quiet Ember" });
  renderPanel({ replay, panel: { onSaveReplay } });
  await userEvent.click(screen.getByRole("button", { name: "Save replay" }));
  expect(onSaveReplay).toHaveBeenCalledExactlyOnceWith(replay);
  expect(await screen.findByRole("button", { name: "Saved as Quiet Ember" })).toBeDisabled();
});

test("a double click on Save replay saves once while the save is pending", async () => {
  let finish!: (result: { saved: string }) => void;
  const onSaveReplay = vi.fn().mockReturnValue(new Promise((resolve) => (finish = resolve)));
  renderPanel({ replay, panel: { onSaveReplay } });
  await userEvent.dblClick(screen.getByRole("button", { name: "Save replay" }));
  expect(onSaveReplay).toHaveBeenCalledTimes(1);
  await act(async () => finish({ saved: "Quiet Ember" }));
  expect(screen.getByRole("button", { name: "Saved as Quiet Ember" })).toBeDisabled();
});

test("a failed save shows the library's warning", async () => {
  const onSaveReplay = vi.fn().mockResolvedValue({ warning: "Storage is full" });
  renderPanel({ replay, panel: { onSaveReplay } });
  await userEvent.click(screen.getByRole("button", { name: "Save replay" }));
  expect(await screen.findByRole("status")).toHaveTextContent("Storage is full");
  expect(screen.getByRole("button", { name: "Save replay" })).toBeEnabled();
});

test("says so when the attempt became the best run", () => {
  renderPanel({ replay, panel: { bestSaved: true } });
  expect(screen.getByText("Best run saved to Replays")).toBeVisible();
  cleanup();
  renderPanel({ replay });
  expect(screen.queryByText("Best run saved to Replays")).not.toBeInTheDocument();
});

test("without a recording there is no Watch or Save button", () => {
  renderPanel({ panel: { onWatchReplay: vi.fn(), onSaveReplay: vi.fn() } });
  expect(screen.queryByRole("button", { name: "Watch replay" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Save replay" })).not.toBeInTheDocument();
});

test("the Discord card follows the actions and precedes the history, on a Training and a Challenge result", () => {
  const cardText = "Found a bug or have a suggestion? Tell us on Discord.";
  const following = (a: Node, b: Node) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
  renderPanel({});
  const card = screen.getByText(cardText);
  expect(following(screen.getByRole("button", { name: "Home" }), card)).toBe(true);
  expect(following(card, screen.getByRole("region", { name: "Attempt history" }))).toBe(true);
  expect(document.activeElement).toBe(document.body);
  cleanup();
  renderPanel({
    panel: {
      challenge: {
        entryLine: "Fight 1 of 6, Easy",
        entry: { encounterId: "loom", difficulty: "easy" },
        goal: { title: "Survive 30 s", hint: "Stay alive", detail: null, surviveSeconds: 30, health: null },
        next: null,
        runStatus: "failed",
        entryNumber: 1,
        entryCount: 6,
        onOutcome: vi.fn(),
        onNext: vi.fn(),
        onNewRun: vi.fn(),
        onPlaylists: vi.fn(),
      },
    },
  });
  expect(screen.getByText(cardText)).toBeVisible();
});

test("plan V59 step 164.2: a survive result shows the survive clock against the goal, not the elapsed time", () => {
  const challenge = {
    goal: { title: "Survive 60 s", hint: "", detail: null, surviveSeconds: 60, health: null },
    entryLine: "Fight 1 of 1, Easy",
    entry: { encounterId: "loom", difficulty: "easy" },
    next: null,
    runStatus: "failed",
    entryNumber: 1,
    entryCount: 1,
    onOutcome: vi.fn(),
    onNext: vi.fn(),
    onNewRun: vi.fn(),
    onPlaylists: vi.fn(),
  } as unknown as Parameters<typeof ResultsPanel>[0]["challenge"];
  renderPanel({
    elapsedSeconds: 30,
    panel: { challenge },
    extra: { result: { attemptId: 1, rulesVersion: config.rulesVersion, elapsedSeconds: 30, surviveClockSeconds: 50, hitsTaken: 7, outcome: "death" } },
  });
  expect(screen.getByText("Survival time").nextElementSibling).toHaveTextContent("50.00 s of 60 s");
});

test("a fight at another speed is compared with the records of its own speed", () => {
  const version = `${config.rulesVersion}-spd60`;
  renderPanel({
    elapsedSeconds: 50,
    records: [
      { ...record("new", 50), rulesVersion: version },
      { ...record("old", 40), rulesVersion: version },
      record("default-speed", 90),
    ],
    extra: { playerSpeedStat: 60 },
  });
  expect(screen.getByText("New best")).toBeInTheDocument();
});
