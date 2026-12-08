// The mutants Stryker's instrumenter generates, as a sorted multiset of
// "mutator | live or ignored | original text | replacement" (positions and file names left out), without running a test.
// Usage: node scripts/split/mutant-multiset.mjs <appDir> <outFile> <file...>
// The excluded mutators come from stryker.config.mjs.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import strykerConfig from "../../stryker.config.mjs";

/** The mutator names the project excludes from mutation. */
export const excludedMutators = () => strykerConfig.mutator?.excludedMutations ?? [];

/** Sorted multiset rows for `files` (paths relative to `appDir`), plus per-file live/ignored counts. */
export async function mutantMultiset(appDir, files) {
  const { Instrumenter } = await import(
    pathToFileURL(path.join(appDir, "node_modules/@stryker-mutator/instrumenter/dist/src/index.js")).href
  );
  const quiet = new Proxy({}, { get: (_, key) => (String(key).startsWith("is") ? () => false : () => undefined) });
  const instrumenter = new Instrumenter(quiet);
  const excluded = excludedMutators();
  const rows = [];
  const counts = [];
  for (const file of files) {
    const content = readFileSync(path.join(appDir, file), "utf8").replace(/\r\n/g, "\n");
    const result = await instrumenter.instrument(
      [{ name: path.join(appDir, file), content, mutate: true }],
      { plugins: null, excludedMutations: excluded, ignorers: [] },
    );
    const lines = content.split("\n");
    const textAt = ({ start, end }) =>
      start.line === end.line
        ? lines[start.line].slice(start.column, end.column)
        : [lines[start.line].slice(start.column), ...lines.slice(start.line + 1, end.line), lines[end.line].slice(0, end.column)].join("\n");
    // The instrumenter reports every mutant; Stryker's core drops the excluded mutators afterwards, so do the same.
    const mutants = result.mutants.filter((mutant) => !excluded.includes(mutant.mutatorName));
    for (const mutant of mutants)
      rows.push(JSON.stringify([mutant.mutatorName, mutant.ignoreReason === undefined ? "live" : "ignored", textAt(mutant.location), mutant.replacement]));
    const live = mutants.filter((mutant) => mutant.ignoreReason === undefined).length;
    counts.push({ file, live, ignored: mutants.length - live });
  }
  return { rows: rows.sort(), counts };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [appDirArg, outFile, ...files] = process.argv.slice(2);
  const { rows, counts } = await mutantMultiset(path.resolve(appDirArg), files);
  for (const { file, live, ignored } of counts)
    console.log(`${String(live).padStart(5)} live ${String(ignored).padStart(5)} ignored  ${file}`);
  writeFileSync(outFile, rows.join("\n"));
  console.log(`${String(counts.reduce((n, c) => n + c.live, 0)).padStart(5)} live mutants in ${files.length} file(s); ${rows.length} with ignored`);
}
