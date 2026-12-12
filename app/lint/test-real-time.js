// Oxlint JS plugin: a new browser test must not run a fight on a free-running
// clock. Real-time fights race machine speed and flake in CI.
//
// no-real-time-fight reports, inside a `test(...)` / `test.only|fixme|skip|fail|slow(...)`
// callback (also when the test is generated in a loop):
//   - `launch(...)` / `finishCountdown(...)` without a literal `false` second argument
//     (the default `resumeClock = true` resumes the clock);
//   - any `<x>.clock.resume()`.
// Not detectable syntactically, so not checked: pressing Start or Enter to begin a
// fight without `installControlledClock`.
//
// Exempt: a title containing `@soak` (real time on purpose), and a test listed in
// lint/test-real-time-allowlist.json under "<spec path relative to app/>::<title>" with
// a reason. The list can only shrink: test-real-time.test.ts fails on a stale entry.
// Rule option `{ "allowlist": false | "<path>" }` disables or replaces the list (tests).
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const DEFAULT_ALLOWLIST = fileURLToPath(new URL("./test-real-time-allowlist.json", import.meta.url));
const TEST_MODIFIERS = new Set(["only", "fixme", "skip", "fail", "slow"]);
const MESSAGE =
  "This test leaves the fight on a free-running clock, which races machine speed. Pass `false` (launch(page, false) / finishCountdown(page, false)), do not call clock.resume(), and advance the simulation with stepUntil or page.clock.runFor. A real-time test needs an entry with a reason in lint/test-real-time-allowlist.json, or an @soak title.";

function isTestCallee(callee) {
  if (callee.type === "Identifier") return callee.name === "test";
  return (
    callee.type === "MemberExpression" &&
    !callee.computed &&
    callee.object.type === "Identifier" &&
    callee.object.name === "test" &&
    callee.property.type === "Identifier" &&
    TEST_MODIFIERS.has(callee.property.name)
  );
}

/** The title as written: a string's value, or a template literal's source between its backticks. */
function titleOf(node, sourceCode) {
  if (!node) return null;
  if (node.type === "Literal" && typeof node.value === "string") return node.value;
  if (node.type === "TemplateLiteral") return sourceCode.getText(node).slice(1, -1);
  return null;
}

function isFunction(node) {
  return node.type === "ArrowFunctionExpression" || node.type === "FunctionExpression";
}

function violation(node) {
  const callee = node.callee;
  if (callee.type === "Identifier" && (callee.name === "launch" || callee.name === "finishCountdown")) {
    const flag = node.arguments[1];
    return !(flag && flag.type === "Literal" && flag.value === false);
  }
  return (
    callee.type === "MemberExpression" &&
    !callee.computed &&
    callee.property.type === "Identifier" &&
    callee.property.name === "resume" &&
    callee.object.type === "MemberExpression" &&
    !callee.object.computed &&
    callee.object.property.type === "Identifier" &&
    callee.object.property.name === "clock"
  );
}

function loadAllowlist(option) {
  if (option === false) return {};
  const path = typeof option === "string" ? option : DEFAULT_ALLOWLIST;
  return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : {};
}

const noRealTimeFight = {
  meta: {
    type: "problem",
    docs: { description: MESSAGE },
    schema: [{ type: "object", properties: { allowlist: { type: ["boolean", "string"] } }, additionalProperties: false }],
  },
  create(context) {
    const allowlist = loadAllowlist(context.options[0]?.allowlist);
    const file = context.filename.replaceAll("\\", "/");
    const spec = file.includes("tests/") ? "tests/" + file.split("tests/").pop() : file;
    const titles = [];
    return {
      CallExpression(node) {
        if (isTestCallee(node.callee) && node.arguments.length >= 2 && isFunction(node.arguments[node.arguments.length - 1])) {
          const title = titleOf(node.arguments[0], context.sourceCode);
          if (title !== null) {
            // `{ tag: "@soak" }` in the details argument counts like @soak in the title.
            const tagged = node.arguments.some((argument) => argument.type === "ObjectExpression" && context.sourceCode.getText(argument).includes("@soak"));
            titles.push(tagged ? `${title} @soak` : title);
            return;
          }
        }
        const title = titles[titles.length - 1];
        if (title === undefined || title.includes("@soak") || !violation(node)) return;
        const key = `${spec}::${title}`;
        if (allowlist[key] === undefined) context.report({ node, message: `${MESSAGE} [[${key}]]` });
      },
      "CallExpression:exit"(node) {
        if (isTestCallee(node.callee) && node.arguments.length >= 2 && isFunction(node.arguments[node.arguments.length - 1]) && titleOf(node.arguments[0], context.sourceCode) !== null)
          titles.pop();
      },
    };
  },
};

export default {
  meta: { name: "test-real-time" },
  rules: { "no-real-time-fight": noRealTimeFight },
};
