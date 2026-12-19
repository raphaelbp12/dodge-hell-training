import { expect, test } from "vitest";
import { difficultySpecOf } from "../../game/config/difficulties";
import { ENCOUNTER_LIST, encounterConfigOf, primaryArchetype } from "../../game/config/encounter";
import { PLAYLISTS } from "../../game/config/playlists";
import {
  challengeGoalOf,
  difficultyLines,
  encounterName,
  healthGoalCaption,
  healthGoalProgress,
  playlistDifficultyLines,
} from "./goal";

const queenPhases = primaryArchetype(encounterConfigOf("killer-bee-queen")).phases;

test("a survive entry's goal is its survive time, read from the difficulty data", () => {
  const seconds = difficultySpecOf("crystal-worm", "hard").surviveSeconds!;
  const goal = challengeGoalOf({ encounterId: "crystal-worm", difficulty: "hard" });
  expect(goal).toMatchObject({ title: `Survive ${seconds} s`, surviveSeconds: seconds, health: null, detail: null });
});

test("a whole defeat entry asks for the boss's death", () => {
  expect(challengeGoalOf({ encounterId: "killer-bee-queen", difficulty: "easy" })).toMatchObject({
    title: "Defeat the boss",
    surviveSeconds: null,
    health: { from: 1, to: 0 },
  });
});

test("a drilled entry asks for the health at which its last phase ends, and names the phase", () => {
  const goal = challengeGoalOf({ encounterId: "killer-bee-queen", difficulty: "easy", drillPhaseIndices: [2] });
  const to = queenPhases[3].enterAtHpFraction;
  expect(goal.title).toBe(`Cut the boss to ${Math.ceil(to * 100)}% health`);
  expect(goal.health).toEqual({ from: queenPhases[2].enterAtHpFraction, to });
  expect(goal.detail).toMatch(/^Phase 3 - /);
  expect(goal.hint).toContain("sword");
});

test("a drilled survive entry keeps its survive time and names the phase", () => {
  const goal = challengeGoalOf({ encounterId: "kitsune-umi", difficulty: "easy", drillPhaseIndices: [2] });
  const seconds = difficultySpecOf("kitsune-umi", "easy").surviveSeconds;
  expect(goal).toMatchObject({ title: `Survive ${seconds} s`, health: null, detail: "Phase 3 - Rage" });
});

test("drilling the final phase asks for the boss's death, from that phase's health", () => {
  const last = queenPhases.length - 1;
  const goal = challengeGoalOf({ encounterId: "killer-bee-queen", difficulty: "easy", drillPhaseIndices: [last] });
  expect(goal.title).toBe("Defeat the boss");
  expect(goal.health).toEqual({ from: queenPhases[last].enterAtHpFraction, to: 0 });
});

test("every shipped entry has a goal", () => {
  for (const playlist of PLAYLISTS)
    for (const entry of playlist.entries) expect(challengeGoalOf(entry).title).not.toBe("");
});

test("health progress runs from the starting health to the goal and stays inside 0 to 1", () => {
  const health = { from: 0.75, to: 0.6 };
  expect(healthGoalProgress(health, 0.75)).toBe(0);
  expect(healthGoalProgress(health, 0.675)).toBeCloseTo(0.5);
  expect(healthGoalProgress(health, 0.6)).toBe(1);
  expect(healthGoalProgress(health, 0.5)).toBe(1);
  expect(healthGoalProgress(health, 0.9)).toBe(0);
});

test("the health caption sets the goal against the boss's health now", () => {
  const drilled = challengeGoalOf({ encounterId: "killer-bee-queen", difficulty: "easy", drillPhaseIndices: [2] });
  const to = Math.ceil(queenPhases[3].enterAtHpFraction * 100);
  expect(healthGoalCaption(drilled, 0.7)).toEqual({ label: `Cut to ${to}%`, value: "70%" });
  expect(healthGoalCaption(challengeGoalOf({ encounterId: "killer-bee-queen", difficulty: "easy" }), 0.2)).toEqual({
    label: "Defeat the boss",
    value: "20%",
  });
  expect(healthGoalCaption(drilled, null)).toBeNull();
  expect(healthGoalCaption(challengeGoalOf({ encounterId: "loom", difficulty: "easy" }), 0.5)).toBeNull();
});

test("difficulty lines are always three, and say what changes and in which direction", () => {
  expect(difficultyLines({ fireRateMultiplier: 0.75, damageMultiplier: 1.5, healthMultiplier: 1 })).toEqual([
    "Enemies fire 25% less often",
    "Hits deal 50% more damage",
    "Standard enemy health",
  ]);
  expect(difficultyLines({ fireRateMultiplier: 1, damageMultiplier: 1, healthMultiplier: 1.25 })).toEqual([
    "Standard fire rate",
    "Standard hit damage",
    "Enemies have 25% more health",
  ]);
});

test("a playlist's lines add the survive time its survive fights share", () => {
  const [easy] = PLAYLISTS;
  const spec = difficultySpecOf("celestial", easy.entries[0].difficulty);
  expect(playlistDifficultyLines(easy)).toEqual([
    ...difficultyLines(spec),
    `Survive fights last ${spec.surviveSeconds} s`,
  ]);
});

test("a playlist whose entries change the fight differently has no single set of lines", () => {
  const [easy] = PLAYLISTS;
  const mixed = { ...easy, entries: [easy.entries[0], { ...easy.entries[1], difficulty: "hard" as const }] };
  expect(playlistDifficultyLines(mixed)).toBeNull();
});

test("a playlist of defeat fights has difficulty lines but no survive time", () => {
  const [easy] = PLAYLISTS;
  const queen = { encounterId: "killer-bee-queen", difficulty: "easy" as const };
  expect(playlistDifficultyLines({ ...easy, entries: [queen, queen] })).toEqual(
    difficultyLines(difficultySpecOf("killer-bee-queen", "easy")),
  );
});

test("an encounter is named by its display name, and an unknown id is shown as it is", () => {
  const { id, displayName } = ENCOUNTER_LIST[0];
  expect(encounterName(id)).toBe(displayName);
  expect(encounterName("no-such-encounter")).toBe("no-such-encounter");
});
