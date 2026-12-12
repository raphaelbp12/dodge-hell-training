import { beforeEach } from "vitest";

// Setup file of the `lint` mutation shard only (vitest.mutation-lint.config.ts).
// Stryker activates a mutant in this process, but a rule under test runs in an
// oxlint child process. Instrumented code also reads the active mutant from
// this environment variable, which a child process inherits.
const ACTIVE_MUTANT = "__STRYKER_ACTIVE_MUTANT__";

beforeEach(() => {
  const stryker = (globalThis as Record<string, unknown>)["__stryker__"] as { activeMutant?: unknown } | undefined;
  if (stryker?.activeMutant === undefined) delete process.env[ACTIVE_MUTANT];
  else process.env[ACTIVE_MUTANT] = String(stryker.activeMutant);
});
