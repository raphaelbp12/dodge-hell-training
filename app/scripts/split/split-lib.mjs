// Analyse and perform a pure-move split of one TypeScript module (plan V41, DC-V41-5).
// No file access: `analyse` reads a source text and `renderModules` returns the new texts.
//
// Manifest: { "ranges": [[key, "target"], ...], "names": { "declName": "target" } }
// A key addresses the statement that starts a range: the first name that statement declares, or,
// when it declares no name, its first line of source text. A target is a path relative to the
// module's directory; "." is the module itself (home). A top-level statement goes to the target of
// the last range that starts at or before it (leading comments included); `names` overrides that
// per declared name.
import { parse } from "@babel/parser";
import traverseModule from "@babel/traverse";
import * as t from "@babel/types";
import path from "node:path";

const traverse = traverseModule.default ?? traverseModule;
export const HOME = ".";

const TYPE_HEADS = new Set(["TSExpressionWithTypeArguments", "TSInterfaceHeritage", "TSClassImplements"]);

/** The key a manifest uses for a statement: its first declared name, else its first source line. */
export function statementKey(statement, source) {
  return statement.names[0] ?? source.slice(statement.node.start).split(/\r?\n/, 1)[0].trim();
}

function parseSource(source, rel) {
  return parse(source, { sourceType: "module", plugins: ["typescript", ...(rel.endsWith("x") ? ["jsx"] : [])] });
}

function collectStatements(ast, source) {
  const body = ast.program.body;
  const lineOf = (offset) => source.slice(0, offset).split("\n").length;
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
    statements.push({
      node, exported: exported || exportList, typeOnly, names, exportNames,
      sliceStart: previousEnd, sliceEnd: node.end, startLine: lineOf(node.start),
      eager: false, group: HOME,
    });
    previousEnd = node.end;
  }
  const tail = source.slice(previousEnd);
  if (source.slice(0, lastImportEnd) + statements.map((s) => source.slice(s.sliceStart, s.sliceEnd)).join("") + tail !== source)
    throw new Error("text conservation failed: slices do not rebuild the source");
  return { imports, statements, tail, lastImportEnd };
}

/** The index of the statement a manifest key addresses; throws when it matches none or several. */
function resolveKey(key, statements, source) {
  const named = statements.flatMap((s, index) => (s.names.includes(key) ? [index] : []));
  const matches = named.length
    ? named
    : statements.flatMap((s, index) => (s.names.length === 0 && statementKey(s, source) === key ? [index] : []));
  if (matches.length !== 1) throw new Error(`manifest key ${JSON.stringify(key)} matches ${matches.length} statements`);
  return matches[0];
}

function partition(statements, manifest, source) {
  const ranges = (manifest.ranges ?? [])
    .map(([key, target]) => [resolveKey(key, statements, source), target])
    .sort((a, b) => a[0] - b[0]);
  statements.forEach((statement, index) => {
    let group = HOME;
    for (const [start, target] of ranges) if (start <= index) group = target;
    for (const name of statement.names) if (manifest.names?.[name] !== undefined) group = manifest.names[name];
    statement.group = group;
  });
}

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

/** Parse `source` and assign each top-level statement to a target of `manifest`. */
export function analyse({ source, rel, manifest }) {
  const ast = parseSource(source, rel);
  const { imports, statements, tail, lastImportEnd } = collectStatements(ast, source);
  partition(statements, manifest, source);
  const valueDecl = new Map();
  const typeDecl = new Map();
  for (const statement of statements)
    for (const name of statement.names) (statement.typeOnly ? typeDecl : valueDecl).set(name, statement);
  const importBinding = new Map();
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
  const statementOfNode = new Map(statements.map((s) => [s.node, s]));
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
  const model = { source, rel, ast, imports, lastImportEnd, statements, tail, valueDecl, typeDecl, importBinding, references };
  model.edges = crossEdges(model);
  model.groups = [...new Set([HOME, ...statements.map((s) => s.group)])];
  model.cycles = valueCycles(model);
  return model;
}

function targetOf({ valueDecl, typeDecl }, entry) {
  if (entry.lazy + entry.eager > 0) return valueDecl.get(entry.name) ?? null;
  return typeDecl.get(entry.name) ?? valueDecl.get(entry.name) ?? null;
}

/** Cross-group edges `${importer}>${imported}` -> name sets by kind, and the internals that must gain `export`. */
function crossEdges(model) {
  const cross = new Map();
  const promoted = new Set();
  for (const entry of model.references.values()) {
    const to = targetOf(model, entry);
    if (!to || to === entry.from || to.group === entry.from.group) continue;
    const key = `${entry.from.group}>${to.group}`;
    const bucket = cross.get(key) ?? { type: new Set(), lazy: new Set(), eager: new Set() };
    bucket[entry.eager ? "eager" : entry.lazy ? "lazy" : "type"].add(entry.name);
    cross.set(key, bucket);
    if (!to.exported) promoted.add(entry.name);
  }
  return { cross, promoted };
}

/** Each distinct cycle of value edges (eager or lazy) between groups, as a path `a > b > a`. */
function valueCycles(model) {
  const next = new Map();
  for (const [key, bucket] of model.edges.cross) {
    if (!bucket.eager.size && !bucket.lazy.size) continue;
    const [from, to] = key.split(">");
    next.set(from, [...(next.get(from) ?? []), to]);
  }
  const found = new Map();
  const walk = (start, group, trail) => {
    for (const to of next.get(group) ?? []) {
      if (to === start) {
        const members = [...trail].sort().join(",");
        if (!found.has(members)) found.set(members, [...trail, start].join(" > "));
      } else if (!trail.includes(to)) walk(start, to, [...trail, to]);
    }
  };
  for (const group of model.groups) walk(group, group, [group]);
  return [...found.values()];
}

function linesIn(model, group) {
  return model.statements
    .filter((s) => s.group === group)
    .reduce((sum, s) => sum + model.source.slice(s.sliceStart, s.sliceEnd).split("\n").length - 1, 0);
}

/** The analysis as text: groups, cross-group edges, cycles, promoted internals and eager statements. */
export function renderReport(model, { allNames = false } = {}) {
  const { source, rel, statements, imports, groups, edges, cycles } = model;
  const out = [`# ${rel}: ${source.split("\n").length - 1} lines, ${statements.length} statements, ${imports.length} imports`];
  out.push("", "## groups (lines, statements, exported names)");
  for (const group of groups) {
    const own = statements.filter((s) => s.group === group);
    out.push(`${group.padEnd(28)} ${String(linesIn(model, group)).padStart(5)} lines ${String(own.length).padStart(4)} stmts ${String(own.reduce((n, s) => n + s.exportNames.length, 0)).padStart(4)} exports`);
  }
  out.push("", "## cross-group edges (importer > imported)");
  const show = (set) => (set.size ? `${set.size} [${[...set].sort().slice(0, allNames ? 99 : 4).join(", ")}${set.size > 4 && !allNames ? ", ..." : ""}]` : "0");
  for (const [key, bucket] of [...edges.cross].sort())
    out.push(`${key.replace(">", " > ")}: eager ${show(bucket.eager)} | lazy ${show(bucket.lazy)} | type ${show(bucket.type)}`);
  out.push("", "## value cycles between groups (must be none)");
  out.push(...(cycles.length ? cycles.map((cycle) => `CYCLE ${cycle}`) : ["none"]));
  out.push("", `## internals that must gain \`export\` (${edges.promoted.size})`, [...edges.promoted].sort().join(", ") || "none");
  out.push("", "## statements that run code at module load (eager)");
  for (const s of statements.filter((s) => s.eager))
    out.push(`${String(s.startLine).padStart(5)} ${s.group.padEnd(26)} ${s.names.join(", ") || s.node.type}`);
  return out.join("\n");
}

/** Build the new texts: a Map of path (relative to the app directory) to text. Throws on a value cycle. */
export function renderModules(model) {
  if (model.cycles.length) throw new Error(`refusing to write: value cycle ${model.cycles.join("; ")}`);
  const { source, rel, statements, imports, lastImportEnd, groups, tail, valueDecl, typeDecl, importBinding, references, edges, ast } = model;
  const eol = source.includes("\r\n") ? "\r\n" : "\n";
  const homeDir = path.posix.dirname(rel);
  const fileOf = (group) => (group === HOME ? rel : path.posix.join(homeDir, group));
  const specifierTo = (fromGroup, toFile) => {
    const relative = path.posix.relative(path.posix.dirname(fileOf(fromGroup)), toFile);
    return relative.startsWith(".") ? relative : `./${relative}`;
  };
  const moduleSpecifier = (fromGroup, toGroup) => specifierTo(fromGroup, fileOf(toGroup)).replace(/\.tsx?$/, "");
  const rewriteSource = (fromGroup, originalSource) =>
    originalSource.startsWith(".") ? specifierTo(fromGroup, path.posix.join(homeDir, originalSource)) : originalSource;

  function importLines(group) {
    const own = new Set(statements.filter((s) => s.group === group));
    const bySource = new Map();
    const bucketFor = (text) => {
      if (!bySource.has(text)) bySource.set(text, { default: null, namespace: null, defaultType: false, values: new Set(), types: new Set() });
      return bySource.get(text);
    };
    const usage = new Map();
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
        (use.value ? bucketFor(moduleSpecifier(group, declaration.group)).values : bucketFor(moduleSpecifier(group, declaration.group)).types).add(name);
        continue;
      }
      const binding = importBinding.get(name);
      if (!binding) continue;
      const bucket = bucketFor(rewriteSource(group, binding.source));
      if (binding.imported === "default") { bucket.default = name; bucket.defaultType = binding.typeOnly; }
      else if (binding.imported === "*") { bucket.namespace = name; bucket.defaultType = binding.typeOnly; }
      else (binding.typeOnly ? bucket.types : bucket.values).add(binding.imported === name ? name : `${binding.imported} as ${name}`);
    }
    const lines = [];
    const list = (set) => (set.size > 3 ? `{${eol}${[...set].map((name) => `  ${name},`).join(eol)}${eol}}` : `{ ${[...set].join(", ")} }`);
    for (const [text, bucket] of bySource) {
      const from = ` from ${JSON.stringify(text)};`;
      if (bucket.default) lines.push(`import ${bucket.defaultType ? "type " : ""}${bucket.default}${from}`);
      if (bucket.namespace) lines.push(`import ${bucket.defaultType ? "type " : ""}* as ${bucket.namespace}${from}`);
      if (bucket.values.size) lines.push(`import ${list(bucket.values)}${from}`);
      if (bucket.types.size) lines.push(`import type ${list(bucket.types)}${from}`);
    }
    return lines;
  }
  function sliceText(statement) {
    const text = source.slice(statement.sliceStart, statement.sliceEnd);
    if (statement.exported || !statement.names.some((name) => edges.promoted.has(name))) return text;
    const at = statement.node.start - statement.sliceStart;
    return `${text.slice(0, at)}export ${text.slice(at)}`;
  }
  // Comments between the first import and the end of the import block belong to no statement.
  const insideImport = (comment) => imports.some((node) => comment.start >= node.start && comment.end <= node.end);
  const blockComments = (ast.comments ?? [])
    .filter((comment) => imports.length && comment.start > imports[0].start && comment.end < lastImportEnd && !insideImport(comment))
    .map((comment) => source.slice(comment.start, comment.end));
  const headerEnd = imports.length ? imports[0].start : 0;
  const files = new Map();
  for (const group of groups) {
    const own = statements.filter((s) => s.group === group);
    const bodyText = own.map(sliceText).join("");
    const gap = bodyText.startsWith("\n") || bodyText.startsWith("\r") ? "" : eol;
    let text = importLines(group).join(eol);
    if (group === HOME) {
      const reexports = [];
      for (const other of groups.filter((g) => g !== HOME)) {
        const exportedHere = statements.filter((s) => s.group === other && s.exported);
        const values = exportedHere.filter((s) => !s.typeOnly).flatMap((s) => s.exportNames);
        const types = exportedHere.filter((s) => s.typeOnly).flatMap((s) => s.exportNames).filter((name) => !values.includes(name));
        const from = ` from ${JSON.stringify(moduleSpecifier(HOME, other))};`;
        const list = (names) => `{${eol}${names.map((name) => `  ${name},`).join(eol)}${eol}}`;
        if (values.length) reexports.push(`export ${list(values)}${from}`);
        if (types.length) reexports.push(`export type ${list(types)}${from}`);
      }
      const kept = blockComments.length ? `${eol}${blockComments.join(eol)}` : "";
      text = `${source.slice(0, headerEnd)}${text}${kept}${eol}${reexports.join(eol)}${gap}${bodyText}${tail}`;
    } else {
      text = `${text}${gap}${bodyText}${eol}`;
    }
    files.set(fileOf(group), text);
  }
  return files;
}
