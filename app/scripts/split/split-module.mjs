// Analyse (and with --write perform) a pure-move split of one TypeScript module.
// Usage: node scripts/split/split-module.mjs <appDir> <file relative to appDir> <manifest.json> [--write] [--names]
// The manifest format is described in split-lib.mjs. Exit status 2 means the value edges form a cycle;
// nothing is written then.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { analyse, renderModules, renderReport } from "./split-lib.mjs";

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [appDirArg, rel, manifestPath, ...flags] = process.argv.slice(2);
  const appDir = path.resolve(appDirArg);
  const model = analyse({
    source: readFileSync(path.join(appDir, rel), "utf8"),
    rel,
    manifest: JSON.parse(readFileSync(manifestPath, "utf8")),
  });
  console.log(renderReport(model, { allNames: flags.includes("--names") }));
  if (model.cycles.length) process.exit(2);
  if (flags.includes("--write")) {
    console.log("\n## written (file, lines)");
    for (const [file, text] of renderModules(model)) {
      mkdirSync(path.dirname(path.join(appDir, file)), { recursive: true });
      writeFileSync(path.join(appDir, file), text);
      console.log(`${file} ${text.split("\n").length - 1}`);
    }
  }
}
