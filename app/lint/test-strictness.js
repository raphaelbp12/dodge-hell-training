// Oxlint JS plugin: rules that keep test assertions specific.
//
// - no-bare-to-throw: `toThrow()` with no argument passes when any error is
//   thrown, so deleting the check under test went unnoticed when a different
//   check threw instead (quality report 2026-11-18, item 2.2). Pass the error
//   class or a message/path pattern that identifies which check fired.
//   `.not.toThrow()` is exempt: it asserts that nothing threw.

const THROW_MATCHERS = new Set(["toThrow", "toThrowError"]);

/**
 * The static name of a property key, or null when it is computed from a
 * variable: `x["toThrow"]()` is the same call as `x.toThrow()`. Each rule file
 * is a standalone plugin, so this is the same helper as in test-pixel-reads.js
 * and determinism.js.
 */
function keyName(key, computed) {
  if (!computed && key.type === "Identifier") return key.name;
  if (key.type === "Literal" && typeof key.value === "string") return key.value;
  if (key.type === "TemplateLiteral" && key.expressions.length === 0)
    return key.quasis[0].value.cooked;
  return null;
}

/** True when `node` is `<expr>.not`. */
const isNot = (node) =>
  node?.type === "MemberExpression" &&
  keyName(node.property, node.computed) === "not";

const noBareToThrow = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Require toThrow/toThrowError to name the expected error class or message.",
    },
  },
  create(context) {
    return {
      CallExpression(node) {
        const { callee } = node;
        if (callee.type !== "MemberExpression") return;
        const matcher = keyName(callee.property, callee.computed);
        if (
          !THROW_MATCHERS.has(matcher) ||
          node.arguments.length > 0 ||
          isNot(callee.object)
        )
          return;
        context.report({
          node,
          message: `${matcher}() with no argument passes on any error: pass the error class or a message pattern that identifies the check.`,
        });
      },
    };
  },
};

export default {
  meta: { name: "test-strictness" },
  rules: { "no-bare-to-throw": noBareToThrow },
};
