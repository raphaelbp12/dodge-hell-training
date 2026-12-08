// node mutant-multiset.mjs <appDir> <outFile> <file...>: the mutants Stryker's instrumenter generates, as a sorted multiset
// of "mutator | original text | replacement" (positions and file names left out), without running any test.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
const [appDirArg, outFile, ...files] = process.argv.slice(2);
const appDir = path.resolve(appDirArg);
const { Instrumenter } = await import(pathToFileURL(path.join(appDir, "node_modules/@stryker-mutator/instrumenter/dist/src/index.js")).href);
const quiet = new Proxy({}, { get: (_, key) => (String(key).startsWith("is") ? () => false : () => undefined) });
const instrumenter = new Instrumenter(quiet);
const rows = [];
let total = 0;
for (const file of files) {
  const content = readFileSync(path.join(appDir, file), "utf8").replace(/\r\n/g, "\n");
  const result = await instrumenter.instrument([{ name: path.join(appDir, file), content, mutate: true }], { plugins: null, excludedMutations: ["StringLiteral"], ignorers: [] });
  const lines = content.split("\n");
  const textAt = ({ start, end }) =>
    start.line === end.line ? lines[start.line].slice(start.column, end.column)
    : [lines[start.line].slice(start.column), ...lines.slice(start.line + 1, end.line), lines[end.line].slice(0, end.column)].join("\n");
  const live = result.mutants.filter((mutant) => mutant.ignoreReason === undefined);
  for (const mutant of result.mutants)
    rows.push(JSON.stringify([mutant.mutatorName, mutant.ignoreReason === undefined ? "live" : "ignored", textAt(mutant.location), mutant.replacement]));
  total += live.length;
  console.log(`${String(live.length).padStart(5)} live ${String(result.mutants.length - live.length).padStart(5)} ignored  ${file}`);
}
rows.sort();
writeFileSync(outFile, rows.join("\n"));
console.log(`${String(total).padStart(5)} live mutants in ${files.length} file(s); ${rows.length} with ignored`);
