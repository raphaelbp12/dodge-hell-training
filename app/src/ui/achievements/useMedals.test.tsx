import { act, renderHook } from "@testing-library/react";
import { beforeEach, expect, test } from "vitest";
import { ENCOUNTER_LIST, encounterConfigOf } from "../../game/config/encounter";
import { ACHIEVEMENTS_STORAGE_KEY } from "../../storage/achievements";
import type { AttemptRecord } from "../../storage/attempts";
import { earnedMedals } from "./medals";
import { useMedals } from "./useMedals";

const attempt: AttemptRecord = {
  id: "r1",
  rulesVersion: encounterConfigOf(ENCOUNTER_LIST[0].id).rulesVersion,
  elapsedSeconds: 10,
  hitsTaken: 9,
  outcome: "death",
};

beforeEach(() => localStorage.clear());

test("medals the saved history already earns are stored without a toast", () => {
  const { result } = renderHook(() => useMedals([attempt]));
  expect(result.current.earned.map(({ id }) => id)).toEqual(["first-attempt"]);
  expect(result.current.toast).toBeNull();
  expect(localStorage.getItem(ACHIEVEMENTS_STORAGE_KEY)).toContain("first-attempt");
});

test("a medal earned during the visit is toasted once and can be dismissed", () => {
  const { result } = renderHook(() => useMedals([]));
  expect(result.current.earned).toEqual([]);
  act(() => result.current.record([attempt]));
  expect(result.current.toast).toBe("first-attempt");
  expect(result.current.earned.map(({ id }) => id)).toEqual(["first-attempt"]);
  act(() => result.current.dismiss());
  expect(result.current.toast).toBeNull();
  // Recording the same history again earns nothing new.
  act(() => result.current.record([attempt]));
  expect(result.current.toast).toBeNull();
});

test("several medals from one attempt each get a toast, in medal order", () => {
  const cleared: AttemptRecord = { ...attempt, id: "r2", outcome: "cleared", hitsTaken: 0, elapsedSeconds: 130 };
  const { result } = renderHook(() => useMedals([]));
  act(() => result.current.record([cleared]));
  const expected = earnedMedals([cleared]);
  expect(expected.length).toBeGreaterThan(1);
  const seen: (string | null)[] = [];
  for (let i = 0; i < expected.length; i++) {
    seen.push(result.current.toast);
    act(() => result.current.dismiss());
  }
  expect(seen).toEqual(expected);
  expect(result.current.toast).toBeNull();
});
