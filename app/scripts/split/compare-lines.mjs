// Compare the lines of a set of files before and after a split as multisets.
// Usage: node scripts/split/compare-lines.mjs --before <file...> --after <file...>
// Prints every added (+) or removed (-) line that is not part of an import, part of an export list, or
// an added `export` keyword. Blank lines are ignored. Exits 1 when a line is printed.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** The lines of `text` outside import statements and `export { ... }` lists, trimmed of trailing space, blanks dropped. */
export function significantLines(text) {
  const kept = [];
  let skipping = false;
  for (const line of text.split(/\r?\n/)) {
    if (skipping) {
      if (/;\s*$/.test(line)) skipping = false;
      continue;
    }
    if (/^import[\s{*"']/.test(line) || /^export (type )?(\{|\*)/.test(line)) {
      skipping = !/;\s*$/.test(line);
      continue;
    }
    if (line.trim() !== "") kept.push(line.replace(/\s+$/, ""));
  }
  return kept;
}

const count = (lines) => {
  const map = new Map();
  for (const line of lines) map.set(line, (map.get(line) ?? 0) + 1);
  return map;
};

/** `{ added, removed }`: lines only after / only before, an added leading `export ` excepted. */
export function compareLines(beforeTexts, afterTexts) {
  const before = count(beforeTexts.flatMap(significantLines));
  const after = count(afterTexts.flatMap(significantLines));
  const difference = (from, to) => {
    const left = new Map();
    for (const [line, n] of from) if (n > (to.get(line) ?? 0)) left.set(line, n - (to.get(line) ?? 0));
    return left;
  };
  const added = difference(after, before);
  const removed = difference(before, after);
  for (const [line, n] of [...added]) {
    const bare = line.replace(/^export (?!default)/, "");
    if (bare === line || !removed.has(bare)) continue;
    const cancel = Math.min(n, removed.get(bare));
    added.set(line, n - cancel);
    removed.set(bare, removed.get(bare) - cancel);
  }
  const flatten = (map) => [...map].filter(([, n]) => n > 0).flatMap(([line, n]) => Array(n).fill(line));
  return { added: flatten(added), removed: flatten(removed) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const afterAt = args.indexOf("--after");
  const read = (paths) => paths.map((file) => readFileSync(file, "utf8"));
  const { added, removed } = compareLines(read(args.slice(1, afterAt)), read(args.slice(afterAt + 1)));
  for (const line of removed) console.log(`- ${line}`);
  for (const line of added) console.log(`+ ${line}`);
  console.log(`${added.length} added, ${removed.length} removed`);
  process.exit(added.length + removed.length ? 1 : 0);
}
