// node test-map.mjs <appDir> <barrel...> -- <testFile...>
// For each test file: which split module each test unit exercises, by the names it imports from a barrel.
import { createRequire } from "node:module";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
const args = process.argv.slice(2);
const appDir = path.resolve(args[0]);
const barrels = args.slice(1, args.indexOf("--")).map((file) => path.join(appDir, file));
const testFiles = args.slice(args.indexOf("--") + 1);
const require = createRequire(path.join(appDir, "package.json"));
const { parse } = require("@babel/parser");
const t = require("@babel/types");

// name -> split module that declares it (the barrel's own folder and sibling files).
const owner = new Map();
const scan = (file) => {
  const label = path.relative(path.join(appDir, "src/game"), file).split(path.sep).join("/");
  for (const match of readFileSync(file, "utf8").matchAll(/^export (?:async )?(?:function|const|let|class|type|interface|enum) (\w+)/gm))
    if (!owner.has(match[1])) owner.set(match[1], label);
};
for (const barrel of barrels) {
  const folder = barrel.replace(/\.ts$/, "");
  const validate = path.join(path.dirname(barrel), "validate");
  for (const dir of [folder, ...(path.basename(barrel) === "data.ts" ? [validate] : [])])
    if (existsSync(dir)) for (const name of readdirSync(dir)) if (name.endsWith(".ts") && !name.includes(".test.")) scan(path.join(dir, name));
}
for (const extra of ["state", "enemies", "spawning", "movement", "combat", "attacks", "phase-queries"])
  scan(path.join(appDir, "src/game/simulation", `${extra}.ts`));
for (const barrel of barrels) scan(barrel);

const totals = new Map();
for (const testFile of testFiles) {
  const file = path.join(appDir, testFile);
  const source = readFileSync(file, "utf8");
  const ast = parse(source, { sourceType: "module", plugins: ["typescript", ...(file.endsWith("x") ? ["jsx"] : [])] });
  const tracked = new Map(); // local name -> owner module
  for (const node of ast.program.body) {
    if (node.type !== "ImportDeclaration" || node.importKind === "type" || !node.source.value.startsWith(".")) continue;
    const resolved = path.resolve(path.dirname(file), node.source.value).replace(/\.ts$/, "") + ".ts";
    if (!barrels.includes(resolved)) continue;
    for (const specifier of node.specifiers)
      if (specifier.type === "ImportSpecifier" && specifier.importKind !== "type")
        tracked.set(specifier.local.name, owner.get(specifier.imported.name) ?? "?");
  }
  const helpers = new Map(); // helper name -> node
  const units = [];
  const isDescribe = (node) => {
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
      const inside = isDescribe(node);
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
  const histogram = [0, 0, 0, 0];
  const exclusive = new Map();
  for (const unit of units) {
    const modules = modulesOf(unit);
    histogram[Math.min(modules.size, 3)]++;
    if (modules.size === 1) {
      const [only] = modules;
      exclusive.set(only, (exclusive.get(only) ?? 0) + 1);
      totals.set(only, (totals.get(only) ?? 0) + 1);
    }
  }
  if (tracked.size === 0) continue;
  const top = [...exclusive].sort((a, b) => b[1] - a[1]).map(([module, count]) => `${module.replace(/^(config|simulation)\//, "")} ${count}`).join(", ");
  console.log(`${testFile.replace("src/game/", "")} (${source.split("\n").length - 1} lines, ${units.length} units): none ${histogram[0]} | one ${histogram[1]} | two ${histogram[2]} | 3+ ${histogram[3]}\n    one-module units: ${top}`);
}
console.log("\n## units that exercise exactly one split module, over all test files");
const all = new Set([...owner.values()]);
for (const module of [...all].sort()) console.log(`${String(totals.get(module) ?? 0).padStart(5)}  ${module}`);
