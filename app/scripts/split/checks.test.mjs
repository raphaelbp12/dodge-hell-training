import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, test } from "vitest";
import { compareLines } from "./compare-lines.mjs";
import { compareReports } from "./compare-test-reports.mjs";
import { excludedMutators, mutantMultiset } from "./mutant-multiset.mjs";
import { retargetImports } from "./retarget-imports.mjs";

const report = (tests) => ({
  testResults: [{ assertionResults: tests.map(([fullName, status]) => ({ fullName, status })) }],
});

test("a changed test status and a missing test are each reported", () => {
  const before = report([["a works", "passed"], ["b works", "passed"]]);
  const after = report([["a works", "failed"]]);
  expect(compareReports(before, after)).toEqual(["- passed a works", "- passed b works", "+ failed a works"]);
});

test("identical reports have no difference, wherever a test lives", () => {
  const before = { testResults: [{ assertionResults: [{ fullName: "a", status: "passed" }] }] };
  const after = { testResults: [{ name: "other.test.ts", assertionResults: [{ fullName: "a", status: "passed" }] }] };
  expect(compareReports(before, after)).toEqual([]);
});

test("an added statement line is reported", () => {
  const { added, removed } = compareLines(["const a = 1;\n"], ["const a = 1;\nconst b = 2;\n"]);
  expect(added).toEqual(["const b = 2;"]);
  expect(removed).toEqual([]);
});

test("imports, export lists and an added export keyword are not reported", () => {
  const before = 'import { x } from "./x";\nconst a = 1;\nfunction f() {}\n';
  const after = 'import {\n  x,\n  y,\n} from "./y";\nexport const a = 1;\nexport function f() {}\nexport {\n  a,\n} from "./a";\n';
  expect(compareLines([before], [after])).toEqual({ added: [], removed: [] });
});

test("a removed export keyword is reported", () => {
  expect(compareLines(["export const a = 1;\n"], ["const a = 1;\n"])).toEqual({
    added: ["const a = 1;"],
    removed: ["export const a = 1;"],
  });
});

test("retargeting splits a named import by the module that declares each name", () => {
  const text = 'import { a, type B, c as d } from "./data";\nimport x from "./other";\n';
  const result = retargetImports(text, "./data", { a: "./data/a", B: "./data/b" });
  expect(result).toEqual({
    hits: 1,
    text: 'import { a } from "./data/a";\nimport { type B } from "./data/b";\nimport { c as d } from "./data";\nimport x from "./other";\n',
  });
});

test("the excluded mutators come from the Stryker configuration", () => {
  expect(excludedMutators()).toEqual(["StringLiteral"]);
});

test("the mutant multiset ignores positions and the excluded string-literal mutants", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "multiset-"));
  writeFileSync(path.join(dir, "a.ts"), 'export const f = (x: number) => (x > 1 ? "yes" : "no");\n');
  writeFileSync(path.join(dir, "b.ts"), '\n\nexport const f = (x: number) => (x > 1 ? "yes" : "no");\n');
  const appDir = path.resolve(".");
  const a = await mutantMultiset(appDir, [path.relative(appDir, path.join(dir, "a.ts"))]);
  const b = await mutantMultiset(appDir, [path.relative(appDir, path.join(dir, "b.ts"))]);
  expect(a.rows.length).toBeGreaterThan(0);
  expect(a.rows).toEqual(b.rows);
  expect(a.rows.some((row) => row.includes("StringLiteral") && row.includes('"live"'))).toBe(false);
});
