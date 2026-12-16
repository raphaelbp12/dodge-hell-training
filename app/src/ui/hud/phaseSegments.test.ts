import { expect, test } from "vitest";
import { PHASE_COUNTER_SEGMENTS, filledSegments, phaseNameOf } from "./phaseSegments";

test("a phase's name is its label without the number", () => {
  expect(phaseNameOf("Phase 2 - Eclipse")).toBe("Eclipse");
  expect(phaseNameOf("Phase 3 - Pond Barrage")).toBe("Pond Barrage");
  expect(phaseNameOf("Phase 1")).toBe("Phase 1");
});

test("whole segments fill with progress and the last one fills only at the end", () => {
  expect(filledSegments(0)).toBe(0);
  expect(filledSegments(1 / PHASE_COUNTER_SEGMENTS - 0.001)).toBe(0);
  expect(filledSegments(1 / PHASE_COUNTER_SEGMENTS)).toBe(1);
  expect(filledSegments(0.5)).toBe(PHASE_COUNTER_SEGMENTS / 2);
  expect(filledSegments(0.999)).toBe(PHASE_COUNTER_SEGMENTS - 1);
  expect(filledSegments(1)).toBe(PHASE_COUNTER_SEGMENTS);
  // Twenty-nine thirtieths is not exact in floating point; the segment still counts.
  expect(filledSegments(29 / 30)).toBe(29);
});

test("progress outside 0 to 1 is clamped", () => {
  expect(filledSegments(-0.5)).toBe(0);
  expect(filledSegments(1.5)).toBe(PHASE_COUNTER_SEGMENTS);
});
