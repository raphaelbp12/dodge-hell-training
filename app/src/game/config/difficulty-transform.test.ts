import { expect, test } from "vitest";
import { DIFFICULTY_IDS } from "./difficulties";
import { applyDifficulty, applyDifficultyMultipliers, type DifficultyMultipliers } from "./difficulty-transform";
import { ENCOUNTER_CONFIGS, encounterConfigOf } from "./encounter";
import type { AttackSpec, EncounterConfig, PhaseSpec } from "./encounter/types";

// Plan V54 steps 156.3 and 156.4: the pure difficulty transform.
const ONE: DifficultyMultipliers = { fireRateMultiplier: 1, damageMultiplier: 1, healthMultiplier: 1 };
const only = (key: keyof DifficultyMultipliers, value: number): DifficultyMultipliers => ({ ...ONE, [key]: value });
const QUEEN = encounterConfigOf("killer-bee-queen");

const attackOf = (phase: PhaseSpec, id: string): AttackSpec => phase.attacks.find((a) => a.id === id)!;
const phaseOf = (config: EncounterConfig, id: string): PhaseSpec =>
  config.archetypes[config.primaryArchetypeId].phases.find((p) => p.id === id)!;
// The Crystal Worm is the one shipped configuration with a single archetype of its own, so hand-built fixtures start from it.
const cadenced = (cadence: object, extra: object = {}): EncounterConfig => {
  const base = encounterConfigOf("crystal-worm");
  const primary = base.archetypes[base.primaryArchetypeId];
  const [first, ...rest] = primary.phases;
  const attack = { ...first.attacks[0], marks: undefined, cadence } as unknown as AttackSpec;
  return {
    ...base,
    archetypes: {
      ...base.archetypes,
      [base.primaryArchetypeId]: { ...primary, phases: [{ ...first, attacks: [attack], ...extra }, ...rest] },
    },
  };
};
const firstAttack = (config: EncounterConfig) => config.archetypes[config.primaryArchetypeId].phases[0].attacks[0];

test("a scaled cadence or marks block that fails the authored timing rules is rejected", () => {
  const bad = { fireRateMultiplier: Number.POSITIVE_INFINITY, damageMultiplier: 1, healthMultiplier: 1 };
  expect(() => applyDifficultyMultipliers(QUEEN, bad)).toThrow(/Authored data/);
});

test("a scaled damage that is not a finite whole number is rejected, and so is a health that is not positive", () => {
  expect(() => applyDifficultyMultipliers(QUEEN, only("damageMultiplier", Number.NaN))).toThrow(/damage/i);
  expect(() => applyDifficultyMultipliers(QUEEN, only("damageMultiplier", -1))).toThrow(/damage/i);
  expect(() => applyDifficultyMultipliers(QUEEN, only("healthMultiplier", 0.0001))).toThrow(/health/i);
  expect(() => applyDifficultyMultipliers(QUEEN, only("healthMultiplier", Number.NaN))).toThrow(/health/i);
});

test.each(Object.keys(ENCOUNTER_CONFIGS))("%s is unchanged at multipliers of 1", (id) => {
  const config = ENCOUNTER_CONFIGS[id];
  expect(applyDifficultyMultipliers(config, ONE)).toEqual(config);
});

test("the named levels read the data file: normal is the identity", () => {
  for (const id of Object.keys(ENCOUNTER_CONFIGS))
    expect(applyDifficulty(ENCOUNTER_CONFIGS[id], id, "normal")).toEqual(ENCOUNTER_CONFIGS[id]);
  expect(DIFFICULTY_IDS).toContain("hard");
});

test("the input is never mutated", () => {
  const before = structuredClone(QUEEN);
  applyDifficultyMultipliers(QUEEN, { fireRateMultiplier: 1.25, damageMultiplier: 1.25, healthMultiplier: 1.25 });
  expect(QUEEN).toEqual(before);
});

test("damage scales projectiles, contact damage and phase overrides, rounded to whole HP", () => {
  const result = applyDifficultyMultipliers(QUEEN, only("damageMultiplier", 1.5));
  for (const [id, projectile] of Object.entries(QUEEN.projectiles))
    expect(result.projectiles[id].damageHp).toBe(Math.round(projectile.damageHp * 1.5));
  for (const [id, archetype] of Object.entries(QUEEN.archetypes)) {
    expect(result.archetypes[id].contactDamageHp).toBe(Math.round(archetype.contactDamageHp * 1.5));
    expect(result.archetypes[id].health).toEqual(archetype.health);
  }
  const config = cadenced({ ...(firstAttack(cadenced({})).cadence as object) }, { contactDamageHp: 7 });
  expect(applyDifficultyMultipliers(config, only("damageMultiplier", 1.5)).archetypes[config.primaryArchetypeId].phases[0].contactDamageHp).toBe(11);
});

test("health scales only archetypes that have it, rounded, and leaves phase thresholds alone", () => {
  const result = applyDifficultyMultipliers(QUEEN, only("healthMultiplier", 0.75));
  const primary = QUEEN.archetypes[QUEEN.primaryArchetypeId];
  expect(result.archetypes[QUEEN.primaryArchetypeId].health!.maxHealthHp).toBe(Math.round(primary.health!.maxHealthHp * 0.75));
  expect(result.archetypes[QUEEN.primaryArchetypeId].phases.map((p) => p.enterAtHpFraction)).toEqual(
    primary.phases.map((p) => p.enterAtHpFraction),
  );
  expect(result.projectiles).toEqual(QUEEN.projectiles);
  for (const [id, archetype] of Object.entries(QUEEN.archetypes))
    if (archetype.health === undefined) expect(result.archetypes[id].health).toBeUndefined();
});

test("health scales self-heal and heal-per-living-minion amounts for easy, normal and hard", () => {
  const expectedByDifficulty = { easy: [5625, 450], normal: [7500, 600], hard: [9375, 750] } as const;
  for (const [difficulty, [beehemothHeal, queenHeal]] of Object.entries(expectedByDifficulty) as [
    keyof typeof expectedByDifficulty,
    readonly [number, number],
  ][]) {
    const result = applyDifficulty(QUEEN, "killer-bee-queen", difficulty);
    const queen = result.archetypes["killer-bee-queen"]!;
    expect(queen.phases[6]!.healPerLivingMinion).toEqual({
      archetypeIds: ["adolescent-yellow-beehemoth", "adolescent-red-beehemoth", "adolescent-blue-beehemoth"],
      amountHp: queenHeal,
      firstAfterSeconds: 1,
      everySeconds: 10,
    });
    for (const colour of ["yellow", "red", "blue"] as const) {
      const beehemoth = result.archetypes[`adolescent-${colour}-beehemoth`]!;
      expect(beehemoth.selfHeal).toEqual({
        amountHp: beehemothHeal,
        atHpFractions: [0.75, 0.5, 0.25],
      });
    }
  }
});

test("health scaling leaves variants unchanged and rejects a heal amount that rounds to zero", () => {
  const result = applyDifficultyMultipliers(QUEEN, only("healthMultiplier", 1.25));
  const baselineQueen = QUEEN.archetypes["killer-bee-queen"]!;
  expect(result.archetypes["killer-bee-queen"]!.phases[1]!.variants).toEqual(
    baselineQueen.phases[1]!.variants,
  );
  expect(result.archetypes["killer-bee-queen"]!.phases[7]).toEqual(baselineQueen.phases[7]);
  expect(() => applyDifficultyMultipliers(QUEEN, only("healthMultiplier", 0.0001))).toThrow(
    /health/i,
  );
});

test("fire rate divides the fixed cooldowns and nothing else on the cadence", () => {
  const cadence = { shotsPerBurst: 2, shotIntervalSeconds: 0.2, cooldownChoicesSeconds: [1, 2], initialDelaySeconds: 0.5 };
  expect(firstAttack(applyDifficultyMultipliers(cadenced(cadence), only("fireRateMultiplier", 2))).cadence).toEqual({
    ...cadence,
    cooldownChoicesSeconds: [0.5, 1],
  });
  const single = { shotsPerBurst: 1, shotIntervalSeconds: 0.1, cooldownAfterLastShotSeconds: 3, initialDelaySeconds: 0 };
  expect(firstAttack(applyDifficultyMultipliers(cadenced(single), only("fireRateMultiplier", 1.5))).cadence).toMatchObject({
    cooldownAfterLastShotSeconds: 2,
    initialDelaySeconds: 0,
  });
});

test("a cooldown ramp keeps its timing while its cooldowns scale", () => {
  const ramp = { startSeconds: 4, shortenSecondsPerSecond: 0.1, maxShortenSeconds: 1 };
  const step = { startSeconds: 2, everySeconds: 3, shortenSeconds: 0.5, maxShortenSeconds: 1 };
  const base = { shotsPerBurst: 1, shotIntervalSeconds: 0.1, cooldownAfterLastShotSeconds: 4, initialDelaySeconds: 0 };
  const scaledRamp = firstAttack(applyDifficultyMultipliers(cadenced({ ...base, cooldownRamp: ramp }), only("fireRateMultiplier", 2))).cadence as any;
  expect(scaledRamp.cooldownRamp).toEqual({ startSeconds: 4, shortenSecondsPerSecond: 0.05, maxShortenSeconds: 0.5 });
  const scaledStep = firstAttack(applyDifficultyMultipliers(cadenced({ ...base, cooldownStepRamp: step }), only("fireRateMultiplier", 2))).cadence as any;
  expect(scaledStep.cooldownStepRamp).toEqual({ startSeconds: 2, everySeconds: 3, shortenSeconds: 0.25, maxShortenSeconds: 0.5 });
});

test("a probabilistic cadence divides only its attempt interval", () => {
  const cadence = { kind: "probabilistic", initialDelaySeconds: 1, attemptEverySeconds: 2, successChance: 0.5, shotDelaySeconds: 0.5 };
  expect(firstAttack(applyDifficultyMultipliers(cadenced(cadence), only("fireRateMultiplier", 2))).cadence).toEqual({
    ...cadence,
    attemptEverySeconds: 1,
  });
});

test("a result the validator rejects throws instead of returning", () => {
  const cadence = { kind: "probabilistic", initialDelaySeconds: 1, attemptEverySeconds: 2, successChance: 0.5, shotDelaySeconds: 1.5 };
  expect(() => applyDifficultyMultipliers(cadenced(cadence), only("fireRateMultiplier", 2))).toThrow(RangeError);
  expect(() => applyDifficultyMultipliers(cadenced(cadence), ONE)).not.toThrow();
});

test("a shipped configuration whose baseline fails validation only on its own known violation still transforms", () => {
  const loom = encounterConfigOf("loom");
  expect(() => applyDifficultyMultipliers(loom, ONE)).not.toThrow();
  expect(() => applyDifficultyMultipliers(loom, { fireRateMultiplier: 1.25, damageMultiplier: 1.25, healthMultiplier: 1.25 })).not.toThrow();
});

// Step 156.4: marked and cadenced attacks. Plan V61: the Queen's phase 6 has
// five finite early cadences and the periodic marked late ring.
const NESTS = "phase-6-nests";
const BARRAGE = "machine-gun";

test("the marked late ring scales its period about its unchanged anchor, and the early cadences scale their cooldowns", () => {
  const baseline = phaseOf(QUEEN, NESTS);
  const marked = baseline.attacks.filter((attack) => attack.marks !== undefined);
  expect(marked.map((attack) => attack.id)).toEqual([BARRAGE]);
  const anchor = Math.min(...marked.flatMap((attack) => attack.marks!.bursts.flat()));
  expect(anchor).toBe(5.8);
  const scaled = phaseOf(applyDifficultyMultipliers(QUEEN, only("fireRateMultiplier", 1.25)), NESTS);
  const slower = phaseOf(applyDifficultyMultipliers(QUEEN, only("fireRateMultiplier", 0.75)), NESTS);
  for (const attack of marked) {
    const flat = attack.marks!.bursts.flat();
    const fast = attackOf(scaled, attack.id).marks!.bursts.flat();
    const slow = attackOf(slower, attack.id).marks!.bursts.flat();
    expect(fast).toHaveLength(flat.length);
    flat.forEach((offset, i) => {
      expect(fast[i]).toBeCloseTo(anchor + (offset - anchor) / 1.25, 9);
      expect(slow[i]).toBeCloseTo(anchor + (offset - anchor) / 0.75, 9);
    });
    expect(attackOf(scaled, attack.id).marks!.periodSeconds).toBeCloseTo(0.2 / 1.25, 9);
    expect(attackOf(slower, attack.id).marks!.periodSeconds).toBeCloseTo(0.2 / 0.75, 9);
  }
  for (const attack of baseline.attacks.filter((entry) => entry.marks === undefined)) {
    const fast = attackOf(scaled, attack.id);
    const slow = attackOf(slower, attack.id);
    expect(fast.marks).toBeUndefined();
    expect(fast.cadence).toMatchObject({
      shotsPerBurst: 2,
      shotIntervalSeconds: 0.2,
      initialDelaySeconds: attack.cadence!.initialDelaySeconds,
      cooldownAfterLastShotSeconds: 100 / 1.25,
    });
    expect(slow.cadence).toMatchObject({
      shotsPerBurst: 2,
      shotIntervalSeconds: 0.2,
      initialDelaySeconds: attack.cadence!.initialDelaySeconds,
      cooldownAfterLastShotSeconds: 100 / 0.75,
    });
  }
  expect(attackOf(scaled, "machine-gun-1-shot").cadence).toMatchObject({ initialDelaySeconds: 3.8 });
});

test("the derived period of a scaled segment is below the baseline's", async () => {
  const { derivedMarkPeriod } = await import("../simulation/marks");
  const base = encounterConfigOf("crystal-worm");
  const primary = base.archetypes[base.primaryArchetypeId];
  const [first, ...rest] = primary.phases;
  const marked = { ...first.attacks[0], cadence: undefined, marks: { bursts: [[1], [2], [4]] } } as unknown as AttackSpec;
  const config: EncounterConfig = {
    ...base,
    archetypes: {
      ...base.archetypes,
      [base.primaryArchetypeId]: { ...primary, phases: [{ ...first, attacks: [marked], subPhases: null }, ...rest] },
    },
  };
  const periodOf = (cfg: EncounterConfig) =>
    derivedMarkPeriod(cfg.archetypes[base.primaryArchetypeId].phases[0].attacks)!;
  const baseline = periodOf(config);
  expect(periodOf(applyDifficultyMultipliers(config, only("fireRateMultiplier", 1.25)))).toBeLessThan(baseline);
  expect(periodOf(applyDifficultyMultipliers(config, only("fireRateMultiplier", 0.75)))).toBeGreaterThan(baseline);
});

test("an authored period and stop scale: the period by the multiplier, the stop like an offset", () => {
  const marks = { bursts: [[1], [2], [3]], periodSeconds: 6, stopAfterSeconds: 11 };
  const base = encounterConfigOf("crystal-worm");
  const primary = base.archetypes[base.primaryArchetypeId];
  const [first, ...rest] = primary.phases;
  const attack = { ...first.attacks[0], cadence: undefined, marks } as unknown as AttackSpec;
  const config = {
    ...base,
    archetypes: { ...base.archetypes, [base.primaryArchetypeId]: { ...primary, phases: [{ ...first, attacks: [attack], subPhases: null }, ...rest] } },
  };
  const result = firstAttack(applyDifficultyMultipliers(config, only("fireRateMultiplier", 2))).marks!;
  expect(result).toEqual({ bursts: [[1], [1.5], [2]], periodSeconds: 3, stopAfterSeconds: 6 });
});

test("a sub-phase scales against its own anchor, not its phase's", () => {
  // Plan V61's Queen has no sub-phases, so build a two-sub-phase fixture from
  // the single-archetype Crystal Worm: their marked bursts start at different
  // offsets and each must scale about its own first burst.
  const base = encounterConfigOf("crystal-worm");
  const primary = base.archetypes[base.primaryArchetypeId];
  const first = primary.phases[0];
  const marked = (id: string, bursts: number[][]) =>
    ({ ...first.attacks[0], id, cadence: undefined, marks: { bursts } }) as unknown as AttackSpec;
  const subPhase = (id: string, bursts: number[][], durationSeconds: number) => ({
    id,
    durationSeconds,
    telegraphSeconds: 0,
    invulnerableOnEnterSeconds: 0,
    movement: null,
    attacks: [marked(id, bursts)],
    spawns: null,
  });
  const phase = {
    ...first,
    subPhases: [
      subPhase("sub-a", [[1], [2], [4]], 5),
      subPhase("sub-b", [[2], [3], [5]], 7),
    ],
  };
  const config: EncounterConfig = {
    ...base,
    archetypes: {
      ...base.archetypes,
      [base.primaryArchetypeId]: { ...primary, phases: [phase, ...primary.phases.slice(1)] },
    },
  };
  const scaled = applyDifficultyMultipliers(config, only("fireRateMultiplier", 2)).archetypes[base.primaryArchetypeId].phases[0];
  expect(scaled.subPhases).toHaveLength(2);
  expect(attackOf(scaled.subPhases![0] as unknown as PhaseSpec, "sub-a").marks!.bursts.flat()).toEqual([1, 1.5, 2.5]);
  expect(attackOf(scaled.subPhases![1] as unknown as PhaseSpec, "sub-b").marks!.bursts.flat()).toEqual([2, 2.5, 3.5]);
  expect(scaled.subPhases!.map((sub) => sub.durationSeconds)).toEqual([5, 7]);
});
