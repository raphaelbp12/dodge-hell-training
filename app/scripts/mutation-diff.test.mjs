import { expect, test } from "vitest";
import {
  baseRef,
  changedLineRanges,
  DIFF_LINE_LIMIT,
  diffPlan,
  mutateList,
  requestedFiles,
  selectedLines,
  selectMutatedFiles,
} from "./mutation-diff.mjs";

test("named files replace the changed-file selection, keeping only mutated modules", () => {
  const exists = () => false;
  expect(
    requestedFiles(["src/game/simulation/marks.ts", "src/game/simulation/marks.test.ts", "README.md"], exists),
  ).toEqual(["src/game/simulation/marks.ts"]);
  expect(requestedFiles([], exists)).toBeNull();
});

test("the diff is taken against the pull request's base branch, so a stacked pull request counts only its own changes", () => {
  expect(baseRef({ GITHUB_BASE_REF: "plan-v22-quality-gates" })).toBe("origin/plan-v22-quality-gates");
});

test("outside a pull request the diff is taken against main", () => {
  expect(baseRef({})).toBe("origin/main");
  expect(baseRef({ GITHUB_BASE_REF: "" })).toBe("origin/main");
});

test("changed line ranges are the new side of each hunk, per file relative to app/", () => {
  const diff = [
    "diff --git a/app/src/research/study.ts b/app/src/research/study.ts",
    "--- a/app/src/research/study.ts",
    "+++ b/app/src/research/study.ts",
    "@@ -10,2 +12,3 @@ function load() {",
    "+added",
    "@@ -40 +44 @@",
    "+one line",
    "diff --git a/docs/plan.md b/docs/plan.md",
    "--- a/docs/plan.md",
    "+++ b/docs/plan.md",
    "@@ -1 +1 @@",
  ].join("\n");
  expect(changedLineRanges(diff)).toEqual({ "src/research/study.ts": [[12, 14], [44, 44]] });
});

test("a hunk that only deletes lines changes no line", () => {
  const diff = ["+++ b/app/src/a.ts", "@@ -5,3 +4,0 @@", "-gone"].join("\n");
  expect(changedLineRanges(diff)).toEqual({});
});

test("a deleted file changes no line", () => {
  const diff = ["--- a/app/src/a.ts", "+++ /dev/null", "@@ -1,3 +0,0 @@"].join("\n");
  expect(changedLineRanges(diff)).toEqual({});
});

test("no selected module skips the run", () => {
  expect(diffPlan([], 0)).toEqual({ run: false, message: "no mutated modules changed" });
});

test("a module with two ranges yields two file:first-last entries", () => {
  expect(mutateList(["src/a.ts"], { "src/a.ts": [[3, 5], [10, 10]] })).toEqual(["src/a.ts:3-5", "src/a.ts:10-10"]);
});

test("a module selected by its test, with no recorded range, is mutated whole", () => {
  expect(mutateList(["src/a.ts", "src/b.ts"], { "src/b.ts": [[1, 2]] })).toEqual(["src/a.ts", "src/b.ts:1-2"]);
});

test("an untracked module, whose range ends at MAX_SAFE_INTEGER, is mutated whole", () => {
  expect(mutateList(["src/a.ts"], { "src/a.ts": [[1, Number.MAX_SAFE_INTEGER]] })).toEqual(["src/a.ts"]);
});

test("selected lines are the changed-range lines plus the line count of each whole module", () => {
  const lineCount = (file) => ({ "src/whole.ts": 100, "src/new.ts": 40 })[file];
  const ranges = { "src/part.ts": [[1, 10], [20, 24]], "src/new.ts": [[1, Number.MAX_SAFE_INTEGER]] };
  expect(selectedLines(["src/part.ts", "src/whole.ts", "src/new.ts"], ranges, lineCount)).toBe(15 + 100 + 40);
});

test("the run mutates up to the line limit", () => {
  expect(diffPlan(["src/a.ts"], DIFF_LINE_LIMIT)).toEqual({
    run: true,
    message: expect.stringContaining("Mutating 1 changed file(s)"),
  });
  expect(DIFF_LINE_LIMIT).toBe(2000);
});

test("above the line limit, the run is skipped, names the lines and the limit, and says the scheduled sharded run covers it", () => {
  const plan = diffPlan(["src/a.ts"], DIFF_LINE_LIMIT + 1);
  expect(plan.run).toBe(false);
  expect(plan.message).toContain("2001 lines selected, above the diff limit of 2000");
  expect(plan.message).toContain("scheduled sharded run");
});

test("selects changed files that match a mutate glob", () => {
  expect(
    selectMutatedFiles([
      "src/game/simulation/bombs.ts",
      "src/game/config/data.ts",
      "src/storage/attempts.ts",
      "src/research/study.ts",
      "src/game/session/session.ts",
    ]),
  ).toEqual([
    "src/game/config/data.ts",
    "src/game/session/session.ts",
    "src/game/simulation/bombs.ts",
    "src/research/study.ts",
    "src/storage/attempts.ts",
  ]);
});

test("a changed test or property test selects the module beside it, so a weakened test shows as new survivors", () => {
  expect(
    selectMutatedFiles(
      ["src/game/simulation/projectiles.test.ts", "src/game/simulation/bombs.property.test.ts"],
      undefined,
      () => true,
    ),
  ).toEqual(["src/game/simulation/bombs.ts", "src/game/simulation/projectiles.ts"]);
});

test("a changed test with no module beside it selects nothing", () => {
  expect(
    selectMutatedFiles(["src/research/export-contract.test.ts"], undefined, () => false),
  ).toEqual([]);
});

test("drops soaks, benches, test support and the canvas drawer", () => {
  expect(
    selectMutatedFiles([
      "src/game/simulation/runtime-bounds.soak.test.ts",
      "src/game/simulation/simulation.bench.ts",
      "src/game/simulation/test-support.ts",
      "src/game/simulation/miko-test-support.ts",
      "src/research/previewDraw.ts",
    ]),
  ).toEqual([]);
});

test("a *-test-support.ts file is not selected and an ordinary module is", () => {
  expect(selectMutatedFiles(["src/game/simulation/kaguya-b-test-support.ts"])).toEqual([]);
  expect(selectMutatedFiles(["src/game/simulation/combat.ts"])).toEqual(["src/game/simulation/combat.ts"]);
});

test("a changed component test selects the component or the hook beside it", () => {
  const exists = (file) =>
    ["src/ui/challenge/RunOutcome.tsx", "src/ui/achievements/useMedals.ts"].includes(file);
  expect(
    selectMutatedFiles(
      ["src/ui/challenge/RunOutcome.test.tsx", "src/ui/achievements/useMedals.test.tsx"],
      undefined,
      exists,
    ),
  ).toEqual(["src/ui/achievements/useMedals.ts", "src/ui/challenge/RunOutcome.tsx"]);
});

test("a component test is never mutated itself", () => {
  expect(selectMutatedFiles(["src/ui/challenge/ChallengeHud.test.tsx"], undefined, () => false)).toEqual([]);
});

test("drops files outside the mutated set", () => {
  expect(
    selectMutatedFiles([
      "src/ui/History.tsx",
      "src/game/config/debug.ts",
      "src/game/phaser/encounter.ts",
      "docs/plan-v22.md",
    ]),
  ).toEqual([]);
});

test("a deleted file never reaches the selection because the diff filter keeps only added and modified files", () => {
  expect(selectMutatedFiles([])).toEqual([]);
});

test("each file is listed once", () => {
  expect(
    selectMutatedFiles(["src/game/simulation/bombs.ts", "src/game/simulation/bombs.ts"]),
  ).toEqual(["src/game/simulation/bombs.ts"]);
});

test("the new config folders are mutated: validate/ and encounter/ files are selected, debug.ts is not", () => {
  expect(
    selectMutatedFiles([
      "src/game/config/validate/arena.ts",
      "src/game/config/encounter/bounds.ts",
      "src/game/config/debug.ts",
    ]),
  ).toEqual(["src/game/config/encounter/bounds.ts", "src/game/config/validate/arena.ts"]);
});

test("a changed simulation.test.ts selects simulation.ts and the six modules split out of it, which are tested only through the step", () => {
  expect(
    selectMutatedFiles(["src/game/simulation/simulation.test.ts"], undefined, () => true),
  ).toEqual([
    "src/game/simulation/attacks.ts",
    "src/game/simulation/combat.ts",
    "src/game/simulation/enemies.ts",
    "src/game/simulation/movement.ts",
    "src/game/simulation/simulation.ts",
    "src/game/simulation/spawning.ts",
    "src/game/simulation/state.ts",
  ]);
});

test("a changed phases.test.ts selects phases.ts and phase-queries.ts", () => {
  expect(
    selectMutatedFiles(["src/game/simulation/phases.test.ts"], undefined, () => true),
  ).toEqual(["src/game/simulation/phase-queries.ts", "src/game/simulation/phases.ts"]);
});
