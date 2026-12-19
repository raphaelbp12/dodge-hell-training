import { describe, expect, test } from "vitest";
import { validateArchetypes, validateProgression } from "../data";
import { type Json, expectRejectedAt } from "./test-support";

// -------------------------------------------------------------------- movement

describe("validateMovement and validateProgression results", () => {
  test("an unknown progression kind is rejected at its kind", () => {
    expectRejectedAt(() => validateProgression({ kind: "bogus" }, "p"), "p.kind");
  });
});

// ------------------------------------------------------------------ archetypes

describe("validateArchetypes", () => {
  const phase = (extra: Json = {}): Json => ({
    id: "p",
    enterAtHpFraction: 1,
    exitAfterSeconds: null,
    telegraphSeconds: 0,
    invulnerableOnEnterSeconds: 0,
    telegraphColor: "white",
    movement: { kind: "stationary" },
    progression: null,
    attacks: [],
    ...extra,
  });

  const archetype = (phases: Json[], extra: Json = {}): Json => ({
    spawnTiles: { x: 0, y: 0 },
    body: { shape: "beveled-octagon", widthTiles: 1, heightTiles: 1 },
    contactDamageHp: 0,
    contactConditions: [],
    contactArmorPiercing: false,
    contactCooldownSeconds: 0,
    blocksPlayer: false,
    phases,
    ...extra,
  });

  const load = (archetypes: Record<string, Json>, max = 12) =>
    validateArchetypes({ archetypes }, new Set(["proj"]), max);

  const one = (phases: Json[], extra: Json = {}) => load({ a: archetype(phases, extra) }).a;

  const ARCH = "enemies.archetypes.a";

  const spawn = (extra: Json = {}): Json => ({
    archetype: "a",
    count: 1,
    despawnOnExit: false,
    placement: { kind: "ring-around-owner", radiusTiles: 2 },
    ...extra,
  });

  test("keeps an authored initial heading and omits an absent one", () => {
    expect(one([phase()], { initialHeadingDegrees: 45 }).initialHeadingDegrees).toBe(45);
    expect(one([phase()])).not.toHaveProperty("initialHeadingDegrees");
  });

  test("keeps a none progression and a null one on a phase", () => {
    expect(one([phase()]).phases[0].progression).toBeNull();
    const none = one([phase({ progression: { kind: "none" } })]);
    expect(none.phases[0].progression).toEqual({ kind: "none" });
  });

  test("a sub-phase keeps its own movement, or null when absent or null", () => {
    const sub = (extra: Json = {}): Json => ({
      id: "s",
      durationSeconds: 1,
      telegraphSeconds: 0,
      invulnerableOnEnterSeconds: 0,
      attacks: [],
      ...extra,
    });
    const movements = one([
      phase({
        subPhases: [
          sub({ movement: { kind: "stationary" } }),
          sub(),
          sub({ movement: null }),
        ],
      }),
    ]).phases[0].subPhases!;
    expect(movements[0].movement).toEqual({ kind: "stationary" });
    expect(movements[1].movement).toBeNull();
    expect(movements[2].movement).toBeNull();
    expectRejectedAt(
      () => one([phase({ subPhases: [sub({ movement: "nope" })] })]),
      `${ARCH}.phases[0].subPhases[0].movement`,
    );
  });

  test("null sub-phases and null spawns on a phase become null", () => {
    const built = one([phase({ subPhases: null, spawns: null })]).phases[0];
    expect(built.subPhases).toBeNull();
    expect(built.spawns).toBeNull();
  });

  test("a spawn defaults startPhaseIndex to 0 and keeps both placements", () => {
    const built = one([
      phase({
        spawns: [
          spawn(),
          spawn({ placement: { kind: "arena-ring", ringRadiusFraction: 0.5 } }),
        ],
      }),
    ]).phases[0].spawns!;
    expect(built[0].startPhaseIndex).toBe(0);
    expect(built[0].placement).toEqual({ kind: "ring-around-owner", radiusTiles: 2 });
    expect(built[1].placement).toEqual({ kind: "arena-ring", ringRadiusFraction: 0.5 });
  });

  test("a spawn count may equal the minion cap but not exceed it", () => {
    expect(
      one([phase({ spawns: [spawn({ count: 12 })] })]).phases[0].spawns![0].count,
    ).toBe(12);
    expectRejectedAt(
      () => one([phase({ spawns: [spawn({ count: 13 })] })]),
      `${ARCH}.phases[0].spawns[0].count`,
    );
  });

  test("a phase spawn keeps staysThroughSubPhases when authored and has no such key otherwise", () => {
    const spawns = (extra: Json) => one([phase({ spawns: [spawn(extra)] })]).phases[0].spawns![0];
    expect(spawns({ staysThroughSubPhases: true }).staysThroughSubPhases).toBe(true);
    expect(spawns({ staysThroughSubPhases: false }).staysThroughSubPhases).toBe(false);
    expect(spawns({})).not.toHaveProperty("staysThroughSubPhases");
    expectRejectedAt(() => spawns({ staysThroughSubPhases: "yes" }), `${ARCH}.phases[0].spawns[0].staysThroughSubPhases`);
  });

  test("startPhaseIndex must be a safe integer inside the spawned archetype", () => {
    expectRejectedAt(
      () => one([phase({ spawns: [spawn({ startPhaseIndex: 1.5 })] })]),
      `${ARCH}.phases[0].spawns[0].startPhaseIndex`,
    );
    // The archetype has exactly one phase, so index 1 is one past the end.
    expectRejectedAt(
      () => one([phase({ spawns: [spawn({ startPhaseIndex: 1 })] })]),
      `${ARCH}.phases[0].spawns`,
    );
    expect(
      one([phase({ spawns: [spawn({ startPhaseIndex: 0 })] })]).phases[0].spawns![0]
        .startPhaseIndex,
    ).toBe(0);
  });

  test("a spawn naming an archetype that does not exist is rejected", () => {
    expectRejectedAt(
      () => one([phase({ spawns: [spawn({ archetype: "ghost" })] })]),
      `${ARCH}.phases[0].spawns`,
    );
  });

  test("a rising entry fraction is rejected even after a duration-exit phase", () => {
    expectRejectedAt(
      () =>
        one([
          phase(),
          phase({ id: "q", enterAtHpFraction: 0.5, exitAfterSeconds: 10 }),
          phase({ id: "r", enterAtHpFraction: 0.8 }),
        ]),
      `${ARCH}.phases[2].enterAtHpFraction`,
    );
    // An equal fraction is allowed only after a duration-exit phase.
    expect(() =>
      one([phase({ exitAfterSeconds: 10 }), phase({ id: "q", enterAtHpFraction: 1 })]),
    ).not.toThrow();
    expectRejectedAt(
      () => one([phase(), phase({ id: "q", enterAtHpFraction: 1 })]),
      `${ARCH}.phases[1].enterAtHpFraction`,
    );
  });
});
