// Analyse (and optionally perform) a pure-move split of one TypeScript module.
// Usage: node split-module.mjs <appDir> <file relative to appDir> <manifest.json> [--write] [--names]
//
// Manifest: { "ranges": [[startLine, "target"], ...], "names": { "declName": "target" } }
// A target is a path relative to the module's directory; "." is the module itself (home).
// A top-level statement goes to the target of the last range starting at or before its
// first line (leading comments included); `names` overrides that per declared name.
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const [appDirArg, rel, manifestPath, ...flags] = process.argv.slice(2);
const appDir = path.resolve(appDirArg);
const require = createRequire(path.join(appDir, "package.json"));
const { parse } = require("@babel/parser");
const traverse = require("@babel/traverse").default;
const t = require("@babel/types");

const file = path.join(appDir, rel);
const source = readFileSync(file, "utf8");
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
const ast = parse(source, { sourceType: "module", plugins: ["typescript", ...(rel.endsWith("x") ? ["jsx"] : [])] });
const body = ast.program.body;
const lineOf = (offset) => source.slice(0, offset).split("\n").length;
const HOME = ".";

// ---- statements -----------------------------------------------------------
const imports = body.filter((node) => node.type === "ImportDeclaration");
const lastImportEnd = imports.length ? Math.max(...imports.map((node) => node.end)) : 0;
const statements = [];
let previousEnd = lastImportEnd;
for (const node of body) {
  if (node.type === "ImportDeclaration") {
    if (node.start > lastImportEnd) throw new Error(`import after code at line ${lineOf(node.start)}`);
    continue;
  }
  const inner = node.type === "ExportNamedDeclaration" && node.declaration ? node.declaration : node;
  const exported = inner !== node;
  const exportList = node.type === "ExportNamedDeclaration" && !node.declaration;
  if (exportList && node.source) throw new Error(`re-export from a module at line ${lineOf(node.start)} is not supported`);
  if (node.type === "ExportDefaultDeclaration" || node.type === "ExportAllDeclaration")
    throw new Error(`${node.type} at line ${lineOf(node.start)} is not supported`);
  const typeOnly = exportList ? node.exportKind === "type" : inner.type === "TSTypeAliasDeclaration" || inner.type === "TSInterfaceDeclaration";
  const names = exportList ? [] : typeOnly ? [inner.id.name] : Object.keys(t.getBindingIdentifiers(inner, false, true));
  const exportNames = exportList ? node.specifiers.map((specifier) => specifier.exported.name) : exported ? names : [];
  const sliceStart = previousEnd;
  // The first line that belongs to the statement: its first leading comment, else itself.
  const firstOffset = (node.leadingComments?.[0]?.start ?? node.start);
  statements.push({
    node, inner, exported: exported || exportList, typeOnly, names, exportNames,
    sliceStart, sliceEnd: node.end,
    firstLine: lineOf(Math.min(firstOffset, node.start)), startLine: lineOf(node.start), endLine: lineOf(node.end),
    eager: false, group: null,
  });
  previousEnd = node.end;
}
const tail = source.slice(previousEnd);
const preamble = source.slice(0, lastImportEnd);
if (preamble + statements.map((s) => source.slice(s.sliceStart, s.sliceEnd)).join("") + tail !== source)
  throw new Error("text conservation failed: slices do not rebuild the source");

// ---- partition ------------------------------------------------------------
const ranges = [...(manifest.ranges ?? [])].sort((a, b) => a[0] - b[0]);
for (const statement of statements) {
  let group = HOME;
  for (const [startLine, target] of ranges) if (startLine <= statement.startLine) group = target;
  for (const name of statement.names) if (manifest.names?.[name] !== undefined) group = manifest.names[name];
  statement.group = group;
}

// ---- name tables ----------------------------------------------------------
const valueDecl = new Map(); // name -> statement
const typeDecl = new Map();
for (const statement of statements)
  for (const name of statement.names) (statement.typeOnly ? typeDecl : valueDecl).set(name, statement);
const importBinding = new Map(); // local name -> { source, imported, typeOnly }
for (const node of imports)
  for (const specifier of node.specifiers)
    importBinding.set(specifier.local.name, {
      source: node.source.value,
      imported:
        specifier.type === "ImportDefaultSpecifier" ? "default"
        : specifier.type === "ImportNamespaceSpecifier" ? "*"
        : specifier.imported.name ?? specifier.imported.value,
      typeOnly: node.importKind === "type" || specifier.importKind === "type",
    });

// ---- references -----------------------------------------------------------
const statementOfNode = new Map(statements.map((s) => [s.node, s]));
const TYPE_HEADS = new Set(["TSExpressionWithTypeArguments", "TSInterfaceHeritage", "TSClassImplements"]);
function referenceKind(identifierPath) {
  let head = identifierPath;
  while (head.parentPath.isTSQualifiedName() && head.key === "left") head = head.parentPath;
  const parent = head.parentPath;
  if (parent.isTSTypeReference() && head.key === "typeName") return "type";
  if (parent.isTSTypeQuery() && head.key === "exprName") return "type";
  if (TYPE_HEADS.has(parent.type) && head.key === "expression") return "type";
  if (identifierPath.parentPath.isTSQualifiedName()) return null;
  if (identifierPath.parentPath.isExportSpecifier())
    return identifierPath.key !== "local" ? null : identifierPath.parentPath.parent.exportKind === "type" ? "type" : "value";
  if (identifierPath.findParent((p) => p.isTSType())) return null;
  return identifierPath.isReferencedIdentifier() ? "value" : null;
}
/** edges: `${fromIndex}>${name}` -> { from, name, type, lazy, eager } */
const references = new Map();
traverse(ast, {
  Identifier(identifierPath) {
    const top = identifierPath.findParent((p) => p.parentPath?.isProgram());
    const from = top && statementOfNode.get(top.node);
    if (!from) return;
    const name = identifierPath.node.name;
    const kind = referenceKind(identifierPath);
    if (kind === null) return;
    if (kind === "value") {
      const binding = identifierPath.scope.getBinding(name);
      if (!binding || binding.scope.block.type !== "Program") return;
    } else if (!typeDecl.has(name) && !valueDecl.has(name) && !importBinding.has(name)) return;
    const key = `${statements.indexOf(from)}>${name}`;
    const entry = references.get(key) ?? { from, name, type: 0, lazy: 0, eager: 0 };
    if (kind === "type") entry.type++;
    else if (identifierPath.getFunctionParent()) entry.lazy++;
    else { entry.eager++; from.eager = true; }
    references.set(key, entry);
  },
});
/** The statement a reference resolves to, or null for an import. */
function target(entry) {
  if (entry.lazy + entry.eager > 0) return valueDecl.get(entry.name) ?? null;
  return typeDecl.get(entry.name) ?? valueDecl.get(entry.name) ?? null;
}

// ---- report ---------------------------------------------------------------
const groups = [...new Set([HOME, ...statements.map((s) => s.group)])];
const linesOf = (group) =>
  statements.filter((s) => s.group === group).reduce((sum, s) => sum + source.slice(s.sliceStart, s.sliceEnd).split("\n").length - 1, 0);
const cross = new Map(); // `${g1}>${g2}` -> { type:Set, lazy:Set, eager:Set }
const promoted = new Set();
for (const entry of references.values()) {
  const to = target(entry);
  if (!to || to === entry.from || to.group === entry.from.group) continue;
  const key = `${entry.from.group}>${to.group}`;
  const bucket = cross.get(key) ?? { type: new Set(), lazy: new Set(), eager: new Set() };
  if (entry.eager) bucket.eager.add(entry.name);
  else if (entry.lazy) bucket.lazy.add(entry.name);
  else bucket.type.add(entry.name);
  cross.set(key, bucket);
  if (!to.exported) promoted.add(entry.name);
}
function reachable(start, edgeKinds) {
  const seen = new Set();
  const stack = [start];
  while (stack.length) {
    const g = stack.pop();
    for (const [key, bucket] of cross) {
      const [a, b] = key.split(">");
      if (a !== g || seen.has(b) || !edgeKinds.some((kind) => bucket[kind].size)) continue;
      seen.add(b);
      stack.push(b);
    }
  }
  return seen;
}
console.log(`# ${rel}: ${source.split("\n").length - 1} lines, ${statements.length} statements, ${imports.length} imports`);
console.log("\n## groups (lines, statements, exported names)");
for (const group of groups) {
  const own = statements.filter((s) => s.group === group);
  console.log(`${group.padEnd(28)} ${String(linesOf(group)).padStart(5)} lines ${String(own.length).padStart(4)} stmts ${String(own.reduce((n, s) => n + s.exportNames.length, 0)).padStart(4)} exports`);
}
console.log("\n## cross-group edges (importer > imported)");
for (const [key, bucket] of [...cross].sort()) {
  const show = (set) => (set.size ? `${set.size} [${[...set].sort().slice(0, flags.includes("--names") ? 99 : 4).join(", ")}${set.size > 4 && !flags.includes("--names") ? ", ..." : ""}]` : "0");
  console.log(`${key.replace(">", " > ")}: eager ${show(bucket.eager)} | lazy ${show(bucket.lazy)} | type ${show(bucket.type)}`);
}
console.log("\n## value cycles between groups (must be none)");
let cycles = 0;
for (const group of groups)
  if (reachable(group, ["eager", "lazy"]).has(group)) { cycles++; console.log(`CYCLE through ${group}`); }
if (!cycles) console.log("none");
console.log("\n## type-only cycles between groups (erased at runtime; the cycle lint may still object)");
let typeCycles = 0;
for (const group of groups)
  if (!reachable(group, ["eager", "lazy"]).has(group) && reachable(group, ["eager", "lazy", "type"]).has(group)) { typeCycles++; console.log(`type cycle through ${group}`); }
if (!typeCycles) console.log("none");
console.log(`\n## internals that must gain \`export\` (${promoted.size})`);
console.log([...promoted].sort().join(", ") || "none");
console.log("\n## statements that run code at module load (eager)");
for (const s of statements.filter((s) => s.eager))
  console.log(`${String(s.startLine).padStart(5)} ${s.group.padEnd(26)} ${s.names.join(", ") || s.node.type}`);

if (!flags.includes("--write")) process.exit(cycles ? 2 : 0);

// ---- write ----------------------------------------------------------------
const homeDir = path.dirname(file);
const fileOf = (group) => (group === HOME ? file : path.join(homeDir, group));
function specifierTo(fromGroup, toFile) {
  let relative = path.relative(path.dirname(fileOf(fromGroup)), toFile).split(path.sep).join("/");
  if (!relative.startsWith(".")) relative = `./${relative}`;
  return relative;
}
function moduleSpecifier(fromGroup, toGroup) {
  return specifierTo(fromGroup, fileOf(toGroup)).replace(/\.tsx?$/, "");
}
function rewriteSource(fromGroup, originalSource) {
  if (!originalSource.startsWith(".")) return originalSource;
  return specifierTo(fromGroup, path.resolve(homeDir, originalSource));
}
function importLines(group) {
  const own = new Set(statements.filter((s) => s.group === group));
  /** source -> { default, namespace, values:Set, types:Set } */
  const bySource = new Map();
  const bucketFor = (sourceText) => {
    if (!bySource.has(sourceText)) bySource.set(sourceText, { default: null, namespace: null, defaultType: false, values: new Set(), types: new Set() });
    return bySource.get(sourceText);
  };
  const usage = new Map(); // name -> { value: boolean }
  for (const entry of references.values()) {
    if (!own.has(entry.from)) continue;
    const use = usage.get(entry.name) ?? { value: false };
    if (entry.lazy + entry.eager > 0) use.value = true;
    usage.set(entry.name, use);
  }
  for (const [name, use] of [...usage].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const declaration = use.value ? valueDecl.get(name) : (typeDecl.get(name) ?? valueDecl.get(name));
    if (declaration) {
      if (own.has(declaration)) continue;
      const bucket = bucketFor(moduleSpecifier(group, declaration.group));
      (use.value ? bucket.values : bucket.types).add(name);
      continue;
    }
    const binding = importBinding.get(name);
    if (!binding) continue;
    const bucket = bucketFor(rewriteSource(group, binding.source));
    const asType = binding.typeOnly;
    if (binding.imported === "default") { bucket.default = name; bucket.defaultType = asType; }
    else if (binding.imported === "*") { bucket.namespace = name; bucket.defaultType = asType; }
    else (asType ? bucket.types : bucket.values).add(binding.imported === name ? name : `${binding.imported} as ${name}`);
  }
  const lines = [];
  const list = (set) => (set.size > 3 ? `{\n${[...set].map((name) => `  ${name},`).join("\n")}\n}` : `{ ${[...set].join(", ")} }`);
  for (const [sourceText, bucket] of bySource) {
    const from = ` from ${JSON.stringify(sourceText)};`;
    if (bucket.default) lines.push(`import ${bucket.defaultType ? "type " : ""}${bucket.default}${from}`);
    if (bucket.namespace) lines.push(`import ${bucket.defaultType ? "type " : ""}* as ${bucket.namespace}${from}`);
    if (bucket.values.size) lines.push(`import ${list(bucket.values)}${from}`);
    if (bucket.types.size) lines.push(`import type ${list(bucket.types)}${from}`);
  }
  return lines;
}
function sliceText(statement) {
  const text = source.slice(statement.sliceStart, statement.sliceEnd);
  if (statement.exported || !statement.names.some((name) => promoted.has(name))) return text;
  const at = statement.node.start - statement.sliceStart;
  return `${text.slice(0, at)}export ${text.slice(at)}`;
}
const headerEnd = imports.length ? imports[0].start : 0;
const written = [];
for (const group of groups) {
  const own = statements.filter((s) => s.group === group);
  let text = importLines(group).join("\n");
  const bodyText = own.map(sliceText).join("");
  if (group === HOME) {
    const reexports = [];
    for (const other of groups.filter((g) => g !== HOME)) {
      const exportedHere = statements.filter((s) => s.group === other && s.exported);
      const values = exportedHere.filter((s) => !s.typeOnly).flatMap((s) => s.exportNames);
      const types = exportedHere.filter((s) => s.typeOnly).flatMap((s) => s.exportNames).filter((name) => !values.includes(name));
      const from = ` from ${JSON.stringify(moduleSpecifier(HOME, other))};`;
      const list = (names) => `{\n${names.map((name) => `  ${name},`).join("\n")}\n}`;
      if (values.length) reexports.push(`export ${list(values)}${from}`);
      if (types.length) reexports.push(`export type ${list(types)}${from}`);
    }
    text = `${source.slice(0, headerEnd)}${text}\n${reexports.join("\n")}${bodyText.startsWith("\n") ? "" : "\n"}${bodyText}${tail}`;
  } else {
    text = `${text}${bodyText.startsWith("\n") ? "" : "\n"}${bodyText}\n`;
  }
  mkdirSync(path.dirname(fileOf(group)), { recursive: true });
  writeFileSync(fileOf(group), text);
  written.push(`${path.relative(appDir, fileOf(group)).split(path.sep).join("/")} ${text.split("\n").length - 1}`);
}
console.log("\n## written (file, lines)");
console.log(written.join("\n"));
