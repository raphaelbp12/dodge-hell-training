// Oxlint JS plugin: keeps browser specs deterministic (plan V37 D-37-7, D-37-8,
// D-37-10). Both rules answer the SAFE-44 flake, where a whole-canvas colour
// scan matched an enemy's health bar instead of the player's.
//
// - no-get-image-data: a spec reads canvas pixels only through
//   `readCanvasPixels` in tests/canvas-pixels.ts, which takes a region. That
//   helper is not a `*.spec.ts` file, so it is the one place the call lives.
//   There is no escape comment.
// - no-wait-for-timeout: a fixed sleep passes or fails with machine speed.
//   Wait on observable state (a poll, `stepUntil`, `waitAnimationFrames`).

/** A rule that reports every call of `<expr>.<name>(...)`. */
function bannedCall(name, message) {
  return {
    meta: { type: "problem", docs: { description: message } },
    create(context) {
      return {
        CallExpression(node) {
          const { callee } = node;
          if (
            callee.type === "MemberExpression" &&
            callee.property.type === "Identifier" &&
            callee.property.name === name
          )
            context.report({ node, message });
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
