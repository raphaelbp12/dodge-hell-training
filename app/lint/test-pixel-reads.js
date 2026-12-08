// Oxlint JS plugin: keeps browser specs deterministic (plan V37 D-37-7, D-37-8,
// D-37-10). Both rules answer the SAFE-44 flake, where a whole-canvas colour
// scan matched an enemy's health bar instead of the player's.
//
// - no-get-image-data: a spec reads canvas pixels only through
//   `readCanvasPixels` in tests/canvas-pixels.ts, which takes a region. That
//   helper is not a `*.spec.ts` file, so it is the one place the call lives.
// - no-wait-for-timeout: a fixed sleep passes or fails with machine speed.
//   Wait on observable state (a poll, `stepUntil`, `waitAnimationFrames`).
//
// The only escape from either rule is an `oxlint-disable-next-line` comment
// with a written reason. Today it is used on the two @soak waits in
// tests/soak.spec.ts, whose fixed real-time interval is what they measure.

/** The static name of a property key, or null when it is computed from a variable. */
function keyName(key, computed) {
  if (!computed && key.type === "Identifier") return key.name;
  if (key.type === "Literal" && typeof key.value === "string") return key.value;
  if (key.type === "TemplateLiteral" && key.expressions.length === 0)
    return key.quasis[0].value.cooked;
  return null;
}

/**
 * A rule that reports every reference to the member `name`: `x.name`,
 * `x["name"]`, `x?.name`, `x.name.call(...)`, `(0, x.name)(...)` (all member
 * accesses) and `const { name } = x` (a destructuring key).
 */
function bannedCall(name, message) {
  return {
    meta: { type: "problem", docs: { description: message } },
    create(context) {
      return {
        MemberExpression(node) {
          if (keyName(node.property, node.computed) === name)
            context.report({ node, message });
        },
        // Property inside an ObjectPattern; an object literal key is not a read.
        ObjectPattern(node) {
          for (const property of node.properties)
            if (
              property.type === "Property" &&
              keyName(property.key, property.computed) === name
            )
              context.report({ node: property, message });
        },
      };
    },
  };
}

export default {
  meta: { name: "test-pixel-reads" },
  rules: {
    "no-get-image-data": bannedCall(
      "getImageData",
      "Read canvas pixels through readCanvasPixels (tests/canvas-pixels.ts), which scopes the read to a region; a raw getImageData scan can match another entity's pixels (SAFE-44).",
    ),
    "no-wait-for-timeout": bannedCall(
      "waitForTimeout",
      "A fixed wait depends on machine speed: wait on observable state (expect.poll, stepUntil, waitAnimationFrames).",
    ),
  },
};
