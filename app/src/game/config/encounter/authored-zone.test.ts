import { expect, test } from "vitest";
import encounterData from "../../data/encounter.json";
import { encounterConfigOf } from "./authored";

test("an encounter without a zone has no surviveZone key at all", () => {
  expect("surviveZone" in encounterConfigOf("loom")).toBe(false);
});

test("Orrery's surviveZone is exactly the data's five fields", () => {
  const zone = encounterConfigOf("orrery").surviveZone;
  expect(zone).toEqual(encounterData.encounters.orrery.surviveZone);
  expect(Object.keys(zone!).sort()).toEqual(["archetype", "chargeSeconds", "clockMultiplier", "maxChargeSeconds", "radiusTiles"]);
});
