import { existsSync, readdirSync, readFileSync } from "node:fs";
import { matchesGlob } from "node:path";
import { expect, test } from "vitest";
import {
  concurrencyOption,
  lineRanges,
  LINT_RULES,
  MUTATE_GLOBS,
  MUTATION_DOM_TESTS,
  MUTATION_SHARDS,
  shardOptions,
  SLOW_TEST_FILES,
  SLOW_TEST_NAMES,
} from "../stryker.config.mjs";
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
  // The lint rules are mutated in their own shard and are not in MUTATE_GLOBS.
  expect([...whole, ...split].toSorted()).toEqual([...expected, ...simulationSources(), ...LINT_RULES].toSorted());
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
    "src/game/simulation/survive-zone.ts",
    "src/game/simulation/healing.ts",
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
  // No shard runs without a break: a placeholder 0 would pass whatever the score.
  for (const [name, shard] of Object.entries(MUTATION_SHARDS)) expect([name, shard.break >= 70]).toEqual([name, true]);
});

test("no shard leaves the whole-set options unchanged, and an unknown shard throws", () => {
  expect(shardOptions(undefined)).toEqual({});
  expect(() => shardOptions("ui")).toThrow('Unknown MUTATION_SHARD "ui"');
});

/** Every test file under `directory`, as a path relative to `app/` with forward slashes. */
function testFiles(directory) {
  return readdirSync(directory, { recursive: true })
    .map((file) => `${directory}/${String(file).replaceAll("\\", "/")}`)
    .filter((file) => /\.test\.tsx?$/.test(file));
}

test("only the slow suites use a phrase that mutation runs skip, so no fast test is skipped by its name", () => {
  const using = testFiles("src").filter((file) => {
    const text = readFileSync(file, "utf8");
    return SLOW_TEST_NAMES.some((phrase) => text.includes(phrase));
  });
  expect(using.toSorted()).toEqual(SLOW_TEST_FILES.toSorted());
});

test("the presentation shard mutates the listed presentation modules and nothing else", () => {
  const { mutate } = shardOptions("presentation");
  const positive = mutate.filter((glob) => !glob.startsWith("!"));
  expect(positive).toEqual(
    MUTATE_GLOBS.filter((glob) => glob.startsWith("src/ui/") || glob.startsWith("src/game/phaser/")),
  );
  expect(positive.length).toBeGreaterThan(0);
  // Listed by file: a glob would pull in modules nobody measured.
  expect(positive.filter((entry) => entry.includes("*"))).toEqual([]);
  expect(positive.filter((file) => !existsSync(file))).toEqual([]);
});

test("every mutated component or hook has its component test in the mutation run's dom project", () => {
  const domTests = testFiles("src").filter((file) => MUTATION_DOM_TESTS.some((glob) => matchesGlob(file, glob)));
  const mutated = MUTATE_GLOBS.filter((glob) => glob.startsWith("src/ui/") && !glob.includes("*"));
  for (const module of mutated) {
    const stem = module.replace(/\.tsx?$/, "");
    const nodeTest = existsSync(`${stem}.test.ts`);
    const domTest = domTests.includes(`${stem}.test.tsx`);
    expect([module, nodeTest || domTest]).toEqual([module, true]);
  }
});

test("the lint shard mutates every rule, each with a test, in a run that reaches the oxlint child process", () => {
  const rules = readdirSync("lint")
    .filter((file) => file.endsWith(".js"))
    .map((file) => `lint/${file}`);
  expect(LINT_RULES.toSorted()).toEqual(rules.toSorted());
  expect(LINT_RULES.filter((rule) => !existsSync(rule.replace(/\.js$/, ".test.ts")))).toEqual([]);
  const options = shardOptions("lint");
  expect(options.mutate.filter((glob) => !glob.startsWith("!"))).toEqual(LINT_RULES);
  // Per-test coverage cannot see into the child process: with it on, every mutant reads as not covered.
  expect(options.coverageAnalysis).toBe("off");
  // Without coverage data an incremental run would reuse a mutant's old result after a test-only change.
  expect(options.incremental).toBe(false);
  expect(options.vitest.configFile).toBe("vitest.mutation-lint.config.ts");
  expect(readFileSync(options.vitest.configFile, "utf8")).toContain("./lint/mutation-setup.ts");
  expect(existsSync("lint/mutation-setup.ts")).toBe(true);
});

test("only the lint shard changes how mutants are run", () => {
  for (const name of Object.keys(MUTATION_SHARDS).filter((shard) => shard !== "lint")) {
    const options = shardOptions(name);
    expect([name, options.coverageAnalysis, options.vitest, options.incremental]).toEqual([
      name,
      undefined,
      undefined,
      undefined,
    ]);
  }
});

test("STRYKER_CONCURRENCY sets the worker count, and unset keeps Stryker's default", () => {
  expect(concurrencyOption(undefined)).toEqual({});
  expect(concurrencyOption("")).toEqual({});
  expect(concurrencyOption("1")).toEqual({ concurrency: 1 });
  expect(() => concurrencyOption("0")).toThrow(/positive integer/);
  expect(() => concurrencyOption("two")).toThrow(/positive integer/);
});
