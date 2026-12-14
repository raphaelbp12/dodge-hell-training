import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "vitest";
import { resolveChallengeEntry } from "../config/challenge-entry";
import { ENCOUNTER_CONFIGS } from "../config/encounter";
import { PLAYLISTS } from "../config/playlists";
import { ReplayPlayer } from "../replay/replay";
import { advanceSimulation, createSimulation } from "../simulation/simulation";
import { runBot, type BotOptions } from "./bot";
import { recordReplay } from "./play";
import { DEFAULT_FIELD_OPTIONS, fieldStrategy } from "./strategy";
import { botOptionsFor } from "./profiles";

/**
 * The tuning bench, not a gate: it prints one line per level and asserts
 * nothing. Run it with BOT_LAB=1; narrow it with BOT_PLAYLIST, BOT_ENCOUNTER,
 * BOT_SEEDS (a count), BOT_DRILL (a phase index), BOT_OPTIONS and BOT_FIELD (JSON overrides of the bot and field options).
 * BOT_REPLAY_DIR=<folder> instead writes one replay per shipped encounter, for the app's "Load replay".
 */
const env = process.env;
const seeds = Number(env.BOT_SEEDS ?? 1);
/** BOT_DRILL=<phase index> drills that one phase of the primary enemy instead of the entry's own drill or the full fight. */
const drillPhaseIndices = env.BOT_DRILL ? [Number(env.BOT_DRILL)] : undefined;
/** BOT_FIELD forces the generic field strategy with those overrides; otherwise the encounter's own strategy plays. */
const optionsFor = (encounterId: string): BotOptions => ({
  ...botOptionsFor(encounterId),
  ...(env.BOT_FIELD && { strategy: fieldStrategy({ ...DEFAULT_FIELD_OPTIONS, ...JSON.parse(env.BOT_FIELD) }) }),
  ...JSON.parse(env.BOT_OPTIONS ?? "{}"),
});

test.skipIf(!env.BOT_LAB)("bot lab", { timeout: 3_600_000 }, () => {
  for (const playlist of PLAYLISTS) {
    if (env.BOT_PLAYLIST && env.BOT_PLAYLIST !== playlist.id) continue;
    for (const entry of playlist.entries) {
      if (env.BOT_ENCOUNTER && env.BOT_ENCOUNTER !== entry.encounterId) continue;
      for (let seed = 1; seed <= seeds; seed++) {
        const { config, drill } = resolveChallengeEntry({ ...entry, ...(drillPhaseIndices && { drillPhaseIndices }) });
        const state = createSimulation(config, seed, { drill });
        const started = performance.now();
        const run = runBot(state, Number(env.BOT_MAX_SECONDS ?? 300), optionsFor(entry.encounterId));
        const wallSeconds = (performance.now() - started) / 1000;
        console.log(
          `${playlist.id} ${entry.encounterId} seed=${seed} ${run.outcome} t=${run.elapsedSeconds.toFixed(1)}s hits=${run.hitsTaken} (touch=${run.hits.filter((hit) => hit.shardId < 0).length} honey=${run.hits.filter((hit) => hit.shardId === 0).length}) hp=${run.healthHp.toFixed(0)} replans=${run.bot.replans} verify=${run.bot.cleanVerifications}/${run.bot.verifications} trapped=${run.bot.trapped} mismatched=${run.bot.mismatched} wall=${wallSeconds.toFixed(1)}s`,
        );
      }
    }
  }
  // BOT_PLAYLIST=baseline: each shipped encounter as the Home screen starts it (no difficulty, no drill, no survive timer).
  if (env.BOT_PLAYLIST !== "baseline") return;
  for (const encounterId of Object.keys(ENCOUNTER_CONFIGS)) {
    if (env.BOT_ENCOUNTER && env.BOT_ENCOUNTER !== encounterId) continue;
    for (let seed = 1; seed <= seeds; seed++) {
      const state = createSimulation(
        ENCOUNTER_CONFIGS[encounterId],
        seed,
        drillPhaseIndices ? { drill: { phaseIndices: drillPhaseIndices, loop: false } } : {},
      );
      const started = performance.now();
      const run = runBot(state, Number(env.BOT_MAX_SECONDS ?? 120), optionsFor(encounterId));
      const primary = state.enemies.find((enemy) => enemy.archetypeId === state.config.primaryArchetypeId);
      console.log(
        `baseline ${encounterId} seed=${seed} ${run.outcome} t=${run.elapsedSeconds.toFixed(1)}s hits=${run.hitsTaken} (${run.hits.map((hit) => `${hit.tick}:${hit.shardId < 0 ? "touch" : hit.shardId === 0 ? "honey" : hit.damageHp.toFixed(0)}`).join(" ")}) hp=${run.healthHp.toFixed(0)} bossPhase=${primary?.phaseIndex} bossHp=${primary?.healthHp?.toFixed(0)} replans=${run.bot.replans} wall=${((performance.now() - started) / 1000).toFixed(1)}s`,
      );
    }
  }
});

test.skipIf(!env.BOT_REPLAY_DIR)("bot replays", { timeout: 3_600_000 }, () => {
  const directory = env.BOT_REPLAY_DIR!;
  mkdirSync(directory, { recursive: true });
  // BOT_UNTIL_PHASE=<phase index>: the recording ends when the primary enemy enters that phase.
  const untilPhase = env.BOT_UNTIL_PHASE ? Number(env.BOT_UNTIL_PHASE) : Infinity;
  for (const encounterId of Object.keys(ENCOUNTER_CONFIGS)) {
    if (env.BOT_ENCOUNTER && env.BOT_ENCOUNTER !== encounterId) continue;
    const file = recordReplay(encounterId, 1, Number(env.BOT_MAX_SECONDS ?? 60), untilPhase);
    const name = `bot-${encounterId}${env.BOT_UNTIL_PHASE ? `-until-phase-index-${untilPhase}` : ""}.json`;
    writeFileSync(join(directory, name), JSON.stringify(file));
    // Play the file back as the app does, to confirm it and to say when each phase starts.
    const state = createSimulation(ENCOUNTER_CONFIGS[encounterId], file.seed);
    const player = new ReplayPlayer(file);
    const phases: string[] = [];
    let phaseIndex = -1;
    for (let step = 0; step < file.durationSteps; step++) {
      const primary = state.enemies.find((enemy) => enemy.archetypeId === state.config.primaryArchetypeId);
      if (primary && primary.phaseIndex !== phaseIndex) {
        phaseIndex = primary.phaseIndex;
        phases.push(`phase${phaseIndex}@${state.elapsedSeconds.toFixed(1)}s`);
      }
      state.accumulatorSeconds = 0;
      advanceSimulation(state, file.fixedStepSeconds, player.inputAt(step));
    }
    console.log(
      `replay ${name} seconds=${state.elapsedSeconds.toFixed(1)} hits=${state.hitsTaken}/${file.hitsTaken} hp=${state.player.healthHp.toFixed(0)} end=${state.phase} ${phases.join(" ")}`,
    );
  }
});
