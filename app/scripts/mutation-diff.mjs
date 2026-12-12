// Runs Stryker on the mutated modules changed against the base branch (plan V22 A17).
import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, matchesGlob } from "node:path";
import { fileURLToPath } from "node:url";
import { isMain } from "./is-main.mjs";
import { MUTATE_GLOBS } from "../stryker.config.mjs";

const SIBLING_TEST = /\.(property\.)?test\.tsx?$/;

/**
 * Modules split out of `simulation.ts` and `phases.ts` (phase 129) that have no
 * test beside them: they are tested only through `advanceSimulation`, so a
 * changed `simulation.test.ts` or `phases.test.ts` must mutate them too (DC-V41-10).
 */
const SPLIT_MODULES_TESTED_THROUGH = {
  "src/game/simulation/simulation.test.ts": [
    "src/game/simulation/state.ts",
    "src/game/simulation/enemies.ts",
    "src/game/simulation/spawning.ts",
    "src/game/simulation/movement.ts",
    "src/game/simulation/combat.ts",
    "src/game/simulation/attacks.ts",
  ],
  "src/game/simulation/phases.test.ts": ["src/game/simulation/phase-queries.ts"],
};

/**
 * The module a unit or property test file sits beside, when one exists. A
 * change to a test alone (a removed assertion, say) must still mutate the
 * module it tests, or the weakened test would never show as new survivors.
 * A soak (`x.soak.test.ts`) maps to `x.soak.ts`, which never exists, so it
 * selects nothing. Tests not named after one module (`*-contract.test.ts`)
 * select nothing either; their modules are mutated when they change. A
 * component test (`x.test.tsx`) sits beside `x.tsx`, or beside `x.ts` for a hook.
 */
function testedModule(file, exists) {
  if (!SIBLING_TEST.test(file)) return [];
  const stem = file.replace(SIBLING_TEST, "");
  const split = SPLIT_MODULES_TESTED_THROUGH[file] ?? [];
  return [`${stem}.ts`, `${stem}.tsx`, ...split].filter((candidate) => exists(candidate));
}

/**
 * The changed files that Stryker mutates: matched by a positive glob and by no
 * negated one, plus the module beside each changed test. Paths are relative to
 * `app/`; `exists` resolves them from the current directory.
 */
export function selectMutatedFiles(changedFiles, globs = MUTATE_GLOBS, exists = existsSync) {
  const included = globs.filter((glob) => !glob.startsWith("!"));
  const excluded = globs.filter((glob) => glob.startsWith("!")).map((glob) => glob.slice(1));
  const candidates = changedFiles.flatMap((file) => [file, ...testedModule(file, exists)]);
  return [...new Set(candidates)]
    .filter((file) => included.some((glob) => matchesGlob(file, glob)))
    .filter((file) => !excluded.some((glob) => matchesGlob(file, glob)))
    .sort();
}

/**
 * Files named on the command line (`npm run test:mutation:diff -- a.ts b.ts`)
 * replace the changed-file selection, so a change touching more modules than
 * the limit can still mutate the few that matter; null when none are named.
 * The line limit still applies to the named list, and each named module is
 * mutated whole.
 */
export function requestedFiles(args, exists = existsSync) {
  return args.length === 0 ? null : selectMutatedFiles(args, MUTATE_GLOBS, exists);
}

/**
 * Most lines one pull-request run mutates: the changed-range lines plus the
 * lines of every module selected whole (DC-V41-11). The number keeps the old
 * module limit's basis, "two core modules take about ten to twenty minutes on
 * a hosted runner and the job allows thirty": `simulation.ts` and
 * `geometry.ts` were about 2,080 lines and 1,273 mutants. A larger selection
 * would only time out; the scheduled sharded run covers it instead.
 */
export const DIFF_LINE_LIMIT = 2000;

const isWhole = (ranges) => ranges === undefined || ranges.some(([, last]) => last === Number.MAX_SAFE_INTEGER);

/**
 * The `--mutate` list: one `file:first-last` entry per changed range (DC-V41-1).
 * A module with no recorded range (selected by its test, or named on the
 * command line) or an untracked one (a range ending at `Number.MAX_SAFE_INTEGER`)
 * is listed whole, as its bare path.
 *
 * Accepted limit: Stryker does not generate a mutant that starts inside a range
 * and ends outside it, so `mutation-summary.mjs`, which marks a mutant as on a
 * changed line by its start line, can list fewer mutants than a whole-file run
 * would. The gate fails only on an untested mutant on a changed line, and the
 * statements inside such a block are still mutated.
 */
export function mutateList(files, ranges) {
  return files.flatMap((file) =>
    isWhole(ranges[file]) ? [file] : ranges[file].map(([first, last]) => `${file}:${first}-${last}`),
  );
}

/** Lines the run mutates: the lines of each range, plus `lineCount(file)` for each module taken whole. */
export function selectedLines(files, ranges, lineCount) {
  return files.reduce(
    (total, file) =>
      total +
      (isWhole(ranges[file])
        ? lineCount(file)
        : ranges[file].reduce((sum, [first, last]) => sum + (last - first + 1), 0)),
    0,
  );
}

/**
 * Minutes Stryker may run before it is interrupted. The limit above is a guess
 * from line counts, and one slow module can still outlast the 30-minute job.
 * On SIGINT Stryker writes the mutants tested so far to its incremental file,
 * so an interrupted run reports part of its result instead of none.
 */
const DIFF_BUDGET_MINUTES = 24;

/** Whether to run Stryker on `files`, given the `lines` selected, and the line to print either way. */
export function diffPlan(files, lines, limit = DIFF_LINE_LIMIT) {
  if (files.length === 0) return { run: false, message: "no mutated modules changed" };
  if (lines > limit)
    return {
      run: false,
      message:
        `${lines} lines selected, above the diff limit of ${limit}; ` +
        `skipping. The scheduled sharded run (.github/workflows/mutation.yml) covers them:\n  ${files.join("\n  ")}`,
    };
  return { run: true, message: `Mutating ${files.length} changed file(s), ${lines} lines:\n  ${files.join("\n  ")}` };
}

/**
 * The ref the diff is taken against. On a pull request GitHub names the base
 * branch, which is not `main` for a pull request stacked on another one;
 * against `main` such a run would count the lower pull request's modules too.
 */
export function baseRef(env = process.env) {
  return `origin/${env.GITHUB_BASE_REF || "main"}`;
}

const PREFIX = "app/";
const NEW_FILE = /^\+\+\+ b\/(.*)$/;
const HUNK = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/;

/**
 * The `[first, last]` line ranges a `git diff -U0` adds or rewrites, per file
 * relative to `app/`. The summary uses them to tell the undetected mutants a
 * change introduced from those the module already had.
 */
export function changedLineRanges(diffText, prefix = PREFIX) {
  const ranges = {};
  let file = null;
  for (const line of diffText.split("\n")) {
    if (line.startsWith("+++ ")) {
      const path = NEW_FILE.exec(line)?.[1];
      file = path?.startsWith(prefix) ? path.slice(prefix.length) : null;
      continue;
    }
    const hunk = file === null ? null : HUNK.exec(line);
    if (!hunk) continue;
    const first = Number(hunk[1]);
    const count = hunk[2] === undefined ? 1 : Number(hunk[2]);
    if (count > 0) (ranges[file] ??= []).push([first, first + count - 1]);
  }
  return ranges;
}

/** Where the changed line ranges go for `scripts/mutation-summary.mjs`. */
const CHANGED_LINES_FILE = "reports/mutation/changed-lines.json";

function git(args) {
  // A diff can exceed Node's default 1 MiB of captured output.
  const result = spawnSync("git", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (result.status !== 0) throw new Error(`git ${args.join(" ")} failed: ${result.stderr}`);
  return result.stdout;
}

function gitLines(args) {
  return git(args).split("\n").filter((line) => line.length > 0);
}

function untrackedFiles() {
  return gitLines(["ls-files", "--others", "--exclude-standard", "--full-name"]);
}

function withoutPrefix(names) {
  return names.filter((name) => name.startsWith(PREFIX)).map((name) => name.slice(PREFIX.length));
}

/** Added or modified files committed since the merge base, plus uncommitted ones, relative to `app/`. */
function changedFilesAgainst(base) {
  return withoutPrefix([
    ...gitLines(["diff", "--name-only", "--diff-filter=AM", `${base}...HEAD`]),
    ...gitLines(["diff", "--name-only", "--diff-filter=AM", "HEAD"]),
    ...untrackedFiles(),
  ]);
}

/** Changed line ranges of `files` since the merge base, uncommitted changes included; an untracked file is new throughout. */
function changedLinesAgainst(base, files) {
  const mergeBase = git(["merge-base", base, "HEAD"]).trim();
  const ranges = changedLineRanges(git(["diff", "-U0", mergeBase, "--", ...files]));
  for (const file of withoutPrefix(untrackedFiles())) ranges[file] = [[1, Number.MAX_SAFE_INTEGER]];
  return ranges;
}

const lineCountOf = (file) => readFileSync(file, "utf8").split("\n").length - 1;

if (isMain(import.meta.url)) {
  const base = baseRef();
  const named = requestedFiles(process.argv.slice(2));
  const files = named ?? selectMutatedFiles(changedFilesAgainst(base));
  const changed = files.length === 0 ? {} : changedLinesAgainst(base, files);
  // A module named on the command line is mutated whole.
  const ranges = named ? {} : changed;
  const plan = diffPlan(files, selectedLines(files, ranges, lineCountOf));
  console.log(plan.message);
  if (!plan.run) {
    // A skipped run would otherwise look the same on the run page as a clean one.
    if (process.env.GITHUB_STEP_SUMMARY)
      appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Mutation tests: changed modules\n\nNot run: ${plan.message}\n`);
    process.exit(0);
  }
  mkdirSync(dirname(CHANGED_LINES_FILE), { recursive: true });
  writeFileSync(CHANGED_LINES_FILE, JSON.stringify(changed));
  const result = spawnSync(
    process.execPath,
    [
      fileURLToPath(new URL("../node_modules/@stryker-mutator/core/bin/stryker.js", import.meta.url)),
      "run",
      "--mutate",
      mutateList(files, ranges).join(","),
    ],
    {
      stdio: "inherit",
      // MUTATION_DIFF lifts the break value; see stryker.config.mjs.
      env: { ...process.env, MUTATION_DIFF: "1" },
      timeout: DIFF_BUDGET_MINUTES * 60 * 1000,
      killSignal: "SIGINT",
    },
  );
  if (result.error?.code === "ETIMEDOUT") {
    console.log(
      `${process.env.GITHUB_ACTIONS ? "::warning::" : ""}The diff run was interrupted after ${DIFF_BUDGET_MINUTES} minutes; ` +
        "the incremental file holds the mutants tested so far.",
    );
    process.exit(0);
  }
  process.exit(result.status ?? 1);
}
