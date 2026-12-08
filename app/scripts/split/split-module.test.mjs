import { expect, test } from "vitest";
import { analyse, renderModules } from "./split-lib.mjs";

const REL = "src/m/mod.ts";

const SOURCE = `import { helper } from "../util";
// kept: comment inside the import block
import type { Shape } from "./shape";

/** Doc of base. */
const base = 1;

// Leading comment of grow.
export function grow(): number {
  return base + helper();
}

export interface Box {
  shape: Shape;
}

export function describeBox(box: Box): string {
  return String(box.shape);
}
`;

const MANIFEST = { ranges: [["grow", "grow.ts"]] };
const build = (source = SOURCE, manifest = MANIFEST) => renderModules(analyse({ source, rel: REL, manifest }));

test("a statement moves with its leading comment and its text unchanged", () => {
  const grow = build().get("src/m/grow.ts");
  expect(grow).toContain("// Leading comment of grow.\nexport function grow(): number {\n  return base + helper();\n}");
});

test("a cross-module reference gains exactly one export and one import", () => {
  const files = build();
  expect(files.get("src/m/mod.ts")).toContain("export const base = 1;");
  expect(files.get("src/m/mod.ts")?.match(/export const base/g)).toHaveLength(1);
  expect(files.get("src/m/grow.ts")?.match(/import \{ base \} from "\.\/mod";/g)).toHaveLength(1);
});

test("an import used only in type position is type-only", () => {
  const model = analyse({ source: SOURCE, rel: REL, manifest: { ranges: [["Box", "box.ts"]] } });
  const box = renderModules(model).get("src/m/box.ts");
  expect(box).toContain('import type { Shape } from "./shape";');
  expect(box).not.toContain("import { Shape");
});

test("a cross-module name used only as a type is imported with import type", () => {
  const model = analyse({ source: SOURCE, rel: REL, manifest: { ranges: [["describeBox", "describe.ts"]] } });
  expect(renderModules(model).get("src/m/describe.ts")).toContain('import type { Box } from "./mod";');
});

test("a partition with a value cycle is refused and names the cycle", () => {
  const source = "export function a(): number {\n  return b();\n}\nexport function b(): number {\n  return a();\n}\n";
  const model = analyse({ source, rel: REL, manifest: { ranges: [["b", "b.ts"]] } });
  expect(model.cycles).toEqual([". > b.ts > ."]);
  expect(() => renderModules(model)).toThrow(/value cycle \. > b\.ts > \./);
});

test("the slices of a module rebuild its source text", () => {
  const model = analyse({ source: SOURCE, rel: REL, manifest: MANIFEST });
  const { source, statements, tail, lastImportEnd } = model;
  const rebuilt = source.slice(0, lastImportEnd) + statements.map((s) => source.slice(s.sliceStart, s.sliceEnd)).join("") + tail;
  expect(rebuilt).toBe(source);
});

test("the re-export module exports exactly the original names", () => {
  const home = build().get("src/m/mod.ts") ?? "";
  expect(home).toContain('export {\n  grow,\n  describeBox,\n} from "./grow";');
  expect(home).toContain('export type {\n  Box,\n} from "./grow";');
  expect(home).not.toContain("base,");
});

test("a comment inside the import block survives", () => {
  expect(build().get("src/m/mod.ts")).toContain("// kept: comment inside the import block");
});

test("a manifest keyed by declaration names gives the same partition after an import line is added", () => {
  const groups = (source) => analyse({ source, rel: REL, manifest: MANIFEST }).statements.map((s) => s.group);
  expect(groups(`import { more } from "../more";\n${SOURCE}`)).toEqual(groups(SOURCE));
});

test("a statement without a name is addressed by its first line of source text", () => {
  const source = "export const a = 1;\nconsole.log(a);\nexport const b = 2;\n";
  const model = analyse({ source, rel: REL, manifest: { ranges: [["console.log(a);", "tail.ts"]] } });
  expect(model.statements.map((s) => s.group)).toEqual([".", "tail.ts", "tail.ts"]);
});

test("a manifest key that matches no statement is an error", () => {
  expect(() => analyse({ source: SOURCE, rel: REL, manifest: { ranges: [["missing", "x.ts"]] } })).toThrow(/matches 0/);
});

test("generated lines use the line ending of the source file", () => {
  const files = build(SOURCE.replace(/\n/g, "\r\n"));
  for (const text of files.values()) expect(text.replace(/\r\n/g, "")).not.toContain("\n");
});
