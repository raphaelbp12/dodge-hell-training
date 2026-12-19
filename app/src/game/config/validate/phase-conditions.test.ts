import { expect, test } from "vitest";
import { AUTHORED_MONSTER_FILES, AUTHORED_PROJECTILES } from "../data";
import { ENCOUNTER_CONFIG, validateEncounterConfig, type EncounterConfig } from "../encounter";
import { archetypeFromAuthored } from "../encounter/authored";
import { validateArchetypes } from "./monster";

// Plan V61 step 176.1 (DC-V61-11): a phase's `playerConditions`, checked like `permanentConditions`.
type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
function authoredCore(edit: (phases: Json[]) => void) {
  const files = structuredClone(AUTHORED_MONSTER_FILES) as Json;
  const phases = files["orrery-core"].phases as Json[];
  // Two plain phases at the same health fraction: only a scripted exit on the first makes that legal.
  phases.splice(0, phases.length, { ...phases[0], id: "a" }, { ...phases[0], id: "b", spawns: null });
  delete phases[0].exitAfterClockSeconds;
  delete phases[1].exitAfterClockSeconds;
  phases[0].exitAfterClockSeconds = 90;
  edit(phases);
  return () => validateArchetypes({ archetypes: files }, new Set(Object.keys(AUTHORED_PROJECTILES)), 9999);
}

const REJECTED = [
  ["an unknown key", ["stunned"]],
  ["a duplicate key", ["sick", "sick"]],
  ["bleeding, which needs authored tick damage", ["bleeding"]],
  ["a non-array", "sick"],
  ["a non-string entry", [1]],
] as const;

test.each(REJECTED)("authored data rejects %s in playerConditions", (_name, keys) => {
  expect(authoredCore((phases) => void (phases[0].playerConditions = keys))).toThrow(/playerConditions/);
});

test.each([[["sick"]], [["sick", "silenced"]]])("authored data reads playerConditions %j, and the runtime keeps it only where authored", (keys) => {
  const read = authoredCore((phases) => void (phases[0].playerConditions = keys))();
  expect(read["orrery-core"].phases[0].playerConditions).toEqual(keys);
  expect("playerConditions" in read["orrery-core"].phases[1]).toBe(false);
  const runtime = archetypeFromAuthored(read["orrery-core"]);
  expect(runtime.phases[0].playerConditions).toEqual(keys);
  expect("playerConditions" in runtime.phases[1]).toBe(false);
});

const primary = ENCOUNTER_CONFIG.archetypes[ENCOUNTER_CONFIG.primaryArchetypeId];
const withConditions = (value: unknown): EncounterConfig => ({
  ...ENCOUNTER_CONFIG,
  archetypes: {
    ...ENCOUNTER_CONFIG.archetypes,
    [primary.id]: { ...primary, phases: [{ ...primary.phases[0], playerConditions: value as never }, ...primary.phases.slice(1)] },
  },
});

test.each(REJECTED)("the runtime validator rejects %s in playerConditions", (_name, keys) => {
  expect(() => validateEncounterConfig(withConditions(keys))).toThrow(/playerConditions/);
});

test.each([[["sick"]], [["sick", "silenced"]]])("the runtime validator accepts playerConditions %j", (keys) => {
  expect(() => validateEncounterConfig(withConditions(keys))).not.toThrow();
});

// Gap E19 of docs/exalted-sanctum/engine-gaps.md.
test("authored data reads restSeconds, and the runtime keeps it only where authored", () => {
  const read = authoredCore((phases) => void (phases[0].restSeconds = 5.4))()["orrery-core"];
  const runtime = archetypeFromAuthored(read);
  for (const { phases } of [read, runtime]) {
    expect(phases[0].restSeconds).toBe(5.4);
    expect("restSeconds" in phases[1]).toBe(false);
  }
});

test("authored data rejects a rest of no length, and one on the last phase", () => {
  for (const value of [0, -1, "5"])
    expect(authoredCore((phases) => void (phases[0].restSeconds = value))).toThrow(/phases\[0\]\.restSeconds/);
  expect(authoredCore((phases) => void (phases[1].restSeconds = 1))).toThrow(/phases\[1\]\.restSeconds must be absent on the last phase/);
});
