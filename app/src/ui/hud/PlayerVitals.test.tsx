import { render } from "@testing-library/react";
import { expect, test } from "vitest";
import { PALADIN_STATS } from "../../game/config/stats";
import { encounterView } from "../../test/encounter-view";
import { PlayerVitals } from "./PlayerVitals";

const streakText = (container: HTMLElement) =>
  container.querySelector('[class*="streak"]')!.getAttribute("data-text");

test("settles on sample times whose streak floats do not add back up", () => {
  // 3/60 + (11/60 - 3/60) !== 11/60: this once re-rendered without end.
  const { container, rerender } = render(
    <PlayerVitals view={encounterView({ elapsedSeconds: 3 / 60, hitsTaken: 1 })} />,
  );
  rerender(<PlayerVitals view={encounterView({ elapsedSeconds: 11 / 60, hitsTaken: 1 })} />);
  expect(streakText(container)).toBe("Untouched 0.1 s");
});

test("shows health, marks low health and counts the no-hit streak", () => {
  const max = PALADIN_STATS.healthHp;
  const { container, rerender } = render(
    <PlayerVitals view={encounterView({ elapsedSeconds: 4, healthHp: max })} />,
  );
  expect(streakText(container)).toBe("Untouched 4.0 s");
  rerender(
    <PlayerVitals view={encounterView({ elapsedSeconds: 6, hitsTaken: 1, healthHp: max * 0.2 })} />,
  );
  expect(streakText(container)).toBe("Untouched 0.0 s");
  expect(container.querySelector('[class*="streak"]')).toHaveAttribute("data-best", "Best 6.0 s");
  expect(container.querySelector("[data-low]")).not.toBeNull();
  expect(container.querySelector('[class*="flash"]')).not.toBeNull();
});

test("a replay seeking back drops the best of the timeline it left; live play keeps it", () => {
  const best = (container: HTMLElement) =>
    container.querySelector('[class*="streak"]')!.getAttribute("data-best");
  for (const [replay, expected] of [[true, "Best 0.6 s"], [false, "Best 5.5 s"]] as const) {
    const { container, rerender } = render(
      <PlayerVitals replay={replay} view={encounterView({ elapsedSeconds: 5.5 })} />,
    );
    rerender(<PlayerVitals replay={replay} view={encounterView({ elapsedSeconds: 0.6 })} />);
    expect(best(container)).toBe(expected);
  }
});
