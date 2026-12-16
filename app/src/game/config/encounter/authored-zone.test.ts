import { beforeEach, expect, test, vi } from "vitest";
import encounterData from "../../data/encounter.json";

// The configs are built when `authored.ts` loads, which a mutation run counts as no test's coverage.
// Loading the module inside each test puts the building function (`buildStaticEncounterConfig`) under it.
beforeEach(() => vi.resetModules());
const load = async () => (await import("./authored")).encounterConfigOf;

test("an encounter without a zone has no surviveZone key at all", async () => {
  const encounterConfigOf = await load();
  expect(encounterConfigOf("loom")).not.toHaveProperty("surviveZone");
});

test("an encounter without a zone or permanent conditions has no key beyond the others'", async () => {
  const encounterConfigOf = await load();
  const optional = ["surviveZone", "permanentConditions", "surviveSeconds"];
  expect(Object.keys(encounterConfigOf("loom")).sort()).toEqual(
    Object.keys(encounterConfigOf("orrery")).filter((key) => !optional.includes(key)).sort(),
  );
});

test("Orrery's surviveZone equals the data exactly", async () => {
  const encounterConfigOf = await load();
  expect(encounterConfigOf("orrery").surviveZone).toEqual(encounterData.encounters.orrery.surviveZone);
});

test("a shot that can hit may not keep a fixed sprite, since its hitbox turns with its heading", async () => {
  const appearances = structuredClone((await import("../../data/projectile-appearances.json")).default);
  Object.assign(appearances.appearances["umi-fourway"], { rotatesWithHeading: false });
  vi.doMock("../../data/projectile-appearances.json", () => ({ default: appearances }));
  await expect(import("./authored")).rejects.toThrow(/umi-fourway can hit/);
  vi.doUnmock("../../data/projectile-appearances.json");
});
