import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { encounterView } from "../../test/encounter-view";
import type { ChallengeSession } from "../challengeSession";
import { GoalCall, RailGoal, RunPips, SurviveBar } from "./ChallengeHud";
import { challengeGoalOf, healthGoalProgress } from "./goal";

const noop = () => undefined;
const session = (overrides: Partial<ChallengeSession> = {}): ChallengeSession => ({
  entryLine: "Fight 2 of 4, Easy",
  entry: { encounterId: "loom", difficulty: "easy" },
  goal: challengeGoalOf({ encounterId: "loom", difficulty: "easy" }),
  next: null,
  runStatus: "playing",
  entryNumber: 2,
  entryCount: 4,
  onOutcome: noop,
  onNext: noop,
  onNewRun: noop,
  onPlaylists: noop,
  ...overrides,
});
const states = (container: HTMLElement) =>
  [...container.querySelectorAll("[data-state]")].map((pip) => pip.getAttribute("data-state"));

test("pips mark the fights cleared, the one being played and the ones ahead", () => {
  const { container } = render(<RunPips count={4} cleared={1} current={1} />);
  expect(states(container)).toEqual(["done", "current", "ahead", "ahead"]);
});

test("pips mark the fight that ended the run, and a best result has no current fight", () => {
  const lost = render(<RunPips count={3} cleared={1} current={1} lost />);
  expect(states(lost.container)).toEqual(["done", "lost", "ahead"]);
  lost.unmount();
  const best = render(<RunPips count={3} cleared={2} />);
  expect(states(best.container)).toEqual(["done", "done", "ahead"]);
});

test("the rail block of a survive fight counts the goal's time down and never below zero", () => {
  const challenge = session();
  const seconds = challenge.goal.surviveSeconds!;
  const { rerender, container } = render(
    <RailGoal challenge={challenge} view={encounterView({ status: "running", surviveClockSeconds: 4 })} />,
  );
  expect(screen.getByLabelText("Challenge entry")).toHaveTextContent("Fight 2 of 4, Easy");
  expect(screen.getByText(challenge.goal.title)).toBeVisible();
  expect(screen.getByLabelText("Time remaining")).toHaveTextContent(`${(seconds - 4).toFixed(1)} s`);
  expect(states(container)).toEqual(["done", "current", "ahead", "ahead"]);
  rerender(<RailGoal challenge={challenge} view={encounterView({ status: "running", surviveClockSeconds: seconds + 9 })} />);
  expect(screen.getByLabelText("Time remaining")).toHaveTextContent("0.0 s");
});

test("the rail block of a defeat fight shows the boss's health and no clock", () => {
  const challenge = session({
    goal: challengeGoalOf({ encounterId: "killer-bee-queen", difficulty: "easy", drillPhaseIndices: [2] }),
  });
  render(<RailGoal challenge={challenge} view={encounterView({ status: "running", bossHealthFraction: 0.66 })} />);
  expect(screen.getByText(challenge.goal.title)).toBeVisible();
  expect(screen.getByText("Boss at 66%")).toBeVisible();
  expect(screen.queryByLabelText("Time remaining")).not.toBeInTheDocument();
});

test("the how-to line shows before the fight and on pause, not while bullets fly", () => {
  const challenge = session();
  const { rerender } = render(<RailGoal challenge={challenge} view={encounterView({ status: "countdown" })} />);
  // In the page: the narrow band's own styles hide it, the rail's show it.
  expect(screen.getByText(challenge.goal.hint)).toBeInTheDocument();
  rerender(<RailGoal challenge={challenge} view={encounterView({ status: "running" })} />);
  expect(screen.queryByText(challenge.goal.hint)).not.toBeInTheDocument();
  rerender(<RailGoal challenge={challenge} view={encounterView({ status: "paused" })} />);
  expect(screen.getByText(challenge.goal.hint)).toBeInTheDocument();
});

test("a cleared or lost fight moves the rail pips with the run", () => {
  const cleared = render(
    <RailGoal challenge={session({ runStatus: "entry-cleared" })} view={encounterView({ status: "ended" })} />,
  );
  expect(states(cleared.container)).toEqual(["done", "done", "ahead", "ahead"]);
  cleared.unmount();
  const failed = render(
    <RailGoal challenge={session({ runStatus: "failed" })} view={encounterView({ status: "ended" })} />,
  );
  expect(states(failed.container)).toEqual(["done", "lost", "ahead", "ahead"]);
});

test("the survive bar over the playfield is decorative and drains with the time left", () => {
  const { container } = render(
    <SurviveBar displayName="Loom" surviveSeconds={40} view={encounterView({ status: "running", surviveClockSeconds: 10 })} />,
  );
  const bar = container.firstElementChild!;
  expect(bar).toHaveAttribute("aria-hidden", "true");
  expect(bar).toHaveTextContent("Loom");
  expect(bar).toHaveTextContent("30.0 s");
  expect(bar.querySelector<HTMLElement>("[style]")!.style.width).toBe("75%");
});

const trackWidth = (container: HTMLElement) =>
  parseFloat(container.querySelector<HTMLElement>("[aria-hidden] > span[style]")!.style.width);

test("the rail track of a survive fight drains with the time left", () => {
  const challenge = session();
  const seconds = challenge.goal.surviveSeconds!;
  const { container } = render(
    <RailGoal challenge={challenge} view={encounterView({ status: "running", surviveClockSeconds: seconds / 4 })} />,
  );
  expect(trackWidth(container)).toBeCloseTo(75);
});

test("the rail track of a defeat fight fills as the boss is cut toward the goal", () => {
  const challenge = session({
    goal: challengeGoalOf({ encounterId: "killer-bee-queen", difficulty: "easy", drillPhaseIndices: [2] }),
  });
  const { from, to } = challenge.goal.health!;
  const halfway = (from + to) / 2;
  const { container } = render(
    <RailGoal challenge={challenge} view={encounterView({ status: "running", bossHealthFraction: halfway })} />,
  );
  expect(trackWidth(container)).toBeCloseTo(healthGoalProgress(challenge.goal.health!, halfway) * 100);
  expect(trackWidth(container)).toBeCloseTo(50);
});

test("a defeat fight shows no boss health until the boss's health is known", () => {
  const challenge = session({ goal: challengeGoalOf({ encounterId: "killer-bee-queen", difficulty: "easy" }) });
  render(<RailGoal challenge={challenge} view={encounterView({ status: "running", bossHealthFraction: null })} />);
  expect(screen.queryByText(/^Boss at/)).not.toBeInTheDocument();
});

test("a survive fight shows no boss health even when the view reports one", () => {
  render(<RailGoal challenge={session()} view={encounterView({ status: "running", bossHealthFraction: 0.5 })} />);
  expect(screen.queryByText(/^Boss at/)).not.toBeInTheDocument();
});

test("a completed playlist marks every fight so far as cleared on the rail", () => {
  const { container } = render(
    <RailGoal
      challenge={session({ runStatus: "complete", entryNumber: 4 })}
      view={encounterView({ status: "ended" })}
    />,
  );
  expect(states(container)).toEqual(["done", "done", "done", "done"]);
});

test("the goal call states the goal and how to meet it", () => {
  const goal = challengeGoalOf({ encounterId: "loom", difficulty: "easy" });
  render(<GoalCall goal={goal} />);
  expect(screen.getByText("Goal")).toBeVisible();
  expect(screen.getByText(goal.title)).toBeVisible();
  expect(screen.getByText(goal.hint)).toBeVisible();
});

test("the survive bar shows x2 only while the zone is lit", () => {
  const view = (lit: boolean) => encounterView({ status: "running", surviveClockSeconds: 4, surviveZone: { chargeFraction: 1, lit, clockMultiplier: lit ? 2 : null } });
  const { container, rerender } = render(<SurviveBar displayName="Orrery" surviveSeconds={60} view={view(true)} />);
  expect(container).toHaveTextContent("x2");
  rerender(<SurviveBar displayName="Orrery" surviveSeconds={60} view={view(false)} />);
  expect(container).not.toHaveTextContent("x2");
  rerender(<SurviveBar displayName="Orrery" surviveSeconds={60} view={encounterView({ status: "running", surviveZone: null })} />);
  expect(container).not.toHaveTextContent("x2");
});

test("plan V59 step 164.2: the remaining time follows the survive clock and x2 shows only while the zone is lit", () => {
  const challenge = session();
  const seconds = challenge.goal.surviveSeconds!;
  const { rerender } = render(
    <RailGoal
      challenge={challenge}
      view={encounterView({ status: "running", elapsedSeconds: 4, surviveClockSeconds: 10, surviveZone: { chargeFraction: 1, lit: true, clockMultiplier: 2 } })}
    />,
  );
  expect(screen.getByLabelText("Time remaining")).toHaveTextContent(`${(seconds - 10).toFixed(1)} s`);
  expect(screen.getByLabelText("Time remaining")).toHaveTextContent("x2");
  rerender(
    <RailGoal
      challenge={challenge}
      view={encounterView({ status: "running", elapsedSeconds: 4, surviveClockSeconds: 4, surviveZone: { chargeFraction: 0.5, lit: false, clockMultiplier: null } })}
    />,
  );
  expect(screen.getByLabelText("Time remaining")).toHaveTextContent(`${(seconds - 4).toFixed(1)} s`);
  expect(screen.getByLabelText("Time remaining")).not.toHaveTextContent("x2");
});

test("the survive bar prints the zone's real multiplier, also while only the outer ring works", () => {
  const view = (clockMultiplier: number) =>
    encounterView({ status: "running", surviveClockSeconds: 4, surviveZone: { chargeFraction: 0, lit: false, clockMultiplier } });
  const { container, rerender } = render(<SurviveBar displayName="Umi" surviveSeconds={60} view={view(5 / 3)} />);
  expect(container).toHaveTextContent("x1.67");
  rerender(<SurviveBar displayName="Umi" surviveSeconds={60} view={view(10 / 9)} />);
  expect(container).toHaveTextContent("x1.11");
  const rail = render(<RailGoal challenge={session()} view={view(5 / 3)} />);
  expect(rail.container).toHaveTextContent("x1.67");
});
