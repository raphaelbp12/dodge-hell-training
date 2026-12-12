// Oxlint JS plugin: keeps ambient entropy and wall-clock time out of the
// simulation core (plan V22 A02; seed determinism G13, and the project rule
// against a second simulation clock). Everything the core needs comes from the
// seeded random source or the fixed step, so these calls are reported:
//
//   Math.random(), Date.now(), new Date() with no arguments,
//   performance.now(), crypto.getRandomValues(), crypto.randomUUID()
//
// A legitimate use keeps an inline `oxlint-disable-next-line` comment that
// states its reason and decision ID.
//
// JS plugins are alpha in oxlint and not covered by semver; the lockfile pins
// the oxlint version this plugin was written against.

const FORBIDDEN_CALLS = new Map([
  ["Math", new Set(["random"])],
  ["Date", new Set(["now"])],
  ["performance", new Set(["now"])],
  ["crypto", new Set(["getRandomValues", "randomUUID"])],
]);

/**
 * The static name of a property key, or null when it is computed from a
 * variable. `Math["random"]()` and Math[`random`]() are the same call as
 * `Math.random()`. Each rule file is a standalone plugin, so this is the same
 * helper as in test-pixel-reads.js and test-strictness.js.
 */
function keyName(key, computed) {
  if (!computed && key.type === "Identifier") return key.name;
  if (key.type === "Literal" && typeof key.value === "string") return key.value;
  if (key.type === "TemplateLiteral" && key.expressions.length === 0)
    return key.quasis[0].value.cooked;
  return null;
}

const noAmbientEntropy = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow ambient entropy and wall-clock reads in the simulation core.",
    },
  },
  create(context) {
    return {
      CallExpression(node) {
        const callee = node.callee;
        if (callee.type !== "MemberExpression") return;
        const method = keyName(callee.property, callee.computed);
        if (FORBIDDEN_CALLS.get(callee.object.name)?.has(method))
          context.report({
            node,
            message: `${callee.object.name}.${method}() reads ambient entropy or time. Use the seeded random source or the fixed simulation step (G13).`,
          });
      },
      NewExpression(node) {
        if (
          node.callee.type === "Identifier" &&
          node.callee.name === "Date" &&
          node.arguments.length === 0
        )
          context.report({
            node,
            message:
              "new Date() with no arguments reads the wall clock. Pass an explicit timestamp or use the fixed simulation step (G13).",
          });
      },
    };
  },
};

export default {
  meta: { name: "determinism" },
  rules: {
    "no-ambient-entropy": noAmbientEntropy,
  },
};
