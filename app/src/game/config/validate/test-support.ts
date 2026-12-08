import { expect } from "vitest";

export const CATALOG_IDS = new Set(["crystal-worm-child-shard"]);

export const VALID_ATTACK = {
  id: "spiral-shards",
  projectile: "crystal-worm-child-shard",
  tuningSource: "approved-v3",
  pattern: {
    kind: "ring",
    arms: 6,
    emitterRadiusTiles: 0.35,
    initialPhaseDegrees: 0,
    clockwiseDegreesPerSecond: 45,
  },
  cadence: {
    shotsPerBurst: 11,
    shotIntervalSeconds: 0.19,
    cooldownAfterLastShotSeconds: 3,
    initialDelaySeconds: 2,
  },
};

export const rejection = (path: string, reason: string) => `Authored data ${path} ${reason}`;

// Mutation-kill tests for data.ts. Each rejection is asserted at the exact
// authored path, so a different later check cannot satisfy the test.

export const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

export function messageOf(action: () => unknown): string {
  try {
    action();
  } catch (error) {
    expect(error).toBeInstanceOf(RangeError);
    return (error as Error).message;
  }
  throw new Error("expected the action to throw");
}

export function expectRejectedAt(action: () => unknown, path: string): void {
  expect(messageOf(action).startsWith(`Authored data ${path} `)).toBe(true);
}

export type Json = Record<string, any>;
