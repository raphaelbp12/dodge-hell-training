import { createHash } from "node:crypto";
import { describe, expect, test } from "vitest";
import difficultiesData from "../data/difficulties.json";
import stored from "./difficulties-fingerprint.json";
import { DIFFICULTIES, DIFFICULTY_IDS, difficultySpecOf, isDefeatEncounter, validateDifficulties } from "./difficulties";
import { ENCOUNTER_CONFIGS } from "./encounter/authored";

const clone = () => structuredClone(difficultiesData) as unknown as {
  difficultiesVersion: number;
  encounters: Record<string, Record<string, Record<string, unknown>>>;
};
const rejects = (mutate: (data: ReturnType<typeof clone>) => void, path: RegExp) => {
  const data = clone();
  mutate(data);
  expect(() => validateDifficulties(data, ENCOUNTER_CONFIGS)).toThrow(path);
};

describe("difficulty file", () => {
  test("the shipped file validates and covers every encounter at every level", () => {
    expect(Object.keys(DIFFICULTIES.encounters).sort()).toEqual(Object.keys(ENCOUNTER_CONFIGS).sort());
    expect(DIFFICULTY_IDS).toEqual(["easy", "normal", "hard"]);
    expect(difficultySpecOf("loom", "hard").fireRateMultiplier).toBe(1.25);
    expect(() => difficultySpecOf("nope", "hard")).toThrow(/nope/);
  });

  test("only the Killer Bee Queen is a defeat encounter", () => {
    const defeat = Object.entries(ENCOUNTER_CONFIGS).filter(([, config]) => isDefeatEncounter(config)).map(([id]) => id);
    expect(defeat).toEqual(["killer-bee-queen"]);
  });

  test("an encounter without an entry is rejected with its path", () => {
    rejects((d) => delete d.encounters.loom, /encounters\.loom/);
  });
  test("an unknown encounter id is rejected with its path", () => {
    rejects((d) => (d.encounters.ghost = d.encounters.loom), /encounters\.ghost/);
  });
  test("a missing or extra level is rejected with its path", () => {
    rejects((d) => delete d.encounters.loom.hard, /encounters\.loom\.hard/);
    rejects((d) => (d.encounters.loom.extreme = d.encounters.loom.hard), /encounters\.loom\.extreme/);
  });
  test.each([0, -1, "2"])("a multiplier of %s is rejected with its path", (bad) => {
    rejects((d) => (d.encounters.loom.hard.damageMultiplier = bad), /encounters\.loom\.hard\.damageMultiplier/);
  });
  test("a non-finite multiplier is rejected", () => {
    const data = clone();
    data.encounters.loom.hard.fireRateMultiplier = Number.POSITIVE_INFINITY;
    expect(() => validateDifficulties(data, ENCOUNTER_CONFIGS)).toThrow(/loom\.hard\.fireRateMultiplier/);
  });
  test.each(["fireRateMultiplier", "damageMultiplier", "healthMultiplier"])("normal %s must equal 1", (key) => {
    rejects((d) => (d.encounters["killer-bee-queen"].normal[key] = 1.1), new RegExp(`killer-bee-queen\\.normal\\.${key}`));
  });
  test("a survive encounter needs a positive finite surviveSeconds at every level", () => {
    rejects((d) => delete d.encounters.loom.easy.surviveSeconds, /loom\.easy\.surviveSeconds/);
    rejects((d) => (d.encounters.miasma.hard.surviveSeconds = 0), /miasma\.hard\.surviveSeconds/);
    rejects((d) => (d.encounters.miasma.hard.surviveSeconds = "60"), /miasma\.hard\.surviveSeconds/);
  });
  test("a defeat encounter must not state surviveSeconds", () => {
    rejects((d) => (d.encounters["killer-bee-queen"].easy.surviveSeconds = 30), /killer-bee-queen\.easy\.surviveSeconds/);
  });
  test.each([0, -1, 1.5, "1"])("difficultiesVersion %s is rejected", (bad) => {
    rejects((d) => ((d as { difficultiesVersion: unknown }).difficultiesVersion = bad), /difficultiesVersion/);
  });
  test("an unknown field is rejected", () => {
    rejects((d) => (d.encounters.loom.easy.speedMultiplier = 1), /loom\.easy\.speedMultiplier/);
  });
});

/** SHA-256 of the file's canonical content; the provenance comment is not gameplay. */
function hashOf(data: unknown): string {
  const canonical = (value: unknown): unknown =>
    Array.isArray(value)
      ? value.map(canonical)
      : typeof value === "object" && value !== null
        ? Object.fromEntries(
            Object.keys(value).filter((key) => key !== "comment").sort().map((key) => [key, canonical((value as Record<string, unknown>)[key])]),
          )
        : value;
  return createHash("sha256").update(JSON.stringify(canonical(data))).digest("hex");
}

/** The failure message, or null when the file and its record agree (plan V22 A12, DC-V54-23). */
function problem(data: { difficultiesVersion: number }, recorded: { difficultiesVersion: number; sha256: string }): string | null {
  const sha256 = hashOf(data);
  const entry = JSON.stringify({ difficultiesVersion: data.difficultiesVersion, sha256 }, null, 2);
  if (recorded.sha256 === sha256 && recorded.difficultiesVersion === data.difficultiesVersion) return null;
  if (recorded.difficultiesVersion === data.difficultiesVersion)
    return `difficulties.json changed without a difficultiesVersion bump. If intended, bump it and update difficulties-fingerprint.json:\n${entry}`;
  return `difficultiesVersion bumped; update difficulties-fingerprint.json:\n${entry}`;
}

describe("difficulties fingerprint", () => {
  test("matches the recorded version and hash", () => {
    const message = problem(difficultiesData, stored);
    expect(message, message ?? "").toBeNull();
  });
  test("a changed value without a version bump fails", () => {
    const data = clone();
    data.encounters.loom.hard.damageMultiplier = 1.3;
    expect(problem(data, stored)).toMatch(/changed without a difficultiesVersion bump/);
  });
  test("a version bump without a refreshed hash fails", () => {
    const data = clone();
    data.difficultiesVersion += 1;
    expect(problem(data, stored)).toMatch(/difficultiesVersion bumped/);
  });
  test("a comment-only change leaves the fingerprint current", () => {
    const data = { ...clone(), comment: "reworded" };
    expect(problem(data, stored)).toBeNull();
  });
});
