import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { lineRanges, MUTATE_GLOBS, MUTATION_SHARDS, shardOptions } from "../stryker.config.mjs";
import { instrumentedMutants } from "./split/mutant-multiset.mjs";

const NEGATED = MUTATE_GLOBS.filter((glob) => glob.startsWith("!"));

test("a shard mutates only its own directories and keeps every exclusion", () => {
  const { mutate } = shardOptions("state");
  expect(mutate.filter((glob) => !glob.startsWith("!"))).toEqual([
    "src/game/session/**/*.ts",
    "src/storage/**/*.ts",
  ]);
  expect(mutate.filter((glob) => glob.startsWith("!"))).toEqual(NEGATED);
});

const SIMULATION_GLOB = "src/game/simulation/**/*.ts";
/** The `:first-last` suffix of a mutate entry that is one line range of a file. */
const LINE_RANGE = /:(\d+)-(\d+)$/;

/** The mutated simulation sources: every non-test .ts file in the directory. */
function simulationSources() {
  return readdirSync("src/game/simulation")
    .filter((file) => file.endsWith(".ts") && !/\.(test|property\.test|soak\.test|bench)\.ts$|^test-support\.ts$/.test(file))
    .map((file) => `src/game/simulation/${file}`);
}

test("the shards together cover every mutated glob and simulation file exactly once", () => {
  const positive = Object.keys(MUTATION_SHARDS).flatMap((name) =>
    shardOptions(name).mutate.filter((glob) => !glob.startsWith("!")),
  );
  // A file split by line range counts once; its parts are checked below.
  const whole = positive.filter((glob) => !LINE_RANGE.test(glob));
  const split = new Set(positive.filter((glob) => LINE_RANGE.test(glob)).map((glob) => glob.replace(LINE_RANGE, "")));
  const expected = MUTATE_GLOBS.filter((glob) => !glob.startsWith("!") && glob !== SIMULATION_GLOB);
  expect([...whole, ...split].toSorted()).toEqual([...expected, ...simulationSources()].toSorted());
});

test("line ranges are contiguous and each starts on a top-level statement or its doc comment", () => {
  const source = ["const a = 1;", "function f() {", "  return a;", "}", "/** doc */", "export const b = 2;", ""].join("\n");
  // The even split would start the second range on line 4, inside f.
  expect(lineRanges(source, 2)).toEqual([[1, 4], [5, 6]]);
});

test("the parts of a file split by line range cover it and split no mutant", async () => {
  const file = "src/game/simulation/geometry.ts";
  const ranges = Object.keys(MUTATION_SHARDS)
    .filter((name) => MUTATION_SHARDS[name].lines?.file === file)
    .map((name) => LINE_RANGE.exec(shardOptions(name).mutate.find((glob) => glob.startsWith(`${file}:`))))
    .map(([, first, last]) => [Number(first), Number(last)]);
  const { content, mutants } = await instrumentedMutants(process.cwd(), file);
  expect(ranges[0][0]).toBe(1);
  expect(ranges.at(-1)[1]).toBe(content.trimEnd().split("\n").length);
  ranges.slice(1).forEach(([first], index) => expect(first).toBe(ranges[index][1] + 1));
  // Stryker drops a mutant that is not wholly inside one range.
  const inOnePart = ({ location: { start, end } }) => ranges.some(([first, last]) => start.line + 1 >= first && end.line + 1 <= last);
  expect(mutants.length).toBeGreaterThan(0);
  expect(mutants.filter((mutant) => !inOnePart(mutant))).toEqual([]);
});

test("the scheduled workflow runs every shard", () => {
  const workflow = readFileSync("../.github/workflows/mutation.yml", "utf8");
  const matrix = /shard: \[(.*)\]/.exec(workflow)[1].split(",").map((name) => name.trim());
  expect(matrix.toSorted()).toEqual(Object.keys(MUTATION_SHARDS).toSorted());
});

test("a shard that lists files mutates exactly those files and keeps every exclusion", () => {
  const { mutate } = shardOptions("simulation-main");
  expect(mutate.filter((glob) => !glob.startsWith("!"))).toEqual([
    "src/game/simulation/simulation.ts",
    "src/game/simulation/state.ts",
    "src/game/simulation/enemies.ts",
    "src/game/simulation/spawning.ts",
    "src/game/simulation/movement.ts",
    "src/game/simulation/combat.ts",
    "src/game/simulation/attacks.ts",
  ]);
  expect(mutate.filter((glob) => glob.startsWith("!"))).toEqual(NEGATED);
});

test("each shard keeps its own incremental file and reports, so parallel jobs never share one", () => {
  const research = shardOptions("research");
  expect(research.incrementalFile).toBe("reports/mutation/stryker-incremental-research.json");
  expect(research.htmlReporter.fileName).toBe("reports/mutation/research/mutation.html");
  expect(research.jsonReporter.fileName).toBe("reports/mutation/research/mutation.json");
});

test("each shard breaks at its own ratcheted score", () => {
  expect(shardOptions("research").thresholds.break).toBe(MUTATION_SHARDS.research.break);
  expect(shardOptions("simulation-core").thresholds.break).toBe(MUTATION_SHARDS["simulation-core"].break);
});

test("no shard leaves the whole-set options unchanged, and an unknown shard throws", () => {
  expect(shardOptions(undefined)).toEqual({});
  expect(() => shardOptions("ui")).toThrow('Unknown MUTATION_SHARD "ui"');
});
