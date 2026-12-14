import { render } from "@testing-library/react";
import { expect, test } from "vitest";
import { PALADIN_STATS } from "../../game/config/stats";
import type { PlaybackView } from "../../game/replay/playback";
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

test("a replay shows the streak of the shown step, whatever was shown before", () => {
  const playback = (step: number): PlaybackView => ({
    step,
    totalSteps: 600,
    scannedSteps: 600,
    fixedStepSeconds: 0.1,
    marks: [{ kind: "hit", step: 300, damageHp: 10 }],
    speed: 1,
    atEnd: false,
    verified: true,
  });
  const shown = (step: number) => <PlayerVitals view={encounterView({ playback: playback(step) })} />;
  const best = (container: HTMLElement) =>
    container.querySelector('[class*="streak"]')!.getAttribute("data-best");
  const { container, rerender } = render(shown(500));
  rerender(shown(100));
  expect(streakText(container)).toBe("Untouched 10.0 s");
  expect(best(container)).toBe("Best 10.0 s");
  rerender(shown(500));
  expect(streakText(container)).toBe("Untouched 19.9 s");
  expect(best(container)).toBe("Best 30.1 s");
});
