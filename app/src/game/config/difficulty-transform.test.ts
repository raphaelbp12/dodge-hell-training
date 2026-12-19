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
const gaps = (bursts: readonly (readonly number[])[]) => {
  const flat = bursts.flat();
  return flat.slice(1).map((offset, i) => offset - flat[i]);
};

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

// Step 156.4: marked attacks.
const POND = "phase-3-pond-barrage";
const BARRAGE = "blue-ball-spiral-cw";

test("marks are unchanged at 1 and scale their gaps about the earliest offset", () => {
  const baseline = phaseOf(QUEEN, POND);
  const anchor = Math.min(...baseline.attacks.flatMap((a) => a.marks?.bursts.flat() ?? []));
  expect(anchor).toBe(1.467);
  const scaled = phaseOf(applyDifficultyMultipliers(QUEEN, only("fireRateMultiplier", 1.25)), POND);
  const slower = phaseOf(applyDifficultyMultipliers(QUEEN, only("fireRateMultiplier", 0.75)), POND);
  for (const attack of baseline.attacks) {
    const flat = attack.marks!.bursts.flat();
    const fast = attackOf(scaled, attack.id).marks!.bursts.flat();
    const slow = attackOf(slower, attack.id).marks!.bursts.flat();
    expect(fast).toHaveLength(flat.length);
    flat.forEach((offset, i) => {
      expect(fast[i]).toBeCloseTo(anchor + (offset - anchor) / 1.25, 9);
      expect(slow[i]).toBeCloseTo(anchor + (offset - anchor) / 0.75, 9);
    });
  }
  const bursts = attackOf(baseline, BARRAGE).marks!.bursts;
  const fastBursts = attackOf(scaled, BARRAGE).marks!.bursts;
  expect(fastBursts.map((b) => b.length)).toEqual(bursts.map((b) => b.length));
  gaps(bursts).forEach((gap, i) => expect(gaps(fastBursts)[i]).toBeCloseTo(gap / 1.25, 9));
  expect(attackOf(scaled, "white-bomb-compass-ring").marks!.bursts[0][0]).toBe(1.467);
  for (const offsets of [attackOf(scaled, BARRAGE).marks!.bursts.flat(), attackOf(slower, BARRAGE).marks!.bursts.flat()]) {
    expect(offsets.every((o, i) => o >= 0 && (i === 0 || o >= offsets[i - 1]))).toBe(true);
  }
});

test("the derived period of a scaled segment is below the baseline's", async () => {
  const { derivedMarkPeriod } = await import("../simulation/marks");
  const base = derivedMarkPeriod(phaseOf(QUEEN, POND).attacks)!;
  expect(derivedMarkPeriod(phaseOf(applyDifficultyMultipliers(QUEEN, only("fireRateMultiplier", 1.25)), POND).attacks)!).toBeLessThan(base);
  expect(derivedMarkPeriod(phaseOf(applyDifficultyMultipliers(QUEEN, only("fireRateMultiplier", 0.75)), POND).attacks)!).toBeGreaterThan(base);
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
  const phase = QUEEN.archetypes[QUEEN.primaryArchetypeId].phases.find((p) => p.subPhases?.some((s) => s.attacks.some((a) => a.marks)))!;
  const scaled = applyDifficultyMultipliers(QUEEN, only("fireRateMultiplier", 2)).archetypes[QUEEN.primaryArchetypeId].phases.find((p) => p.id === phase.id)!;
  for (const [index, sub] of phase.subPhases!.entries()) {
    const marked = sub.attacks.filter((a) => a.marks);
    if (marked.length === 0) continue;
    const anchor = Math.min(...marked.flatMap((a) => a.marks!.bursts.flat()));
    for (const attack of marked)
      expect(attackOf(scaled.subPhases![index] as unknown as PhaseSpec, attack.id).marks!.bursts.flat()[0]).toBeCloseTo(
        anchor + (attack.marks!.bursts[0][0] - anchor) / 2,
        9,
      );
    expect(scaled.subPhases![index].durationSeconds).toBe(sub.durationSeconds);
  }
});

test("a rest keeps its length at every multiplier", () => {
  const primary = QUEEN.archetypes[QUEEN.primaryArchetypeId];
  const [first, ...rest] = primary.phases;
  const withRest: EncounterConfig = {
    ...QUEEN,
    archetypes: { ...QUEEN.archetypes, [QUEEN.primaryArchetypeId]: { ...primary, phases: [{ ...first, restSeconds: 5.4 }, ...rest] } },
  };
  const result = applyDifficultyMultipliers(withRest, { fireRateMultiplier: 2, damageMultiplier: 2, healthMultiplier: 2 });
  expect(result.archetypes[QUEEN.primaryArchetypeId].phases[0].restSeconds).toBe(5.4);
});
