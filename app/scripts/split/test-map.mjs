// For each test file: which split module each test unit exercises, by the names it imports from a barrel.
// Usage: node scripts/split/test-map.mjs <appDir> --barrel <file>... --modules <file-or-dir>... -- <testFile...>
// A module path is relative to appDir; a directory contributes every non-test .ts file in it.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "@babel/parser";
import * as t from "@babel/types";

/** name -> the module that declares it (first scanned wins; barrels are scanned last). */
export function ownersOf(appDir, barrels, modules) {
  const owner = new Map();
  const scan = (file) => {
    const label = path.relative(path.join(appDir, "src"), file).split(path.sep).join("/");
    for (const match of readFileSync(file, "utf8").matchAll(/^export (?:async )?(?:function|const|let|class|type|interface|enum) (\w+)/gm))
      if (!owner.has(match[1])) owner.set(match[1], label);
  };
  for (const entry of modules) {
    const full = path.join(appDir, entry);
    if (!existsSync(full)) continue;
    if (statSync(full).isFile()) scan(full);
    else for (const name of readdirSync(full).sort()) if (name.endsWith(".ts") && !name.includes(".test.")) scan(path.join(full, name));
  }
  for (const barrel of barrels) scan(barrel);
  return owner;
}

/** Per test file: the units, and for each unit the set of split modules it reaches. */
export function mapTestFile(source, file, barrels, owner) {
  const ast = parse(source, { sourceType: "module", plugins: ["typescript", ...(file.endsWith("x") ? ["jsx"] : [])] });
  const tracked = new Map();
  for (const node of ast.program.body) {
    if (node.type !== "ImportDeclaration" || node.importKind === "type" || !node.source.value.startsWith(".")) continue;
    const resolved = path.resolve(path.dirname(file), node.source.value).replace(/\.ts$/, "") + ".ts";
    if (!barrels.includes(resolved)) continue;
    for (const specifier of node.specifiers)
      if (specifier.type === "ImportSpecifier" && specifier.importKind !== "type")
        tracked.set(specifier.local.name, owner.get(specifier.imported.name) ?? "?");
  }
  const helpers = new Map();
  const units = [];
  const describeBody = (node) => {
    if (node.type !== "ExpressionStatement" || node.expression.type !== "CallExpression") return null;
    let callee = node.expression.callee;
    while (callee.type === "MemberExpression") callee = callee.object;
    if (callee.type !== "Identifier" || callee.name !== "describe") return null;
    const callback = node.expression.arguments.at(-1);
    return callback?.body?.type === "BlockStatement" ? callback.body.body : null;
  };
  const visit = (statements) => {
    for (const node of statements) {
      if (node.type === "ImportDeclaration") continue;
      const inside = describeBody(node);
      if (inside) { visit(inside); continue; }
      const declaration = node.type === "ExportNamedDeclaration" ? node.declaration : node;
      if (declaration && /Declaration$/.test(declaration.type)) {
        const names = declaration.id?.name ? [declaration.id.name] : Object.keys(t.getBindingIdentifiers(declaration, false, true));
        for (const name of names) helpers.set(name, declaration);
      } else units.push(node);
    }
  };
  visit(ast.program.body);
  const namesIn = (node) => {
    const found = new Set();
    t.traverseFast(node, (child) => { if (child.type === "Identifier") found.add(child.name); });
    return found;
  };
  const helperModules = new Map();
  const modulesOf = (node, seen = new Set()) => {
    const modules = new Set();
    for (const name of namesIn(node)) {
      if (tracked.has(name)) modules.add(tracked.get(name));
      if (helpers.has(name) && !seen.has(name)) {
        seen.add(name);
        if (!helperModules.has(name)) helperModules.set(name, modulesOf(helpers.get(name), seen));
        for (const module of helperModules.get(name)) modules.add(module);
      }
    }
    return modules;
  };
  return { tracked: tracked.size, units: units.map(modulesOf) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const appDir = path.resolve(args[0]);
  const split = args.indexOf("--");
  const option = (name) => {
    const start = args.indexOf(name);
    if (start === -1) return [];
    const rest = args.slice(start + 1, split);
    const end = rest.findIndex((arg) => arg.startsWith("--"));
    return end === -1 ? rest : rest.slice(0, end);
  };
  const barrels = option("--barrel").map((file) => path.join(appDir, file));
  const owner = ownersOf(appDir, barrels, option("--modules"));
  const totals = new Map();
  for (const testFile of args.slice(split + 1)) {
    const source = readFileSync(path.join(appDir, testFile), "utf8");
    const { tracked, units } = mapTestFile(source, path.join(appDir, testFile), barrels, owner);
    if (tracked === 0) continue;
    const histogram = [0, 0, 0, 0];
    const exclusive = new Map();
    for (const modules of units) {
      histogram[Math.min(modules.size, 3)]++;
      if (modules.size === 1) {
        const [only] = modules;
        exclusive.set(only, (exclusive.get(only) ?? 0) + 1);
        totals.set(only, (totals.get(only) ?? 0) + 1);
      }
    }
    const top = [...exclusive].sort((a, b) => b[1] - a[1]).map(([module, count]) => `${module} ${count}`).join(", ");
    console.log(`${testFile} (${source.split("\n").length - 1} lines, ${units.length} units): none ${histogram[0]} | one ${histogram[1]} | two ${histogram[2]} | 3+ ${histogram[3]}\n    one-module units: ${top}`);
  }
  console.log("\n## units that exercise exactly one split module, over all test files");
  for (const module of [...new Set(owner.values())].sort()) console.log(`${String(totals.get(module) ?? 0).padStart(5)}  ${module}`);
}
