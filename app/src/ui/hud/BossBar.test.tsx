import { render } from "@testing-library/react";
import { expect, test } from "vitest";
import { encounterView } from "../../test/encounter-view";
import type { LadderPhase } from "../PhaseLadder";
import { BossBar } from "./BossBar";

const phases = [
  { index: 0, label: "Phase 1 - A", telegraphColor: "amber" },
  { index: 1, label: "Phase 2 - B", telegraphColor: "red" },
] as LadderPhase[];

test("draws the health fill, the phase notch and lights the current pip", () => {
  const { container } = render(
    <BossBar
      view={encounterView({ bossHealthFraction: 0.6, phaseEndsAtFraction: 0.5, phaseIndex: 1 })}
      displayName="Queen"
      phases={phases}
    />,
  );
  const root = container.firstElementChild!;
  expect(root).toHaveAttribute("aria-hidden", "true");
  expect(container.querySelector('[class*="fill"]')).toHaveStyle({ width: "60%" });
  expect(container.querySelector('[class*="notch"]')).toHaveStyle({ left: "50%" });
  expect(container.querySelector('[data-state="current"]')).toBe(
    container.querySelectorAll('[class*="pip"]')[2],
  );
});

test("an encounter without boss health shows only the name and phase", () => {
  const { container } = render(
    <BossBar view={encounterView()} displayName="Worm" phases={phases.slice(0, 1)} />,
  );
  expect(container.querySelector('[class*="track"]')).toBeNull();
  expect(container.querySelector('[data-text="Worm"]')).not.toBeNull();
  expect(container.querySelector('[data-text="Phase 1"]')).not.toBeNull();
});
