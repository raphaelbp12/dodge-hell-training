import { render } from "@testing-library/react";
import { expect, test } from "vitest";
import { encounterView } from "../../test/encounter-view";
import { PhaseCounter } from "./PhaseCounter";
import { PHASE_COUNTER_SEGMENTS } from "./phaseSegments";

const eclipse = (overrides: Parameters<typeof encounterView>[0] = {}) =>
  encounterView({ phaseIndex: 1, phaseCount: 2, phaseLabel: "Phase 2 - Eclipse", phaseClockSeconds: 60, ...overrides });
const states = (container: HTMLElement) =>
  [...container.querySelectorAll("[data-state]")].map((segment) => segment.getAttribute("data-state"));

test("the counter names the phase, fills its segments and counts the clock seconds left", () => {
  const { container } = render(<PhaseCounter view={eclipse({ phaseProgress: 0.25 })} />);
  const counter = container.firstElementChild!;
  expect(counter).toHaveAttribute("aria-hidden", "true");
  expect(counter).toHaveTextContent("Eclipse");
  expect(counter).toHaveTextContent("Phase 2 of 2");
  expect(counter).toHaveTextContent("45.0 s");
  const all = states(container);
  expect(all).toHaveLength(PHASE_COUNTER_SEGMENTS);
  // Seven and a half segments: seven are done, the eighth is the one being filled.
  expect(all.filter((state) => state === "done")).toHaveLength(7);
  expect(all.indexOf("head")).toBe(7);
  expect(all.filter((state) => state === "ahead")).toHaveLength(PHASE_COUNTER_SEGMENTS - 8);
});

test("a full counter has no segment left to fill", () => {
  const { container } = render(<PhaseCounter view={eclipse({ phaseProgress: 1 })} />);
  expect(states(container).every((state) => state === "done")).toBe(true);
  expect(container).toHaveTextContent("0.0 s");
});

test("the counter shows the clock's multiplier only while the clock is sped", () => {
  const { container, rerender } = render(<PhaseCounter view={eclipse({ surviveClockMultiplier: 2 })} />);
  expect(container).toHaveTextContent("x2");
  expect(container.firstElementChild).toHaveAttribute("data-lit", "true");
  // Training: the zone is lit, but the clock still adds one tick a step.
  rerender(<PhaseCounter view={eclipse({ surviveZone: { chargeFraction: 1, lit: true, clockMultiplier: 2 }, surviveClockMultiplier: 1 })} />);
  expect(container).not.toHaveTextContent("x2");
  expect(container.firstElementChild).not.toHaveAttribute("data-lit");
});

test("a phase that does not end on the clock has no counter", () => {
  const { container } = render(<PhaseCounter view={encounterView({ phaseClockSeconds: null })} />);
  expect(container).toBeEmptyDOMElement();
});
