import { describe, expect, test } from "vitest";
import { advanceSimulation, createSimulation } from "../simulation/simulation";
import { IDLE_INPUT, STEP_SECONDS } from "../simulation/test-support";
import { DIFFICULTIES, DIFFICULTY_IDS, difficultySpecOf, isDefeatEncounter } from "./difficulties";
import { challengeRulesVersion, playlistRulesVersion, resolveChallengeEntry } from "./challenge-entry";
import { drillRulesVersion } from "./drill";
import { ENCOUNTER_CONFIGS, encounterConfigOf, primaryArchetype } from "./encounter";
import { PLAYLISTS, type Playlist } from "./playlists";

const SEED = 20261212;
const survive = { encounterId: "loom", difficulty: "hard" } as const;
const queen = { encounterId: "killer-bee-queen", difficulty: "normal", drillPhaseIndices: [2] } as const;

describe("resolveChallengeEntry", () => {
  test("a survive entry carries the difficulty's surviveSeconds and no drill", () => {
    const { config, drill } = resolveChallengeEntry(survive);
    expect(config.surviveSeconds).toBe(difficultySpecOf("loom", "hard").surviveSeconds);
    expect(config.surviveSeconds).toBe(60);
    expect(drill).toBeNull();
  });

  test("a defeat entry carries no surviveSeconds", () => {
    expect(resolveChallengeEntry(queen).config.surviveSeconds).toBeUndefined();
    expect("surviveSeconds" in resolveChallengeEntry(queen).config).toBe(false);
  });

  test("the difficulty is applied to the configuration", () => {
    const easy = resolveChallengeEntry({ encounterId: "loom", difficulty: "easy" }).config;
    const baseline = encounterConfigOf("loom");
    const id = Object.keys(baseline.projectiles)[0];
    expect(easy.projectiles[id].damageHp).toBe(Math.round(baseline.projectiles[id].damageHp * 0.75));
  });

  test("a drilled entry returns a one-shot drill of its phase indices", () => {
    expect(resolveChallengeEntry(queen).drill).toEqual({ phaseIndices: [2], loop: false });
  });

  test("identity strings", () => {
    const loom = encounterConfigOf("loom");
    expect(resolveChallengeEntry(survive).config.rulesVersion).toBe(
      `${loom.rulesVersion}-challenge-hard-d${DIFFICULTIES.difficultiesVersion}`,
    );
    const { config, drill } = resolveChallengeEntry(queen);
    const base = encounterConfigOf("killer-bee-queen").rulesVersion;
    expect(config.rulesVersion).toBe(`${base}-challenge-normal-d${DIFFICULTIES.difficultiesVersion}`);
    expect(createSimulation(config, SEED, { drill }).rulesVersion).toBe(
      `${base}-challenge-normal-d${DIFFICULTIES.difficultiesVersion}-drill-p2-once`,
    );
    expect(drillRulesVersion(config.rulesVersion, drill)).toBe(
      createSimulation(config, SEED, { drill }).rulesVersion,
    );
  });

  test("the identity changes with difficultiesVersion", () => {
    expect(challengeRulesVersion("base", "easy", 1)).toBe("base-challenge-easy-d1");
    expect(challengeRulesVersion("base", "easy", 2)).toBe("base-challenge-easy-d2");
  });

  test("the baseline configuration object and identity are untouched", () => {
    const before = encounterConfigOf("loom");
    const version = before.rulesVersion;
    const copy = JSON.stringify(before);
    resolveChallengeEntry(survive);
    expect(encounterConfigOf("loom")).toBe(before);
    expect(before.rulesVersion).toBe(version);
    expect(JSON.stringify(before)).toBe(copy);
    expect(before.surviveSeconds).toBeUndefined();
  });

  test("every entry of every shipped playlist resolves with the right goal, drill and a new identity", () => {
    const baselines = new Set(Object.values(ENCOUNTER_CONFIGS).map((config) => config.rulesVersion));
    for (const playlist of PLAYLISTS)
      for (const entry of playlist.entries) {
        const { config, drill } = resolveChallengeEntry(entry);
        const defeat = isDefeatEncounter(encounterConfigOf(entry.encounterId));
        expect(config.surviveSeconds !== undefined).toBe(!defeat);
        expect(drill?.phaseIndices).toEqual(entry.drillPhaseIndices);
        expect(baselines.has(config.rulesVersion)).toBe(false);
      }
  });

  // On hard the phase's own clock exit and the survive goal fall on the same step: either way it is a clear.
  test.each(DIFFICULTY_IDS)("the Umi Rage drill on %s stays in Rage and clears at its survive time", (difficulty) => {
    const { config, drill } = resolveChallengeEntry({ encounterId: "kitsune-umi", difficulty, drillPhaseIndices: [1] });
    const state = createSimulation(config, SEED, { drill });
    const umi = state.enemies.find((enemy) => enemy.archetypeId === config.primaryArchetypeId)!;
    const steps = Math.round(config.surviveSeconds! / STEP_SECONDS);
    for (let step = 0; step <= steps && state.phase === "playing"; step++) {
      expect(umi.phaseIndex).toBe(1);
      // The player stands still and is hit several times a step; this test is about the clock.
      state.player.healthHp = 1e6;
      advanceSimulation(state, STEP_SECONDS, IDLE_INPUT);
    }
    expect(state.phase).toBe("cleared");
    expect(state.surviveClockTicks * STEP_SECONDS).toBeCloseTo(config.surviveSeconds!, 1);
  });

  test("a normal entry has its own identity but today's values", () => {
    const normal = resolveChallengeEntry({ encounterId: "miasma", difficulty: "normal" }).config;
    const baseline = encounterConfigOf("miasma");
    expect(normal.rulesVersion).not.toBe(baseline.rulesVersion);
    expect({ ...normal, rulesVersion: "", surviveSeconds: undefined }).toEqual({
      ...baseline,
      rulesVersion: "",
      surviveSeconds: undefined,
    });
  });

  test("no combination of encounter and difficulty reuses another's identity", () => {
    const versions = new Set<string>();
    for (const id of Object.keys(DIFFICULTIES.encounters))
      for (const difficulty of DIFFICULTY_IDS)
        versions.add(resolveChallengeEntry({ encounterId: id, difficulty }).config.rulesVersion);
    expect(versions.size).toBe(Object.keys(DIFFICULTIES.encounters).length * DIFFICULTY_IDS.length);
  });
});

describe("playlistRulesVersion", () => {
  test("joins each entry's encounter and the version its attempt runs on, in order", () => {
    const { config, drill } = resolveChallengeEntry(queen);
    const queenVersion = createSimulation(config, SEED, { drill }).rulesVersion;
    const loomVersion = resolveChallengeEntry(survive).config.rulesVersion;
    expect(playlistRulesVersion({ id: "p", displayName: "P", entries: [queen, survive] })).toBe(
      `killer-bee-queen:${queenVersion}|loom:${loomVersion}`,
    );
  });

  test("changes with the order, the difficulty and the drill of any entry", () => {
    const of = (entries: Playlist["entries"]) => playlistRulesVersion({ id: "p", displayName: "P", entries });
    const base = of([queen, survive]);
    expect(of([survive, queen])).not.toBe(base);
    expect(of([queen, { ...survive, difficulty: "easy" }])).not.toBe(base);
    expect(of([{ ...queen, drillPhaseIndices: [1] }, survive])).not.toBe(base);
    expect(of([queen])).not.toBe(base);
  });
});

describe("the Queen entry in the simulation", () => {
  test("ends cleared when phase 3's health segment is drained and never enters phase 4", () => {
    const { config, drill } = resolveChallengeEntry(queen);
    const state = createSimulation(config, SEED, { drill });
    state.debugSettings = { ...state.debugSettings, godMode: true };
    const primaryId = primaryArchetype(config).id;
    const seen = new Set<number>();
    for (let tick = 0; tick < 20_000 && state.phase === "playing"; tick++) {
      const enemy = state.enemies.find((candidate) => candidate.archetypeId === primaryId);
      if (!enemy) break;
      seen.add(enemy.phaseIndex);
      state.player.positionTiles = {
        x: enemy.positionTiles.x - config.player.weapon.lengthTiles / 2,
        y: enemy.positionTiles.y,
      };
      advanceSimulation(state, STEP_SECONDS, { ...IDLE_INPUT, aimRadians: 0 });
    }
    expect(state.phase).toBe("cleared");
    expect([...seen]).toEqual([2]);
  });
});
