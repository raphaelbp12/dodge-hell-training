// Compare two Vitest JSON reports (`vitest run --reporter=json --outputFile=<file>`) by full test name and status.
// Usage: node scripts/split/compare-test-reports.mjs <before.json> <after.json>
// Prints every difference and exits 1 when there is one. A test moved to another file keeps its full name.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** The multiset of `status<TAB>fullName` entries of a report, as a Map entry -> count. */
export function testEntries(report) {
  const entries = new Map();
  for (const file of report.testResults ?? [])
    for (const test of file.assertionResults ?? []) {
      const key = `${test.status}\t${test.fullName}`;
      entries.set(key, (entries.get(key) ?? 0) + 1);
    }
  return entries;
}

/** One line per difference: `- status name` only in `before`, `+ status name` only in `after`. */
export function compareReports(before, after) {
  const a = testEntries(before);
  const b = testEntries(after);
  const lines = [];
  for (const [key, count] of [...a].sort())
    for (let i = 0; i < count - (b.get(key) ?? 0); i++) lines.push(`- ${key.replace("\t", " ")}`);
  for (const [key, count] of [...b].sort())
    for (let i = 0; i < count - (a.get(key) ?? 0); i++) lines.push(`+ ${key.replace("\t", " ")}`);
  return lines;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [beforePath, afterPath] = process.argv.slice(2);
  const differences = compareReports(JSON.parse(readFileSync(beforePath, "utf8")), JSON.parse(readFileSync(afterPath, "utf8")));
  console.log(differences.length ? differences.join("\n") : "no difference");
  console.log(`${differences.length} difference(s)`);
  process.exit(differences.length ? 1 : 0);
}
