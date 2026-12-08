import { expect, test, vi } from "vitest";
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

test("an encounter with its own cap gets it at runtime while another keeps the shared cap", async () => {
  const shared = encounterData.maxConcurrentMinions;
  vi.resetModules();
  vi.doMock("../data/encounter.json", () => {
    const data = structuredClone(encounterData) as any;
    data.encounters["killer-bee-queen"].maxConcurrentMinions = shared + 1;
    return { default: data };
  });
  try {
    const { encounterConfigOf } = await import("./encounter");
    const { createSimulation } = await import("../simulation/simulation");
    expect(createSimulation(encounterConfigOf("killer-bee-queen"), 1).config.maxConcurrentMinions).toBe(shared + 1);
    expect(createSimulation(encounterConfigOf("crystal-worm"), 1).config.maxConcurrentMinions).toBe(shared);
  } finally {
    vi.doUnmock("../data/encounter.json");
    vi.resetModules();
  }
});
