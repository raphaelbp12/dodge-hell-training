import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { DEFAULT_DEBUG_SETTINGS } from "../game/config/debug";
import type { CadencedAuthoredAttack } from "../game/config/data";
import {
  archetypeOf,
  attackSpecFromAuthored,
  encounterConfigOf,
  type AttackMarks,
  type EncounterConfig,
} from "../game/config/encounter";
import { AUTHORED_MONSTER_FILES } from "../game/config/data";
import { resolveBearings } from "../game/simulation/patterns";
import { exportedTracksOf, studyWindowsOfFile } from "./studyExport";
import { validateObservationExport } from "./tagging";
import { effectiveMarkPeriods } from "../game/simulation/test-support";
import { advanceSimulation, createSimulation, setDebugSettings } from "../game/simulation/simulation";
import { previewAt, previewVolleysOf, projectilesOfVolley } from "./draftPreview";
import { scatterDrawsFor } from "./previewModel";
import type { AttackTrack, Mark, SegmentWindow, StudyV6 } from "./study";
import { trackMarksOf } from "./trackMarks";
import { IDLE_INPUT as IDLE } from "../game/simulation/test-support";

const queen = encounterConfigOf("killer-bee-queen");
const bullet = Object.keys(queen.projectiles).find(
  (id) => queen.projectiles[id].appearance && queen.projectiles[id].type === "bullet",
)!;

const attack: CadencedAuthoredAttack = {
  id: "probe",
  projectile: bullet,
  tuningSource: "video-observation",
  pattern: { kind: "spread", shots: 1, arcDegrees: 0, aim: "fixed", fixedBearingDegrees: 0, emitterRadiusTiles: 0 },
  // Plan V23 Q15: kept, and ignored because the track has marks.
  cadence: { shotsPerBurst: 1, shotIntervalSeconds: 0.1, cooldownAfterLastShotSeconds: 0.5, initialDelaySeconds: 0 },
};
const volleys = (...times: number[]): Mark[] => times.map((timeSeconds) => ({ timeSeconds, kind: "volley" }));
const track = (overrides: Partial<AttackTrack> = {}): AttackTrack => ({
  id: "probe",
  location: { phaseId: "only", subPhaseId: null },
  attack,
  marks: [],
  ...overrides,
});
const window = (startSeconds: number, endSeconds: number, telegraphSeconds = 1): SegmentWindow => ({
  segmentId: "only",
  startSeconds,
  epochSeconds: startSeconds + telegraphSeconds,
  endSeconds,
});
const timesOf = (entries: ReturnType<typeof previewVolleysOf>) =>
  entries.map((entry) => Math.round(entry.volley.timeSeconds * 1000) / 1000);

// Study-parity P08 (2026-12-07): scatter is drawn from the game's generator,
// seeded by the volley's place in the study, never as an even fan.
describe("projectilesOfVolley: scatter", () => {
  const scatter = attackSpecFromAuthored({
    ...attack,
    pattern: { kind: "scatter", shots: 4, coneDegrees: 90, aim: "fixed", fixedBearingDegrees: 0, emitterRadiusTiles: 0 },
  });
  const bearingsOf = (tagIndex: number, timeSeconds: number, volleyIndex: number) =>
    projectilesOfVolley({
      attack: scatter,
      projectile: queen.projectiles[bullet],
      volley: { timeSeconds, burstIndex: 3, volleyIndex },
      ageSeconds: 0,
      epochSeconds: 10,
      emitterTiles: { x: 0, y: 0 },
      playerTiles: { x: 1, y: 0 },
      headingRadians: 0,
      tagIndex,
    }).projectiles.map((projectile) => projectile.orientationRadians);

  test("a volley redraws the same shots, each from the seed of its track, time and shot", () => {
    const bearings = bearingsOf(2, 10, 1);
    expect(bearingsOf(2, 10, 1)).toEqual(bearings);
    const draws = scatterDrawsFor(scatter.pattern, (2 * 10_000_019 + 10_000) * 1009 + 1);
    expect(bearings).toHaveLength(4);
    bearings.forEach((bearing, shot) => expect(bearing).toBeCloseTo((draws[shot] - 0.5) * (Math.PI / 2), 12));
  });

  // PR #75 review: a repeat cycle restarts burstIndex, so the time must tell windows apart.
  test("another track, time or shot draws other shots, so each window of a track draws its own", () => {
    const bearings = bearingsOf(2, 10, 1);
    expect(bearingsOf(3, 10, 1)).not.toEqual(bearings);
    expect(bearingsOf(2, 40, 1)).not.toEqual(bearings);
    expect(bearingsOf(2, 10, 2)).not.toEqual(bearings);
  });
});

describe("previewVolleysOf (plan V23 step 99.1)", () => {
  const windows = [window(10, 20), window(30, 40)];

  test("a cadence track draws its volleys from the telegraph end, one per cooldown", () => {
    const cadence = track({ exportsCadence: true });
    // The window's telegraph ends at 11; one shot per burst, a 0.5 s cooldown.
    expect(timesOf(previewVolleysOf(cadence, windows, 12.6, 100))).toEqual([11, 11.5, 12, 12.5]);
    expect(timesOf(previewVolleysOf(cadence, windows, 31.2, 100)).slice(-2)).toEqual([19.5, 31]);
  });

  describe("cadence volleys, exactly", () => {
    const withCadence = (cadence: AttackTrack["attack"]["cadence"], overrides: Partial<AttackTrack> = {}) =>
      track({ exportsCadence: true, attack: { ...attack, cadence }, ...overrides });
    // Telegraph ends at 11.5 (+0.5 delay = 12); period (3 - 1) * 0.25 + 0.75 = 1.25.
    const burst = withCadence({
      shotsPerBurst: 3,
      shotIntervalSeconds: 0.25,
      cooldownAfterLastShotSeconds: 0.75,
      initialDelaySeconds: 0.5,
    });
    const win = [window(10, 20, 1.5)];
    const indicesOf = (time: number, lifetime: number) =>
      previewVolleysOf(burst, win, time, lifetime).map(({ volley }) => [
        volley.timeSeconds,
        volley.burstIndex,
        volley.volleyIndex,
      ]);

    test("each burst's shots are one interval apart and bursts one period apart", () => {
      expect(indicesOf(14.5, 100)).toEqual([
        [12, 0, 0], [12.25, 0, 1], [12.5, 0, 2],
        [13.25, 1, 0], [13.5, 1, 1], [13.75, 1, 2],
        [14.5, 2, 0],
      ]);
    });

    test("a cooldown ramp shortens each cooldown as the game does", () => {
      const ramped = withCadence({
        shotsPerBurst: 1,
        shotIntervalSeconds: 0,
        cooldownAfterLastShotSeconds: 2,
        initialDelaySeconds: 0,
        cooldownRamp: { startSeconds: 0, shortenSecondsPerSecond: 0.1, maxShortenSeconds: 1 },
      });
      // Epoch 11: shot at 11, cooldown 2 - 0.1 * 0 = 2; shot at 13 shortens by 0.2; at 14.8 by 0.38.
      expect(timesOf(previewVolleysOf(ramped, [window(10, 20, 1)], 19, 100)).slice(0, 3)).toEqual([11, 13, 14.8]);
    });

    test("a stepped cooldown ramp shortens each cooldown as the game does", () => {
      const stepped = withCadence({
        shotsPerBurst: 1,
        shotIntervalSeconds: 0,
        cooldownAfterLastShotSeconds: 2,
        initialDelaySeconds: 0,
        cooldownStepRamp: { startSeconds: 1, everySeconds: 1, shortenSeconds: 0.5, maxShortenSeconds: 1 },
      });
      // Shot at 11 (offset 0, no step): next 13; offset 2 has 2 steps (cap 1): next 14.
      expect(timesOf(previewVolleysOf(stepped, [window(10, 20, 1)], 19, 100)).slice(0, 3)).toEqual([11, 13, 14]);
    });

    const rawOf = (t: AttackTrack, windowList: SegmentWindow[], time: number, lifetime: number) =>
      previewVolleysOf(t, windowList, time, lifetime).map(({ volley }) => [
        volley.timeSeconds,
        volley.burstIndex,
        volley.volleyIndex,
      ]);
    const noEffectRamp = { startSeconds: 1000, shortenSecondsPerSecond: 1, maxShortenSeconds: 1 };

    test("a ramped multi-shot cadence fires each shot from the epoch, delay, interval and shortened cooldown", () => {
      const ramped = withCadence({
        shotsPerBurst: 2,
        shotIntervalSeconds: 0.5,
        cooldownAfterLastShotSeconds: 2,
        initialDelaySeconds: 0.25,
        cooldownRamp: { startSeconds: 0, shortenSecondsPerSecond: 0.1, maxShortenSeconds: 1 },
      });
      // Epoch 11, first 11.25; each cooldown is 2 less 0.1 per second since the epoch, measured at the burst's last shot.
      const expected = [
        [11.25, 0, 0], [11.75, 0, 1], [13.675, 1, 0], [14.175, 1, 1],
        [15.8575, 2, 0], [16.3575, 2, 1], [17.82175, 3, 0], [18.32175, 3, 1], [19.589575, 4, 0],
      ];
      const actual = rawOf(ramped, [window(10, 20, 1)], 50, 100);
      expect(actual).toHaveLength(expected.length);
      actual.forEach((entry, index) => {
        expect(entry[0]).toBeCloseTo(expected[index][0], 9);
        expect(entry.slice(1)).toEqual(expected[index].slice(1));
      });
    });

    test("a ramped cadence stops at the current time, the window's end and the lifetime, each bound inclusive or exclusive as the game does", () => {
      const ramped = withCadence({
        shotsPerBurst: 1,
        shotIntervalSeconds: 0,
        cooldownAfterLastShotSeconds: 1,
        initialDelaySeconds: 0,
        cooldownRamp: noEffectRamp,
      });
      // Volleys at 11, 12, 13 in a window ending at 13: the one at the end is not drawn.
      expect(timesOf(previewVolleysOf(ramped, [window(10, 13, 1)], 50, 100))).toEqual([11, 12]);
      // Before the later volleys' time, even though the window still runs.
      expect(timesOf(previewVolleysOf(ramped, [window(10, 20, 1)], 11.5, 100))).toEqual([11]);
      expect(timesOf(previewVolleysOf(ramped, [window(10, 20, 1)], 12, 100))).toEqual([11, 12]);
      // A volley exactly one lifetime old is drawn, an older one is not.
      expect(timesOf(previewVolleysOf(ramped, [window(10, 20, 1)], 12, 1))).toEqual([11, 12]);
      expect(timesOf(previewVolleysOf(ramped, [window(10, 20, 1)], 12, 0.5))).toEqual([12]);
    });

    test("a ramped cadence's volleys take the epoch of the segment window they fall in", () => {
      const ramped = withCadence({
        shotsPerBurst: 1,
        shotIntervalSeconds: 0,
        cooldownAfterLastShotSeconds: 4,
        initialDelaySeconds: 0,
        cooldownRamp: noEffectRamp,
      });
      const parts: SegmentWindow[] = [
        { segmentId: "only/a", startSeconds: 10, epochSeconds: 12, endSeconds: 20 },
        { segmentId: "only/b", startSeconds: 20, epochSeconds: 25, endSeconds: 30 },
      ];
      expect(previewVolleysOf(ramped, parts, 50, 100).map((e) => [e.volley.timeSeconds, e.epochSeconds])).toEqual([
        [12, 12], [16, 12], [20, 25], [24, 25], [28, 25],
      ]);
    });

    test("a ramp that cuts a cooldown to zero or below ends the window's volleys", () => {
      const cadenceWith = (shortenSecondsPerSecond: number) =>
        withCadence({
          shotsPerBurst: 1,
          shotIntervalSeconds: 0,
          cooldownAfterLastShotSeconds: 1,
          initialDelaySeconds: 0,
          cooldownRamp: { startSeconds: 0, shortenSecondsPerSecond, maxShortenSeconds: 5 },
        });
      // Shot at 11 (offset 0): cooldown 1, next 12 (offset 1): shortened by 1 or 2, so the cooldown is 0 or -1.
      expect(timesOf(previewVolleysOf(cadenceWith(1), [window(10, 20, 1)], 19, 100))).toEqual([11, 12]);
      expect(timesOf(previewVolleysOf(cadenceWith(2), [window(10, 20, 1)], 19, 100))).toEqual([11, 12]);
    });

    test("a cadence without a ramp fires on the closed-form schedule, one with a ramp on the game's running sum", () => {
      const base = { shotsPerBurst: 2, shotIntervalSeconds: 0.1, cooldownAfterLastShotSeconds: 0.2, initialDelaySeconds: 0 };
      const times = (cadence: AttackTrack["attack"]["cadence"]) =>
        rawOf(withCadence(cadence), [window(10, 13, 1.3)], 12.3, 100).map(([time]) => time);
      expect(times(base)).toEqual([
        11.3, 11.4, 11.600000000000001, 11.700000000000001, 11.9, 12, 12.200000000000001, 12.3,
      ]);
      expect(times({ ...base, cooldownRamp: noEffectRamp })).toEqual([
        11.3, 11.4, 11.6, 11.7, 11.899999999999999, 11.999999999999998, 12.199999999999998, 12.299999999999997,
      ]);
    });

    test("a volley at the current time is drawn, one after it is not", () => {
      expect(timesOf(previewVolleysOf(burst, win, 13.5, 100)).slice(-1)).toEqual([13.5]);
      expect(timesOf(previewVolleysOf(burst, win, 13.49, 100)).slice(-1)).toEqual([13.25]);
    });

    test("a volley exactly one lifetime old is drawn, an older one is not", () => {
      expect(timesOf(previewVolleysOf(burst, win, 13.5, 0.25))).toEqual([13.25, 13.5]);
      expect(timesOf(previewVolleysOf(burst, win, 13.5, 0.24))).toEqual([13.5]);
      expect(timesOf(previewVolleysOf(burst, win, 13.75, 0.5))).toEqual([13.25, 13.5, 13.75]);
      expect(timesOf(previewVolleysOf(burst, win, 14.5, 1.25))).toEqual([13.25, 13.5, 13.75, 14.5]);
    });

    test("a volley at the window's end is not drawn, nor any before its start", () => {
      const ends = withCadence({ shotsPerBurst: 1, shotIntervalSeconds: 0, cooldownAfterLastShotSeconds: 1, initialDelaySeconds: 0 });
      expect(timesOf(previewVolleysOf(ends, [window(10, 13, 0)], 50, 100))).toEqual([10, 11, 12]);
      expect(timesOf(previewVolleysOf(ends, [window(10, 13, 0)], 10, 100))).toEqual([10]);
      expect(timesOf(previewVolleysOf(ends, [window(10, 13, 0)], 9.9, 100))).toEqual([]);
    });

    test("a window run's volleys take the epoch of the segment window they fall in", () => {
      const run = withCadence({ shotsPerBurst: 1, shotIntervalSeconds: 0, cooldownAfterLastShotSeconds: 4, initialDelaySeconds: 0 });
      const parts: SegmentWindow[] = [
        { segmentId: "only/a", startSeconds: 10, epochSeconds: 12, endSeconds: 20 },
        { segmentId: "only/b", startSeconds: 20, epochSeconds: 25, endSeconds: 30 },
      ];
      expect(previewVolleysOf(run, parts, 50, 100).map((e) => [e.volley.timeSeconds, e.epochSeconds])).toEqual([
        [12, 12], [16, 12], [20, 25], [24, 25], [28, 25],
      ]);
    });

    test("far into a long window only the volleys still drawn are found, without walking the whole window", () => {
      // first 12, period 1.25: volleys in [97, 100] are bursts 68 to 70.
      const times = timesOf(previewVolleysOf(burst, [window(10, 1000, 1.5)], 100, 3));
      expect(times).toEqual([97, 97.25, 97.5, 98.25, 98.5, 98.75, 99.5, 99.75, 100]);
      // A loop bound taken from the window's end instead of the current time would walk 1e9 bursts.
      const one = withCadence({ shotsPerBurst: 1, shotIntervalSeconds: 0, cooldownAfterLastShotSeconds: 1, initialDelaySeconds: 0 });
      expect(timesOf(previewVolleysOf(one, [window(10, 1e9, 0)], 12.5, 100))).toEqual([10, 11, 12]);
    });

    test("a cadence that cannot be previewed draws nothing", () => {
      const probabilisticCadence: object = {
        kind: "probabilistic", initialDelaySeconds: 0, attemptEverySeconds: 1, successChance: 1, shotDelaySeconds: 0.5,
      };
      const probabilistic = withCadence(probabilisticCadence as AttackTrack["attack"]["cadence"]);
      const choices = withCadence({
        shotsPerBurst: 1, shotIntervalSeconds: 0.1, cooldownChoicesSeconds: [1, 2], initialDelaySeconds: 0,
      });
      const zero = withCadence({ shotsPerBurst: 1, shotIntervalSeconds: 0.1, cooldownAfterLastShotSeconds: 0, initialDelaySeconds: 0 });
      const negative = withCadence({ shotsPerBurst: 1, shotIntervalSeconds: 0.1, cooldownAfterLastShotSeconds: -1, initialDelaySeconds: 0 });
      for (const unpreviewable of [probabilistic, choices, zero, negative])
        expect(previewVolleysOf(unpreviewable, win, 15, 100)).toEqual([]);
    });
  });

  test("a track with neither marks nor exportsCadence draws nothing", () => {
    expect(previewVolleysOf(track(), windows, 15, 100)).toEqual([]);
  });

  test("a marked track draws its marks in its first window and the same offsets in a later window (Q04)", () => {
    const marked = track({ marks: volleys(12, 12.5, 15, 35.2) });
    expect(timesOf(previewVolleysOf(marked, windows, 39, 100))).toEqual([12, 12.5, 15, 32, 32.5, 35]);
  });

  test("a mark during the telegraph is drawn (Q03)", () => {
    const marked = track({ marks: volleys(10.5) });
    expect(timesOf(previewVolleysOf(marked, windows, 10.6, 100))).toEqual([10.5]);
  });

  test("a periodic track repeats until its stop, and a started cycle finishes (Q06, Q07)", () => {
    const periodic = track({ marks: volleys(11, 11.5), periodSeconds: 3, endSeconds: 17.5 });
    // Cycles start at 11, 14 and 17; the one at 20 is after the stop at 17.5.
    expect(timesOf(previewVolleysOf(periodic, [window(10, 25)], 25, 100))).toEqual([11, 11.5, 14, 14.5, 17, 17.5]);
  });

  test("volleys stop at the window's end and leave the drawing after their lifetime", () => {
    const periodic = track({ marks: volleys(11), periodSeconds: 3 });
    expect(timesOf(previewVolleysOf(periodic, [window(10, 18)], 30, 100))).toEqual([11, 14, 17]);
    expect(timesOf(previewVolleysOf(periodic, [window(10, 18)], 17.5, 1))).toEqual([17]);
  });

  test("a burst's volleys carry the burst and shot indices the game uses", () => {
    const marked = track({ marks: volleys(11, 11.1, 11.2, 13, 13.1, 13.2) });
    expect(
      previewVolleysOf(marked, [window(10, 20)], 20, 100).map(({ volley }) => [volley.burstIndex, volley.volleyIndex]),
    ).toEqual([[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2]]);
  });

  test("a cadence track's marks in a later window win over its cadence, a plain track's are ignored", () => {
    const later = volleys(35);
    expect(timesOf(previewVolleysOf(track({ exportsCadence: true, marks: later }), windows, 39, 100))).toEqual([15, 35]);
    expect(previewVolleysOf(track({ marks: later }), windows, 39, 100)).toEqual([]);
  });

  test("a track with no volley mark in its first window draws nothing, even with later marks (Q16)", () => {
    expect(previewVolleysOf(track({ marks: volleys(35) }), windows, 39, 100)).toEqual([]);
    expect(previewVolleysOf(track(), windows, 39, 100)).toEqual([]);
  });
});

function studyOf(tracks: readonly AttackTrack[]): StudyV6 {
  return {
    schemaVersion: 6,
    encounterId: "e",
    archetypeId: "m",
    recordedAt: "2026-11-13T00:00:00.000Z",
    provenance: { sourceUrl: null, fileName: "x.mp4", frameRate: 30, durationSeconds: 100 },
    boundaries: [],
    statusSpans: [],
    tracks,
    scratch: [],
  };
}

describe("previewAt", () => {
  const frameAt = (tracks: readonly AttackTrack[], timeSeconds: number) =>
    previewAt({
      study: studyOf(tracks),
      windows: [window(10, 20)],
      config: queen,
      timeSeconds,
      playerTiles: { x: 0, y: 0 },
      headingRadians: 0,
    });

  test("draws a marked volley once it fires, tagged with its track's index", () => {
    const tracks = [track({ id: "dropped" }), track({ marks: volleys(12) })];
    expect(frameAt(tracks, 11.9).frame.projectiles).toHaveLength(0);
    const after = frameAt(tracks, 12.1).frame.projectiles;
    expect(after).toHaveLength(1);
    expect(after[0].tagIndex).toBe(1);
  });

  test("a track whose projectile has no sprite is reported, not drawn", () => {
    const unseen = Object.keys(queen.projectiles).find((id) => !queen.projectiles[id].appearance);
    if (!unseen) return;
    const frame = frameAt([track({ attack: { ...attack, projectile: unseen }, marks: volleys(12) })], 12.1);
    expect(frame.undrawnAttackIds).toEqual(["probe"]);
  });
});

/** The primary monster with one phase holding only `marks` as an attack, no spawns. */
function oneMarkedAttackConfig(marks: AttackMarks): EncounterConfig {
  const primary = archetypeOf(queen, queen.primaryArchetypeId);
  const { cadence: _cadence, ...rest } = attack;
  return {
    ...queen,
    archetypes: {
      ...queen.archetypes,
      [primary.id]: {
        ...primary,
        phases: [
          {
            ...primary.phases[2],
            enterAtHpFraction: 1,
            exitAfterSeconds: null,
            subPhases: null,
            spawns: null,
            progression: null,
            attacks: [attackSpecFromAuthored({ ...rest, marks })],
          },
        ],
      },
    },
  };
}

function simulatedVolleyTimes(config: EncounterConfig, seconds: number): number[] {
  const state = createSimulation(config, 1);
  setDebugSettings(state, { ...DEFAULT_DEBUG_SETTINGS, godMode: true });
  const step = config.simulation.fixedStepSeconds;
  const times: number[] = [];
  let seen = state.nextShardId;
  while (state.elapsedSeconds < seconds) {
    advanceSimulation(state, step, IDLE);
    for (let shard = seen; shard < state.nextShardId; shard++) times.push(state.elapsedSeconds);
    seen = state.nextShardId;
  }
  return times;
}

describe("the preview and the game fire the same volleys (Q01)", () => {
  for (const [name, marks, periodSeconds] of [
    ["once-only marks", volleys(0.4, 0.5, 0.6, 2, 2, 3.3), undefined],
    ["a periodic cycle", volleys(0.4, 0.9), 1.7],
  ] as const) {
    test(name, () => {
      const marked = track({ marks, ...(periodSeconds === undefined ? {} : { periodSeconds }) });
      const windows = [window(0, 12, queen.archetypes[queen.primaryArchetypeId].phases[2].telegraphSeconds)];
      const config = oneMarkedAttackConfig(trackMarksOf(marked, windows)!);
      const step = config.simulation.fixedStepSeconds;
      const attacks = archetypeOf(config, config.primaryArchetypeId).phases[0].attacks;
      const all = simulatedVolleyTimes(config, 12);
      const drawn = timesOf(previewVolleysOf(marked, windows, 12, 1e9));
      if (periodSeconds !== undefined) {
        // An authored period is unchanged by plan V30: the whole 12 s window still agrees.
        expect(attacks[0].marks?.periodSeconds).toBe(periodSeconds);
        expect(all.length).toBeGreaterThan(3);
        expect(drawn.length).toBe(all.length);
        drawn.forEach((time, index) => expect(Math.abs(all[index] - time)).toBeLessThanOrEqual(step));
        return;
      }
      // Plan V30: the game repeats unperioded marks every derived cycle, while
      // the draft preview shows the one cycle the study observed.
      const cycleSeconds = effectiveMarkPeriods(attacks)![0]!;
      const real = all.filter((time) => time < cycleSeconds);
      const later = all.filter((time) => time >= cycleSeconds && time < 2 * cycleSeconds);
      expect(real.length).toBeGreaterThan(3);
      expect(drawn.length).toBe(real.length);
      drawn.forEach((time, index) => expect(Math.abs(real[index] - time)).toBeLessThanOrEqual(step));
      // After the first cycle the game repeats it, one cycle period later.
      expect(later.length).toBe(real.length);
      later.forEach((time, index) => expect(Math.abs(time - (real[index] + cycleSeconds))).toBeLessThanOrEqual(step));
    });
  }
});

describe("phase 125: arena-center aim and one-of in the preview", () => {
  const spec = (pattern: unknown) =>
    attackSpecFromAuthored({ ...attack, pattern } as unknown as CadencedAuthoredAttack);
  const volleyOf = (burstIndex: number) => ({ timeSeconds: 0, burstIndex, volleyIndex: 0 });
  const fire = (pattern: unknown, burstIndex = 0) =>
    projectilesOfVolley({
      attack: spec(pattern),
      projectile: queen.projectiles[bullet],
      volley: volleyOf(burstIndex),
      ageSeconds: 0.5,
      epochSeconds: 0,
      emitterTiles: { x: 5, y: 0 },
      arenaCenterTiles: { x: 0, y: 0 },
      playerTiles: { x: 5, y: 5 },
      headingRadians: 0,
      tagIndex: 0,
    }).projectiles;
  const center = { kind: "spread", shots: 1, arcDegrees: 0, aim: "arena-center", emitterRadiusTiles: 0 };
  const fixed = { ...center, aim: "fixed", fixedBearingDegrees: 90 };

  test("arena-center aims at the arena centre, not the player", () => {
    const [shot] = fire(center);
    expect(shot.positionTiles.x).toBeLessThan(5);
    expect(Math.abs(shot.positionTiles.y)).toBeLessThan(1e-6);
  });

  test("a one-of draws one entry, rotating with the burst", () => {
    const pattern = { kind: "one-of", patterns: [center, fixed] };
    expect(fire(pattern, 0)[0].positionTiles.x).toBeLessThan(5);
    expect(fire(pattern, 1)[0].positionTiles.y).toBeGreaterThan(0.1);
  });
});

// Plan V56 phase 161, step 161.1 (DC-V56-7): a player-aimed ring previews as the game resolves it.
describe("projectilesOfVolley: player-aimed ring", () => {
  const stinger = attackSpecFromAuthored({
    ...attack,
    pattern: {
      kind: "ring",
      arms: 3,
      aim: "player",
      emitterRadiusTiles: 0,
      initialPhaseDegrees: 0,
      clockwiseDegreesPerSecond: 0,
      armPattern: { kind: "spread", shots: 2, arcDegrees: 11 },
    },
  });
  const orientationsDegrees = (playerTiles: { x: number; y: number }) =>
    projectilesOfVolley({
      attack: stinger,
      projectile: queen.projectiles[bullet],
      volley: { timeSeconds: 10, burstIndex: 0, volleyIndex: 0 },
      ageSeconds: 0,
      epochSeconds: 10,
      emitterTiles: { x: 0, y: 0 },
      playerTiles,
      headingRadians: 0,
      tagIndex: 0,
    }).projectiles.map((projectile) => (projectile.orientationRadians * 180) / Math.PI);

  test("draws 6 bullets in pairs 120 degrees apart, centred on the player", () => {
    const bearings = orientationsDegrees({ x: 0, y: 4 });
    expect(bearings).toHaveLength(6);
    [90, 210, 330].forEach((centre, arm) => {
      expect(bearings[arm * 2]).toBeCloseTo(centre - 5.5, 6);
      expect(bearings[arm * 2 + 1]).toBeCloseTo(centre + 5.5, 6);
    });
  });
});

describe("projectilesOfVolley: a loaded study track with a player-aimed ring", () => {
  // Plan V61's source-backed Queen has no player-aimed ring, so this test
  // gives a loaded ring track that aim to keep exercising DC-V56-7.
  const committed = validateObservationExport(
    JSON.parse(readFileSync(new URL("../../../docs/killer-bee-queen-study-TFclwuPtC94.json", import.meta.url), "utf8")),
  ) as StudyV6;
  const ringIndex = committed.tracks.findIndex(
    (track) => track.attack.pattern.kind === "ring" && track.attack.pattern.aim === undefined,
  );
  const study = validateObservationExport({
    ...committed,
    tracks: committed.tracks.map((track, index) =>
      index === ringIndex
        ? {
            ...track,
            attack: {
              ...track.attack,
              pattern: { ...(track.attack.pattern as Extract<typeof track.attack.pattern, { kind: "ring" }>), aim: "player" as const },
            },
          }
        : track,
    ),
  }) as StudyV6;
  const windows = studyWindowsOfFile(study, AUTHORED_MONSTER_FILES["killer-bee-queen"]);
  const loaded = exportedTracksOf(study, windows).find(
    ({ track }) => track.attack.pattern.kind === "ring" && track.attack.pattern.aim === "player",
  )!.track;

  test("previews with the bearings the game resolves", () => {
    const spec = attackSpecFromAuthored(loaded.attack);
    const playerTiles = { x: -3, y: 7 };
    const emitterTiles = { x: 1, y: -2 };
    const [entry] = previewVolleysOf(loaded, windows, 1000, 1000);
    const drawn = projectilesOfVolley({
      attack: spec,
      projectile: queen.projectiles[spec.projectileId],
      volley: entry.volley,
      ageSeconds: 0,
      epochSeconds: entry.epochSeconds,
      emitterTiles,
      playerTiles,
      headingRadians: 2,
      tagIndex: 0,
    }).projectiles.map((projectile) => projectile.orientationRadians);
    const game = resolveBearings(spec.pattern, {
      enemyPositionTiles: emitterTiles,
      playerPositionTiles: playerTiles,
      enemyHeadingRadians: 2,
      ringPhaseRadians: 0,
      volleyIndexInBurst: entry.volley.volleyIndex,
      burstsFired: entry.volley.burstIndex,
      secondsSinceEpoch: Math.max(0, entry.volley.timeSeconds - entry.epochSeconds),
    }).map((bearing) => bearing.bearingRadians);
    expect(drawn.length).toBeGreaterThan(1);
    expect(drawn).toHaveLength(game.length);
    drawn.forEach((radians, index) => expect(radians).toBeCloseTo(game[index], 9));
  });
});
