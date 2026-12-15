import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import type { ChallengeSession } from "../challengeSession";
import { challengeGoalOf } from "./goal";
import { RunOutcome } from "./RunOutcome";

const session = (overrides: Partial<ChallengeSession> = {}): ChallengeSession => ({
  entryLine: "Fight 2 of 4, Easy",
  entry: { encounterId: "loom", difficulty: "easy" },
  goal: challengeGoalOf({ encounterId: "loom", difficulty: "easy" }),
  next: { name: "Miasma", goal: "Survive 30 s" },
  runStatus: "entry-cleared",
  entryNumber: 2,
  entryCount: 4,
  onOutcome: vi.fn(),
  onNext: vi.fn(),
  onNewRun: vi.fn(),
  onPlaylists: vi.fn(),
  ...overrides,
});
const buttons = () => screen.getAllByRole("button").map((button) => button.textContent);

test("a cleared fight names the next one with its goal, and leaving is called abandoning", async () => {
  const user = userEvent.setup();
  const challenge = session();
  render(<RunOutcome challenge={challenge} />);
  expect(screen.getByText("Fight 2 of 4")).toBeVisible();
  expect(screen.getByText("Miasma")).toBeVisible();
  expect(screen.getByText("Survive 30 s")).toBeVisible();
  expect(buttons()).toEqual(["Next", "Abandon run"]);
  await user.click(screen.getByRole("button", { name: "Next" }));
  expect(challenge.onNext).toHaveBeenCalledTimes(1);
  await user.click(screen.getByRole("button", { name: "Abandon run" }));
  expect(challenge.onPlaylists).toHaveBeenCalledTimes(1);
});

test("a lost fight says where the run ended and why, and offers a new run", async () => {
  const user = userEvent.setup();
  const challenge = session({ runStatus: "failed" });
  render(<RunOutcome challenge={challenge} />);
  expect(screen.getByText("Run over at fight 2 of 4")).toBeVisible();
  expect(screen.getByText(/A death ends the run/)).toBeVisible();
  expect(screen.queryByText("Miasma")).not.toBeInTheDocument();
  expect(buttons()).toEqual(["New run", "Playlists"]);
  await user.click(screen.getByRole("button", { name: "New run" }));
  expect(challenge.onNewRun).toHaveBeenCalledTimes(1);
});

test("the last fight cleared completes the playlist and only leaves", () => {
  render(<RunOutcome challenge={session({ runStatus: "complete", next: null, entryNumber: 4 })} />);
  expect(screen.getByText("Playlist complete")).toBeVisible();
  expect(buttons()).toEqual(["Playlists"]);
});

test("nothing shows until the run has taken the fight's outcome", () => {
  const { container } = render(<RunOutcome challenge={session({ runStatus: "playing" })} />);
  expect(container).toBeEmptyDOMElement();
});

const pipStates = (container: HTMLElement) =>
  [...container.querySelectorAll("[data-state]")].map((pip) => pip.getAttribute("data-state"));

test("the run line's pips show the fights cleared, and the lost fight when the run ends", () => {
  const cleared = render(<RunOutcome challenge={session()} />);
  expect(pipStates(cleared.container)).toEqual(["done", "done", "ahead", "ahead"]);
  cleared.unmount();
  const failed = render(<RunOutcome challenge={session({ runStatus: "failed" })} />);
  expect(pipStates(failed.container)).toEqual(["done", "lost", "ahead", "ahead"]);
});
