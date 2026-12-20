import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, expect, test, vi } from "vitest";
import { ENCOUNTER_LIST, encounterConfigOf } from "../../game/config/encounter";
import { PLAYLISTS, type Playlist } from "../../game/config/playlists";
import type { AnyReplayFile, ChallengeReplayFile, ReplayFile } from "../../game/replay/replay";
import { ReplayLibrary } from "../../storage/replays";
import { downloadReplay } from "../downloadReplay";
import type { HouseReplay } from "./houseReplays";
import { encountersDefaultFirst } from "../home/bossCards";
import { replayNickname } from "./replayNames";
import { ReplaysScreen } from "./ReplaysScreen";

vi.mock("../downloadReplay", () => ({ downloadReplay: vi.fn() }));

const FIRST = ENCOUNTER_LIST[0];

function file(extra: Partial<ReplayFile> = {}): ReplayFile {
  return {
    formatVersion: 1,
    rulesVersion: encounterConfigOf(FIRST.id).rulesVersion,
    encounterId: FIRST.id,
    seed: 7,
    fixedStepSeconds: 0.5,
    durationSteps: 20,
    hitsTaken: 2,
    inputs: [],
    outcome: "death",
    ...extra,
  };
}

/** A run of `cleared` cleared fights, then (unless `complete`) one death. */
function runFile(playlist: Playlist, cleared: number, complete = false): ChallengeReplayFile {
  const fights = Array.from({ length: cleared }, (_, i) => file({ seed: 100 + i, outcome: "cleared", hitsTaken: 0 }));
  if (!complete) fights.push(file({ seed: 200, outcome: "death", hitsTaken: 1 }));
  return { formatVersion: 2, playlistId: playlist.id, rulesVersion: "r", fights };
}

function makeLibrary() {
  let ticks = 0;
  let ids = 0;
  return new ReplayLibrary(
    () => new IDBFactory(),
    () => new Date(Date.UTC(2026, 0, 1) + ticks++ * 86_400_000),
    () => `id${++ids}`,
  );
}

function setup(library = makeLibrary(), houseReplays: readonly HouseReplay[] = []) {
  const onWatch = vi.fn();
  render(<ReplaysScreen library={library} onWatch={onWatch} houseReplays={houseReplays} />);
  return { library, onWatch, user: userEvent.setup() };
}

const section = (name: string) => screen.getByRole("region", { name });

beforeEach(() => vi.mocked(downloadReplay).mockClear());

test("shows the empty state of every section under its heading, with no Back button", async () => {
  setup();
  expect(await screen.findAllByText(/saved here automatically/)).toHaveLength(
    ENCOUNTER_LIST.length + PLAYLISTS.length,
  );
  expect(within(section("Your saved replays")).getByText(/Save replay/)).toBeVisible();
  expect(within(section("Bot runs")).queryAllByRole("listitem")).toHaveLength(0);
  expect(within(section("Selected community runs")).queryAllByRole("listitem")).toHaveLength(0);
  expect(within(section("Selected community runs")).getByText("None selected yet.")).toBeVisible();
  expect(screen.getByRole("heading", { name: "Replays", level: 2 })).toBeVisible();
  // The navbar leaves the page; the page has no way back of its own.
  expect(screen.queryByRole("button", { name: "Back" })).not.toBeInTheDocument();
});

test("best slots follow Home's order, default first, and show the run's facts", async () => {
  const library = makeLibrary();
  const ordered = encountersDefaultFirst();
  const [first, last] = [ordered[0], ordered[ordered.length - 1]];
  await library.offerBest(file({ encounterId: last.id, rulesVersion: encounterConfigOf(last.id).rulesVersion }), "Late One");
  await library.offerBest(
    file({ encounterId: first.id, rulesVersion: encounterConfigOf(first.id).rulesVersion, outcome: "cleared", hitsTaken: 0 }),
    "Early One",
  );
  setup(library);
  await within(section("Your best trainings")).findByText("Cleared");
  const items = within(section("Your best trainings")).getAllByRole("listitem");
  expect(items).toHaveLength(ENCOUNTER_LIST.length);
  expect(items[0]).toHaveTextContent(first.displayName);
  expect(items[0]).toHaveTextContent("Cleared");
  expect(items[0]).toHaveTextContent("10.0 s");
  expect(items[0]).toHaveTextContent("Flawless");
  expect(items[items.length - 1]).toHaveTextContent(last.displayName);
  expect(items[items.length - 1]).toHaveTextContent("Slain");
  expect(screen.queryByText("Early One")).not.toBeInTheDocument();
  expect(items[0]).not.toHaveTextContent("older rules");
});

test("a run on other rules is tagged, a death is not flawless", async () => {
  const library = makeLibrary();
  await library.save(file({ rulesVersion: "ancient", hitsTaken: 0 }), "Old Tape");
  setup(library);
  const card = (await screen.findByRole("button", { name: "Watch Old Tape" })).closest("li")!;
  expect(card).toHaveTextContent("older rules");
  expect(card).toHaveTextContent("Slain");
  expect(card).not.toHaveTextContent("Flawless");
});

test("saved replays are listed newest first", async () => {
  const library = makeLibrary();
  await library.save(file(), "First Saved");
  await library.save(file({ seed: 8 }), "Second Saved");
  setup(library);
  const items = await within(section("Your saved replays")).findAllByRole("listitem");
  expect(items[0]).toHaveTextContent("Second Saved");
  expect(items[1]).toHaveTextContent("First Saved");
});

test("Watch hands the stored file over; Download downloads it", async () => {
  const library = makeLibrary();
  await library.save(file({ seed: 99 }), "Tape");
  const { onWatch, user } = setup(library);
  await user.click(await screen.findByRole("button", { name: "Watch Tape" }));
  await waitFor(() => expect(onWatch).toHaveBeenCalledWith(expect.objectContaining({ seed: 99 })));
  await user.click(screen.getByRole("button", { name: "Download Tape" }));
  await waitFor(() => expect(downloadReplay).toHaveBeenCalledWith(expect.objectContaining({ seed: 99 })));
});

test("Watch on an unreadable entry shows an alert and does not play", async () => {
  const library = makeLibrary();
  await library.save(file(), "Tape");
  const { onWatch, user } = setup(library);
  const button = await screen.findByRole("button", { name: "Watch Tape" });
  vi.spyOn(library, "load").mockResolvedValue(null);
  await user.click(button);
  expect(await screen.findByRole("alert")).toHaveTextContent("could not be read");
  expect(onWatch).not.toHaveBeenCalled();
});

test("an entry of an unknown encounter has no Watch button", async () => {
  const library = makeLibrary();
  await library.save(file({ encounterId: "gone-boss" }), "Orphan");
  setup(library);
  expect(await screen.findByRole("button", { name: "Download Orphan" })).toBeVisible();
  expect(screen.queryByRole("button", { name: "Watch Orphan" })).not.toBeInTheDocument();
  expect(screen.getByText("gone-boss")).toBeVisible();
});

test("rename saves, cancels, and rejects an empty name", async () => {
  const library = makeLibrary();
  await library.save(file(), "Tape");
  const { user } = setup(library);
  await user.click(await screen.findByRole("button", { name: "Rename Tape" }));
  await user.click(screen.getByRole("button", { name: "Cancel rename of Tape" }));
  expect(screen.getByRole("button", { name: "Watch Tape" })).toBeVisible();

  await user.click(screen.getByRole("button", { name: "Rename Tape" }));
  const input = screen.getByLabelText("New name for Tape");
  await user.clear(input);
  await user.keyboard("{Enter}");
  expect(await screen.findByRole("alert")).toHaveTextContent("Give the replay a name");
  expect(screen.getByLabelText("New name for Tape")).toBeVisible();

  await user.type(screen.getByLabelText("New name for Tape"), "Better{Enter}");
  expect(await screen.findByRole("button", { name: "Watch Better" })).toBeVisible();
  expect((await library.list())[0].name).toBe("Better");

  await user.click(screen.getByRole("button", { name: "Rename Better" }));
  await user.keyboard("{Escape}");
  expect(screen.queryByLabelText("New name for Better")).not.toBeInTheDocument();
});

test("delete asks first; cancel keeps the replay, confirm removes it", async () => {
  const library = makeLibrary();
  await library.save(file(), "Tape");
  const { user } = setup(library);
  await user.click(await screen.findByRole("button", { name: "Delete Tape" }));
  expect(screen.getByText("Delete this replay?")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Cancel delete of Tape" }));
  expect(screen.getByRole("button", { name: "Watch Tape" })).toBeVisible();

  await user.click(screen.getByRole("button", { name: "Delete Tape" }));
  await user.click(screen.getByRole("button", { name: "Confirm delete Tape" }));
  await waitFor(() => expect(screen.queryByRole("button", { name: "Watch Tape" })).not.toBeInTheDocument());
  expect(await library.list()).toHaveLength(0);
  expect(screen.getByRole("heading", { name: "Your saved replays" })).toHaveFocus();
});

test("house replays load on mount; a failing one shows its error and no Watch", async () => {
  const good = vi.fn(async () => file({ seed: 5 }));
  const houses: HouseReplay[] = [
    { id: "bot-loom", load: good },
    { id: "broken-one", load: async () => Promise.reject(new RangeError("Invalid replay file: seed")) },
  ];
  const { onWatch, user } = setup(makeLibrary(), houses);
  const bots = section("Bot runs");
  await user.click(await within(bots).findByRole("button", { name: `Watch ${FIRST.displayName}` }));
  expect(onWatch).toHaveBeenCalledWith(expect.objectContaining({ seed: 5 }));
  expect(good).toHaveBeenCalledTimes(1);
  await user.click(within(bots).getByRole("button", { name: `Download ${FIRST.displayName}` }));
  expect(downloadReplay).toHaveBeenCalled();
  const broken = (await screen.findByText("Invalid replay file: seed")).closest("li")!;
  expect(within(broken).getByText("Broken One")).toBeVisible();
  expect(within(broken).queryByRole("button")).not.toBeInTheDocument();
});

test("bundled files split into bot runs and selected community runs by the bot- prefix", async () => {
  const houses: HouseReplay[] = [
    { id: "bot-loom", load: async () => file() },
    { id: "someone-else", load: async () => file({ seed: 6 }) },
  ];
  setup(makeLibrary(), houses);
  const bots = section("Bot runs");
  const community = section("Selected community runs");
  await within(bots).findByRole("button", { name: `Watch ${FIRST.displayName}` });
  await within(community).findByRole("button", { name: `Watch ${FIRST.displayName}` });
  expect(within(bots).getAllByRole("listitem")).toHaveLength(1);
  expect(within(community).getAllByRole("listitem")).toHaveLength(1);
  expect(within(community).queryByText("None selected yet.")).not.toBeInTheDocument();
});

test("a shelf with no files says so; a loading bundled file is titled by its file name", async () => {
  setup(makeLibrary(), [{ id: "bot-loom", load: () => new Promise<AnyReplayFile>(() => undefined) }]);
  expect(within(section("Bot runs")).getByText("Bot Loom")).toBeVisible();
  expect(within(section("Bot runs")).queryByText("None selected yet.")).not.toBeInTheDocument();
  expect(within(section("Selected community runs")).getByText("None selected yet.")).toBeVisible();
});

test("every playlist has a best-challenge slot, empty until a run is stored", async () => {
  setup();
  const items = await within(section("Your best challenges")).findAllByRole("listitem");
  expect(items).toHaveLength(PLAYLISTS.length);
  PLAYLISTS.forEach((playlist, i) => {
    expect(items[i]).toHaveTextContent(playlist.displayName);
    expect(items[i]).toHaveTextContent("The best run of this difficulty is saved here automatically");
  });
});

test("a stored challenge run shows its playlist name and fights cleared, and can be watched and deleted", async () => {
  const [playlist] = PLAYLISTS;
  const library = makeLibrary();
  await library.offerBest(runFile(playlist, 1), playlist.displayName);
  const { onWatch, user } = setup(library);
  const shelf = section("Your best challenges");
  const card = (await within(shelf).findByRole("button", { name: `Watch ${playlist.displayName}` })).closest("li")!;
  expect(card).toHaveTextContent(`1 of ${playlist.entries.length} fights cleared`);
  expect(card).toHaveTextContent("1 hit");
  await user.click(within(card).getByRole("button", { name: `Watch ${playlist.displayName}` }));
  await waitFor(() =>
    expect(onWatch).toHaveBeenCalledWith(
      expect.objectContaining({ formatVersion: 2, playlistId: playlist.id, fights: expect.any(Array) }),
    ),
  );
  await user.click(within(card).getByRole("button", { name: `Delete ${playlist.displayName}` }));
  await user.click(within(card).getByRole("button", { name: `Confirm delete ${playlist.displayName}` }));
  await waitFor(() => expect(screen.queryByRole("button", { name: `Watch ${playlist.displayName}` })).not.toBeInTheDocument());
  expect(await library.list()).toHaveLength(0);
});

test("a completed challenge run says Completed", async () => {
  const [playlist] = PLAYLISTS;
  const library = makeLibrary();
  await library.offerBest(runFile(playlist, playlist.entries.length, true), playlist.displayName);
  setup(library);
  const card = (await within(section("Your best challenges")).findByRole("button", { name: `Watch ${playlist.displayName}` })).closest("li")!;
  expect(card).toHaveTextContent("Completed");
  expect(card).toHaveTextContent("Flawless");
});

test("a saved replay still named by its old seed nickname shows the encounter; a renamed one keeps its name", async () => {
  const library = makeLibrary();
  await library.save(file({ seed: 7 }), replayNickname(7));
  await library.save(file({ seed: 8 }), "Kept Name");
  setup(library);
  const items = await within(section("Your saved replays")).findAllByRole("listitem");
  expect(items[0]).toHaveTextContent("Kept Name");
  expect(items[1]).toHaveTextContent(FIRST.displayName);
  expect(items[1]).not.toHaveTextContent(replayNickname(7));
});

test("a loaded file shows a card that can be watched and saved", async () => {
  const library = makeLibrary();
  const { onWatch, user } = setup(library);
  await user.upload(
    screen.getByLabelText("Load replay file"),
    new File([JSON.stringify(file({ seed: 31 }))], "run.json", { type: "application/json" }),
  );
  await user.click(await screen.findByRole("button", { name: "Watch loaded replay" }));
  expect(onWatch).toHaveBeenCalledWith(expect.objectContaining({ seed: 31 }));
  expect(screen.getByText(`Loaded: ${FIRST.displayName}`)).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Save to my replays" }));
  const items = await within(section("Your saved replays")).findAllByRole("listitem");
  expect(items).toHaveLength(1);
  expect((await library.list())[0].name).toBe(FIRST.displayName);
  expect(screen.getByRole("button", { name: /^Saved as / })).toBeDisabled();
});

test("a loaded run file shows as Loaded: <playlist name> and is saved under that name", async () => {
  const [playlist] = PLAYLISTS;
  const library = makeLibrary();
  const { onWatch, user } = setup(library);
  const run = runFile(playlist, 1);
  await user.upload(
    screen.getByLabelText("Load replay file"),
    new File([JSON.stringify(run)], "run.json", { type: "application/json" }),
  );
  expect(await screen.findByText(`Loaded: ${playlist.displayName}`)).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Watch loaded replay" }));
  expect(onWatch).toHaveBeenCalledWith(expect.objectContaining({ formatVersion: 2, playlistId: playlist.id }));
  await user.click(screen.getByRole("button", { name: "Save to my replays" }));
  await waitFor(async () => expect((await library.list()).map((e) => e.name)).toEqual([playlist.displayName]));
});

test("a double click on Save to my replays saves once", async () => {
  let finish!: (entry: null) => void;
  const library = makeLibrary();
  const save = vi.spyOn(library, "save").mockReturnValue(new Promise((resolve) => (finish = resolve)));
  const { user } = setup(library);
  await user.upload(
    screen.getByLabelText("Load replay file"),
    new File([JSON.stringify(file({ seed: 31 }))], "run.json", { type: "application/json" }),
  );
  const saveButton = await screen.findByRole("button", { name: "Save to my replays" });
  await user.dblClick(saveButton);
  expect(save).toHaveBeenCalledTimes(1);
  expect(saveButton).toBeDisabled();
  await act(async () => finish(null));
  expect(saveButton).toBeEnabled();
});

test("Watch does not call onWatch when the screen closed while the file loaded", async () => {
  let finish!: (loaded: ReplayFile) => void;
  const library = makeLibrary();
  await library.save(file(), "Mine");
  const load = vi.spyOn(library, "load").mockReturnValue(new Promise((resolve) => (finish = resolve)));
  const { onWatch, user } = setup(library);
  await user.click(await screen.findByRole("button", { name: "Watch Mine" }));
  expect(load).toHaveBeenCalledTimes(1);
  cleanup();
  await act(async () => finish(file()));
  expect(onWatch).not.toHaveBeenCalled();
});

test("an invalid file shows the validator's message", async () => {
  const { user } = setup();
  await user.upload(screen.getByLabelText("Load replay file"), new File(["not json"], "x.json", { type: "application/json" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Invalid replay file: not valid JSON");
});

test("the library warning is shown when storage is unavailable", async () => {
  setup(new ReplayLibrary(() => undefined as unknown as IDBFactory));
  expect(await screen.findByRole("status")).not.toBeEmptyDOMElement();
});

test("a replay at another speed of the current rules shows the speed and is not older", async () => {
  const library = makeLibrary();
  const current = encounterConfigOf(FIRST.id).rulesVersion;
  await library.save(file({ playerSpeedStat: 60, rulesVersion: `${current}-spd60` }), "Fast Tape");
  setup(library);
  const card = (await screen.findByRole("button", { name: "Watch Fast Tape" })).closest("li")!;
  expect(card).toHaveTextContent("60 SPD");
  expect(card).not.toHaveTextContent("older rules");
});
