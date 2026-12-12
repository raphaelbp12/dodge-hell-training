import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const pluginPath = fileURLToPath(new URL("./test-real-time.js", import.meta.url));
const oxlintPath = fileURLToPath(new URL("../node_modules/oxlint/bin/oxlint", import.meta.url));
const appRoot = fileURLToPath(new URL("..", import.meta.url));
const allowlistPath = fileURLToPath(new URL("./test-real-time-allowlist.json", import.meta.url));

/** Runs the rule over `files` (absolute paths), returning the reported `<spec>::<title>` keys. */
function reportedKeys(files: string[], allowlist: false | string | undefined): string[] {
  const directory = mkdtempSync(join(tmpdir(), "test-real-time-"));
  const configPath = join(directory, ".oxlintrc.json");
  writeFileSync(
    configPath,
    JSON.stringify({ jsPlugins: [pluginPath], rules: { "test-real-time/no-real-time-fight": allowlist === undefined ? ["error"] : ["error", { allowlist }] } }),
  );
  let output: string;
  try {
    output = execFileSync(process.execPath, [oxlintPath, "-c", configPath, "-f", "unix", ...files], { encoding: "utf8" });
  } catch (error) {
    output = (error as { stdout: string }).stdout;
  }
  return [...new Set([...output.matchAll(/\[\[(.*)\]\]/g)].map(([, key]) => key))];
}

/** Lints one fixture as `tests/fixture.spec.ts`, optionally with a scratch allowlist. */
function lint(source: string, allowlist: Record<string, string> | false = false): string[] {
  const directory = mkdtempSync(join(tmpdir(), "test-real-time-fixture-"));
  mkdirSync(join(directory, "tests"));
  const file = join(directory, "tests", "fixture.spec.ts");
  writeFileSync(file, source);
  let list: false | string = false;
  if (allowlist) {
    list = join(directory, "allowlist.json");
    writeFileSync(list, JSON.stringify(allowlist));
  }
  return reportedKeys([file], list).map((key) => key.replace("tests/fixture.spec.ts::", ""));
}

const preamble = "declare const test: any;\ndeclare const page: any;\ndeclare const launch: any;\ndeclare const finishCountdown: any;\n";
const inTest = (body: string, title = "fights") => `${preamble}test("${title}", async () => {\n${body}\n});`;

describe("no-real-time-fight", () => {
  it.each([
    ["launch with no flag", "await launch(page);"],
    ["launch with true", "await launch(page, true);"],
    ["launch with a variable", "await launch(page, flag);"],
    ["finishCountdown with no flag", "await finishCountdown(page);"],
    ["clock.resume", "await page.clock.resume();"],
  ])("reports %s", (_label, body) => {
    expect(lint(inTest(body))).toEqual(["fights"]);
  });

  it("reports test.only and test.fixme", () => {
    expect(lint(`${preamble}test.only("a", async () => { await launch(page); });\ntest.fixme("b", async () => { await launch(page); });`)).toEqual(["a", "b"]);
  });

  it("does not report launch(page, false) or finishCountdown(page, false)", () => {
    expect(lint(inTest("await launch(page, false);\nawait finishCountdown(page, false);\nawait page.clock.runFor(100);"))).toEqual([]);
  });

  it("does not report a call outside a test", () => {
    expect(lint(`${preamble}async function helper() { await launch(page); }`)).toEqual([]);
  });

  it("does not report a test titled @soak or tagged @soak", () => {
    expect(lint(inTest("await launch(page);", "runs 60 seconds @soak"))).toEqual([]);
    expect(lint(`${preamble}test("long", { tag: "@soak" }, async () => { await launch(page); });`)).toEqual([]);
  });

  it("keys a templated title in a loop by its source text", () => {
    const source = `${preamble}for (const width of [1, 2]) {\n  test(\`works at \${width}px\`, async () => { await launch(page); });\n}`;
    expect(lint(source)).toEqual(["works at ${width}px"]);
  });

  it("does not report an allowlisted test, and still reports the others", () => {
    const source = `${preamble}test("kept", async () => { await launch(page); });\ntest("new", async () => { await launch(page); });`;
    expect(lint(source, { "tests/fixture.spec.ts::kept": "asserts real elapsed time" })).toEqual(["new"]);
  });

  it("does not treat a call that merely looks like a test as one", () => {
    const source = `${preamble}helper("a", async () => { await launch(page); });\ntest.describe("b", async () => { await launch(page); });\nother.only("c", async () => { await launch(page); });\ntest("real", async () => { await launch(page); });`;
    expect(lint(source)).toEqual(["real"]);
  });

  it("reports a test written with a function expression", () => {
    expect(lint(`${preamble}test("a", async function () { await launch(page); });`)).toEqual(["a"]);
  });

  it.each([
    ["a nested callback", 'await page.route("**/x", async () => { await launch(page); });'],
    ["a test with a variable title", "test(name, async () => { await launch(page); });"],
    ["a test with a numeric title", "test(5, async () => { await launch(page); });"],
  ])("attributes a call inside %s to the enclosing test", (_label, inner) => {
    expect(lint(`${preamble}declare const name: string;\ntest("outer", async () => {\n${inner}\n});`)).toEqual(["outer"]);
  });

  it("does not report calls that only resemble launch or clock.resume", () => {
    const declared = ["helper", "timer"].map((id) => `declare const ${id}: any;\n`).join("");
    const body = ["helper(page);", "timer.resume();", "page.timer.resume();", "page.resume();", "page.clock.runFor(1);"].join("\n");
    expect(lint(`${preamble}${declared}test("quiet", async () => {\n${body}\n});\ntest("loud", async () => { await launch(page); });`)).toEqual(["loud"]);
  });

  it("keeps reporting after calls that are not violations, including nested test calls", () => {
    const body = [
      "await launch(page, false);",
      "test.slow();",
      'test.skip(flag, "why");',
      "test(name, handler);",
      "test(name, async () => {});",
      'await page.route("**/x", async () => {});',
      "await launch(page);",
    ].join("\n");
    const declared = ["name", "flag", "handler"].map((id) => `declare const ${id}: any;\n`).join("");
    expect(lint(`${preamble}${declared}test("fights", async () => {\n${body}\n});`)).toEqual(["fights"]);
  });

  it("does not report a call after a test that has ended", () => {
    expect(lint(`${preamble}test("a", async () => { await launch(page, false); });\nasync function helper() { await launch(page); }`)).toEqual([]);
  });

  it("does not check a call outside any test even when a test follows", () => {
    expect(lint(`${preamble}async function helper() { await launch(page); }\ntest("t", async () => { await launch(page); });`)).toEqual(["t"]);
  });

  it("leaves a test with a title that is not a literal unchecked", () => {
    expect(lint(`${preamble}declare const name: string;\ntest(name, async () => { await launch(page); });`)).toEqual([]);
  });

  it("exempts only a test tagged @soak, not one whose body or other options mention it", () => {
    expect(lint(`${preamble}test("a", async () => {\n// not @soak\nawait launch(page);\n});`)).toEqual(["a"]);
    expect(lint(`${preamble}test("b", { tag: "@fast" }, async () => { await launch(page); });`)).toEqual(["b"]);
    expect(lint(`${preamble}test("c", { tag: ["@soak"] }, async () => { await launch(page); });`)).toEqual([]);
  });
});

describe("the allowlist option", () => {
  const list = JSON.parse(readFileSync(allowlistPath, "utf8")) as Record<string, string>;
  const [spec, title] = Object.keys(list)
    .find((key) => !/["\\$]/.test(key))!
    .split("::");

  /** Lints a fixture named like an allowlisted spec; `undefined` leaves the rule on its default option. */
  function lintAsListedSpec(allowlist: false | undefined): string[] {
    const directory = mkdtempSync(join(tmpdir(), "test-real-time-listed-"));
    mkdirSync(join(directory, "tests"));
    const file = join(directory, spec);
    writeFileSync(file, `${preamble}test("${title}", async () => { await launch(page); });\ntest("not listed", async () => { await launch(page); });`);
    return reportedKeys([file], allowlist);
  }

  it("uses the project allowlist when no option is given", () => {
    expect(lintAsListedSpec(undefined)).toEqual([`${spec}::not listed`]);
  });

  it("ignores the project allowlist when the option is false", () => {
    expect(lintAsListedSpec(false)).toEqual([`${spec}::${title}`, `${spec}::not listed`]);
  });
});

describe("the real-time allowlist", () => {
  const allowlist = JSON.parse(readFileSync(allowlistPath, "utf8")) as Record<string, string>;
  const specs = readdirSync(join(appRoot, "tests"))
    .filter((name) => name.endsWith(".spec.ts"))
    .map((name) => join(appRoot, "tests", name));
  const reported = reportedKeys(specs, false);

  it("has a reason on every entry", () => {
    expect(Object.entries(allowlist).filter(([, reason]) => reason.trim().length === 0)).toEqual([]);
  });

  it("lists every test that runs a fight on a free-running clock", () => {
    expect(reported.filter((key) => allowlist[key] === undefined)).toEqual([]);
  });

  it("has no stale entry: each key still matches a reported test", () => {
    expect(Object.keys(allowlist).filter((key) => !reported.includes(key))).toEqual([]);
  });
});
