import { afterEach, describe, expect, test, vi } from "vitest";
import primaryData from "../data/enemies/crystal-worm-child-head.json";

// The debug panel only tunes a fixed- or list-cadence attack with one
// singular projectile; build.ts rejects any other shipped primary at load.
const FILE = "../data/enemies/crystal-worm-child-head.json";

const withPrimaryAttack = (change: (attack: Record<string, unknown>) => void) => () => {
  const data = structuredClone(primaryData) as any;
  change(data.phases[0].attacks[0]);
  return data;
};

describe("the debug-tunable primary attack guards", () => {
  afterEach(() => {
    vi.doUnmock(FILE);
    vi.resetModules();
  });

  test.each([
    [
      "a probabilistic cadence",
      withPrimaryAttack((attack) => {
        attack.cadence = {
          kind: "probabilistic",
          initialDelaySeconds: 1,
          attemptEverySeconds: 1,
          successChance: 0.5,
          shotDelaySeconds: 0.5,
        };
      }),
      /fixed or list cadence/,
    ],
    [
      "a projectile choice list instead of a singular projectile",
      withPrimaryAttack((attack) => {
        attack.projectileChoices = [attack.projectile];
        delete attack.projectile;
      }),
      /singular projectile/,
    ],
  ])("rejects %s", async (_name, broken, message) => {
    vi.resetModules();
    vi.doMock(FILE, () => ({ default: broken() }));
    await expect(import("./encounter")).rejects.toThrow(message);
  });

  test("the shipped primary attack passes both guards", async () => {
    vi.resetModules();
    await expect(import("./encounter")).resolves.toBeDefined();
  });
});
