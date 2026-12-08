import { expect, test } from "vitest";
import encounterData from "../data/encounter.json";
import { validateEncounterData } from "./data";

const withCap = (cap: unknown) => {
  const data = structuredClone(encounterData) as any;
  data.encounters["crystal-worm"].maxConcurrentMinions = cap;
  return () => validateEncounterData(data);
};

test("an encounter may carry its own positive integer minion cap", () => {
  expect(withCap(20)().encounters["crystal-worm"].maxConcurrentMinions).toBe(20);
  expect(validateEncounterData(encounterData).encounters["crystal-worm"].maxConcurrentMinions).toBeUndefined();
});

test.each([0, -1, 1.5])("rejects an override of %s", (cap) => {
  expect(withCap(cap)).toThrow(/maxConcurrentMinions/);
});
