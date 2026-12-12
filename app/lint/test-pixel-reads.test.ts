import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const pluginPath = fileURLToPath(
  new URL("./test-pixel-reads.js", import.meta.url),
);
const oxlintPath = fileURLToPath(
  new URL("../node_modules/oxlint/bin/oxlint", import.meta.url),
);

/** Lints `source` with only the test-pixel-reads rules on, returning `rule:line` pairs. */
function lint(source: string): string[] {
  const directory = mkdtempSync(join(tmpdir(), "test-pixel-reads-"));
  const configPath = join(directory, ".oxlintrc.json");
  writeFileSync(
    configPath,
    JSON.stringify({
      jsPlugins: [pluginPath],
      rules: {
        "test-pixel-reads/no-get-image-data": "error",
        "test-pixel-reads/no-wait-for-timeout": "error",
      },
    }),
  );
  const file = join(directory, "fixture.spec.ts");
  writeFileSync(file, source);
  let output: string;
  try {
    output = execFileSync(
      process.execPath,
      [oxlintPath, "-c", configPath, "-f", "unix", file],
      { encoding: "utf8" },
    );
  } catch (error) {
    output = (error as { stdout: string }).stdout;
  }
  return [...output.matchAll(/:(\d+):\d+: .*test-pixel-reads\(([a-z-]+)\)/g)].map(
    ([, line, rule]) => `${rule}:${line}`,
  );
}

describe("no-get-image-data", () => {
  it("flags a raw getImageData read", () => {
    expect(
      lint(
        [
          "declare const context: any;",
          "const { data } = context.getImageData(0, 0, 10, 10);",
        ].join("\n"),
      ),
    ).toEqual(["no-get-image-data:2"]);
  });

  it("allows reading pixels through the shared helper", () => {
    expect(
      lint(
        [
          "declare const readCanvasPixels: any;",
          "declare const canvas: any;",
          "await readCanvasPixels(canvas, { x: 0, y: 0, width: 1, height: 1 });",
        ].join("\n"),
      ),
    ).toEqual([]);
  });
});

describe("indirect forms", () => {
  const forms: [string, string, string][] = [
    ["computed string key", 'ctx["getImageData"](0, 0, 1, 1);', "no-get-image-data"],
    ["computed template key", "ctx[`getImageData`](0, 0, 1, 1);", "no-get-image-data"],
    ["sequence expression", "(0, ctx.getImageData)(0, 0, 1, 1);", "no-get-image-data"],
    ["call", "ctx.getImageData.call(ctx, 0, 0, 1, 1);", "no-get-image-data"],
    ["apply", "ctx.getImageData.apply(ctx, [0, 0, 1, 1]);", "no-get-image-data"],
    ["bind", "const read = ctx.getImageData.bind(ctx);", "no-get-image-data"],
    ["destructuring", "const { getImageData } = ctx;", "no-get-image-data"],
    ["renamed destructuring", "const { getImageData: read } = ctx;", "no-get-image-data"],
    ["optional chain", "ctx?.getImageData(0, 0, 1, 1);", "no-get-image-data"],
    ["computed wait", 'page["waitForTimeout"](1);', "no-wait-for-timeout"],
    ["destructured wait", "const { waitForTimeout } = page;\nwaitForTimeout(1);", "no-wait-for-timeout"],
    ["wait sequence", "(0, page.waitForTimeout)(1);", "no-wait-for-timeout"],
    ["wait call", "page.waitForTimeout.call(page, 1);", "no-wait-for-timeout"],
  ];
  for (const [label, body, rule] of forms) {
    it(`flags ${label}`, () => {
      const found = lint(`declare const ctx: any;\ndeclare const page: any;\n${body}`);
      expect(found.length).toBeGreaterThan(0);
      expect(new Set(found.map((entry) => entry.split(":")[0]))).toEqual(new Set([rule]));
    });
  }
});

describe("static key detection", () => {
  it("does not flag a variable key, a rest element or an interpolated template", () => {
    expect(
      lint(
        [
          "declare const ctx: any;",
          "declare const key: string;",
          "const { ...rest } = ctx;",
          "ctx[key];",
          "ctx[`getImageData${key}`];",
          "ctx.getImageData(0, 0, 1, 1);",
        ].join("\n"),
      ),
    ).toEqual(["no-get-image-data:6"]);
  });

  it("does not flag a variable that is named like the banned member", () => {
    expect(
      lint(
        ["declare const ctx: any;", "const getImageData = 'a';", "ctx[getImageData];"].join("\n"),
      ),
    ).toEqual([]);
  });
});

describe("no-wait-for-timeout", () => {
  it("flags a fixed wait", () => {
    expect(
      lint(
        ["declare const page: any;", "await page.waitForTimeout(300);"].join("\n"),
      ),
    ).toEqual(["no-wait-for-timeout:2"]);
  });

  it("allows condition-based waits", () => {
    expect(
      lint(
        [
          "declare const page: any;",
          "declare const expect: any;",
          "await page.waitForFunction(() => true);",
          "await expect.poll(async () => 1).toBe(1);",
        ].join("\n"),
      ),
    ).toEqual([]);
  });
});
