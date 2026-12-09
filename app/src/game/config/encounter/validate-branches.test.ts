import { describe, expect, test } from "vitest";
import { unsafeFixture } from "../../../test/fixture";
import { ENCOUNTER_CONFIG, encounterConfigOf, validateAttackSpec, validateEncounterConfig } from "../encounter";
import type { AttackSpec, EncounterConfig } from "../encounter";

const queen = encounterConfigOf("killer-bee-queen");
const base: EncounterConfig = {
  ...ENCOUNTER_CONFIG,
  projectiles: { ...ENCOUNTER_CONFIG.projectiles, ...queen.projectiles },
};
const bulletId = Object.keys(base.projectiles).find((id) => base.projectiles[id].type === "bullet")!;
const attack = (pattern: object): AttackSpec =>
  unsafeFixture<AttackSpec>({
    id: "t",
    projectileId: bulletId,
    tuningSource: "t",
    cadence: { shotsPerBurst: 1, shotIntervalSeconds: 0.1, cooldownAfterLastShotSeconds: 1, initialDelaySeconds: 0 },
    pattern,
  });
const ring = (extra: object) =>
  attack({
    kind: "ring",
    arms: 4,
    aim: "player",
    emitterRadiusTiles: 0,
    clockwiseDegreesPerSecond: 0,
    initialPhaseRadians: 0,
    ...extra,
  });
const scatter = (extra: object) =>
  attack({ kind: "scatter", shots: 3, coneDegrees: 90, aim: "player", emitterRadiusTiles: 0, ...extra });
const rejects = (a: AttackSpec, message: string) =>
  expect(() => validateAttackSpec(base, a)).toThrow(message);

describe("pattern shape branches", () => {
  test("a ring authors aim front and offsetDegrees together", () => {
    rejects(ring({ aim: "front" }), "must be authored together");
    rejects(ring({ offsetDegrees: 5 }), "must be authored together");
    rejects(ring({ aim: "front", offsetDegrees: Number.NaN }), "offsetDegrees must be finite");
    expect(() => validateAttackSpec(base, ring({ aim: "front", offsetDegrees: 5 }))).not.toThrow();
  });

  test("a scatter's offset choices exclude a cone and must be finite and non-empty", () => {
    rejects(scatter({ offsetChoicesDegrees: [0, 10] }), "both coneDegrees and offsetChoicesDegrees");
    const choices = (offsetChoicesDegrees: number[]) => scatter({ coneDegrees: undefined, offsetChoicesDegrees });
    rejects(choices([]), "non-empty list of finite angles");
    rejects(choices([0, Number.NaN]), "non-empty list of finite angles");
    expect(() => validateAttackSpec(base, choices([0, 10]))).not.toThrow();
  });
});

describe("square-loop movement", () => {
  test("its first turn must come after movement starts", () => {
    const loop = (startAfterSeconds: number, firstTurnAfterSeconds: number): EncounterConfig => {
      const config = structuredClone(base) as unknown as {
        archetypes: Record<string, { phases: { movement: unknown }[] }>;
        primaryArchetypeId: string;
      };
      config.archetypes[config.primaryArchetypeId].phases[0].movement = {
        kind: "square-loop",
        speedFromInitialOwnerDistancePerSecond: 0.6,
        startAfterSeconds,
        firstTurnAfterSeconds,
        turnIntervalSeconds: 1,
      };
      return config as unknown as EncounterConfig;
    };
    expect(() => validateEncounterConfig(loop(2, 1))).toThrow("first turn must be after movement starts");
    expect(() => validateEncounterConfig(loop(2, 2))).toThrow("first turn must be after movement starts");
  });
});
