import { defineConfig, mergeConfig } from "vitest/config";
import { LINT_RULES } from "./stryker.config.mjs";
import viteConfig from "./vite.config.ts";

// The `lint` mutation shard (LINT_SHARD_OPTIONS in stryker.config.mjs) runs
// only the test beside each mutated rule.
export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      name: "node",
      environment: "node",
      include: LINT_RULES.map((rule) => rule.replace(/\.js$/, ".test.ts")),
      setupFiles: ["./lint/mutation-setup.ts"],
      testTimeout: 60000,
    },
  }),
);
