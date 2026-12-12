import { defineConfig, mergeConfig } from "vitest/config";
import { MUTATION_DOM_TESTS, SLOW_TEST_NAMES } from "./stryker.config.mjs";
import viteConfig from "./vite.config.ts";

// Property tests draw a fresh seed per run; a fixed one keeps every mutant run
// comparable with the baseline (plan V22 A15). Reproduce a CI failure with
// FC_SEED instead.
process.env.FC_SEED ??= "20261116";
// Fewer runs per property: each mutant re-runs every property that covers it.
process.env.FC_NUM_RUNS ??= "10";

// Stryker runs the node tests and, in the `dom` project, only the component
// tests beside a mutated module (MUTATION_DOM_TESTS): the rest of the DOM
// project and the simulated soak do not take part.
export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      testTimeout: 60000,
      // The slow runs named in SLOW_TEST_NAMES are skipped. The mutated core is
      // covered by the faster unit and property tests, and the slow runs still
      // run in `npm test`.
      testNamePattern: "^(?!.*(?:" + SLOW_TEST_NAMES.join("|") + ")).*$",
      projects: [
        {
          extends: true,
          test: {
            name: "node",
            environment: "node",
            include: ["src/**/*.test.ts"],
            exclude: [
              "src/**/*.soak.test.ts",
              "node_modules/**",
              // Contract and robustness suites re-load whole data sets hundreds of
              // times; instrumented they cost minutes per mutant. They run in `npm test`.
              "src/game/config/data.property.test.ts",
              "src/game/config/data-contract.test.ts",
              "src/game/config/rules-fingerprint.test.ts",
              "src/research/export-contract.test.ts",
              "src/research/persistence-contract.test.ts",
              "src/research/study.property.test.ts",
            ],
          },
        },
        {
          extends: true,
          test: {
            name: "dom",
            environment: "jsdom",
            include: MUTATION_DOM_TESTS,
            setupFiles: ["./src/test/setup.ts"],
            css: { include: /\.module\.css$/ },
          },
        },
      ],
    },
  }),
);
