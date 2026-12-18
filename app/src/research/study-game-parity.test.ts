/**
 * Study-to-game parity (plan V23 Q01, Q22; docs/study-parity-plan.md): the
 * committed Killer Bee Queen study against the shipped Queen file, which is
 * that study's export. Every exported track's marks are fired by the
 * simulation at their offsets from the segment's entry, and every shipped
 * telegraph is the study's measured one.
 */
import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { AUTHORED_MONSTER_FILES } from "../game/config/data";
import { DEFAULT_DEBUG_SETTINGS } from "../game/config/debug";
import { encounterConfigOf, primaryArchetype } from "../game/config/encounter";
import { effectiveMarkPeriods } from "../game/simulation/test-support";
import { activeAttacks, forceNextSubPhase } from "../game/simulation/phases";
import { advanceSimulation, createSimulation, setDebugSettings } from "../game/simulation/simulation";
import { firstMismatch } from "./parity";
import { segmentIdOf, segmentsOfMonster, type AttackTrack, type StudyV6 } from "./study";
import { exportedTracksOf, measuredSegmentValues, studyWindowsOfFile } from "./studyExport";
import { validateObservationExport } from "./tagging";
import { firstWindowOf, volleyTimesInWindow } from "./trackMarks";
import { IDLE_INPUT as IDLE } from "../game/simulation/test-support";

const study = validateObservationExport(
  JSON.parse(
    readFileSync(new URL("../../../docs/killer-bee-queen-study-TFclwuPtC94.json", import.meta.url), "utf8"),
  ),
) as StudyV6;
const config = encounterConfigOf("killer-bee-queen");
const archetype = primaryArchetype(config);
const segments = segmentsOfMonster(archetype);
const shipped = AUTHORED_MONSTER_FILES["killer-bee-queen"];
const windows = studyWindowsOfFile(study, shipped);
const { fixedStepSeconds } = config.simulation;

/** One video frame plus one simulation step: the finest either side can resolve. */
const TOLERANCE_SECONDS = 1 / (study.provenance.frameRate ?? 30) + fixedStepSeconds;

/** The track's volley marks in its first window, as seconds after that window's start (Q03). */
function markedOffsets(track: AttackTrack): Readonly<{ spanSeconds: number; offsets: number[] }> {
  const window = firstWindowOf(track, windows)!;
  return {
    spanSeconds: window.endSeconds - window.startSeconds,
    offsets: volleyTimesInWindow(track, windows, window).map((time) => time - window.startSeconds),
  };
}

/**
 * The attack's volleys in a god-mode, unaimed drill of its phase
 * (its sub-phase forced active), as seconds after the attack clock's segment
 * entry, until `spanSeconds` pass or the clock is re-entered, with the
 * engine's cycle period for the attack. Plan V30 repeats the marks every cycle;
 * a study window records one cycle, so callers compare the first cycle only.
 */
function gameOffsets(track: AttackTrack, spanSeconds: number): Readonly<{ offsets: number[]; cycleSeconds: number }> {
  const phaseIndex = archetype.phases.findIndex((phase) => phase.id === track.location.phaseId);
  const state = createSimulation(config, 1, { drill: { phaseIndices: [phaseIndex], loop: false } });
  setDebugSettings(state, { ...DEFAULT_DEBUG_SETTINGS, godMode: true });
  const enemy = state.enemies.find((candidate) => candidate.archetypeId === archetype.id)!;
  const subIndex =
    archetype.phases[phaseIndex].subPhases?.findIndex((sub) => sub.id === track.location.subPhaseId) ?? -1;
  if (subIndex >= 0)
    while (enemy.subPhaseIndex !== subIndex) forceNextSubPhase(state, enemy, archetype);
  const clockOf = () => enemy.attackClocks.find((clock) => clock.attackId === track.attack.id);
  let clock = clockOf()!;
  const entrySeconds = clock.marks!.entrySeconds;
  const attacks = activeAttacks(archetype, enemy);
  const cycleSeconds = effectiveMarkPeriods(attacks)?.[attacks.findIndex((a) => a.id === track.attack.id)] ?? Infinity;
  const offsets: number[] = [];
  let fired = clock.volleysFired;
  while (state.phase === "playing" && state.elapsedSeconds < entrySeconds + spanSeconds) {
    advanceSimulation(state, fixedStepSeconds, IDLE);
    // The step a segment exits fires its due volleys on the outgoing clock first.
    for (; fired < clock.volleysFired; fired++) offsets.push(state.elapsedSeconds - entrySeconds);
    const current = clockOf();
    if (current?.marks?.entrySeconds !== entrySeconds) break;
    if (current !== clock) {
      clock = current;
      fired = clock.volleysFired;
    }
  }
  return { offsets, cycleSeconds };
}

describe("study-game parity: telegraph", () => {
  // Plan V23 Q13: export writes each observed segment's measured telegraph.
  const measured = segments.flatMap((segment) => {
    const telegraph = measuredSegmentValues(study, segment.id).telegraphSeconds;
    return telegraph === null ? [] : [[segment.id, segment.telegraphSeconds, telegraph] as const];
  });
  test("the study measures at least one telegraph", () => expect(measured.length).toBeGreaterThan(0));
  test.each(measured)("%s ships its measured telegraph", (_id, shippedSeconds, measuredSeconds) => {
    expect(shippedSeconds).toBe(measuredSeconds);
  });
});

// Findings F100-1 and F100-2 were resolved by the user on 2026-11-19: due
// marks fire before a segment exits, and segment values follow the first
// window instead of the median. A cycle starts at the first mark's offset,
// which need not be at the segment's entry (phase 6's periodic late ring
// starts at 5.8 s in a 0.2 s cycle).
function offsetsInCycle(offsets: readonly number[], firstOffset: number, cycleSeconds: number, cycle: number): number[] {
  const start = firstOffset + cycle * cycleSeconds;
  return offsets.filter(
    (offset) =>
      offset >= start - TOLERANCE_SECONDS && offset < start + cycleSeconds - TOLERANCE_SECONDS,
  );
}

function expectMarksFired(track: AttackTrack): void {
  const { spanSeconds, offsets } = markedOffsets(track);
  const { offsets: all, cycleSeconds } = gameOffsets(track, spanSeconds);
  const game = Number.isFinite(cycleSeconds)
    ? offsetsInCycle(all, offsets[0] ?? 0, cycleSeconds, 0)
    : all;
  expect(firstMismatch(offsets, game, TOLERANCE_SECONDS), JSON.stringify({ marked: offsets, game })).toBeNull();
}

/** Game volleys after the first cycle, and the first cycle's, over one more cycle than the study window. */
function repeatedVolleys(track: AttackTrack): Readonly<{ first: number[]; later: number[]; cycleSeconds: number }> {
  const { spanSeconds, offsets: marked } = markedOffsets(track);
  const { cycleSeconds } = gameOffsets(track, spanSeconds);
  const { offsets } = gameOffsets(track, Number.isFinite(cycleSeconds) ? spanSeconds + 2 * cycleSeconds : spanSeconds);
  const firstOffset = marked[0] ?? 0;
  return {
    first: offsetsInCycle(offsets, firstOffset, cycleSeconds, 0),
    later: offsetsInCycle(offsets, firstOffset, cycleSeconds, 1),
    cycleSeconds,
  };
}

type CadencedFile = Readonly<{
  phases: readonly Readonly<{
    id: string;
    telegraphSeconds: number;
    attacks: readonly Readonly<{ id: string }>[];
  }>[];
}>;

/** Cadence tracks (step 160.2) fire by their cadence; their attack data and volley rhythm must match the game's. */
describe("study-game parity: cadence", () => {
  const cadenceTracks = exportedTracksOf(study, windows).flatMap(({ track, marks }) =>
    marks === null ? [track] : [],
  );
  const labelled = cadenceTracks.map((track) => [`${segmentIdOf(track.location)} ${track.id}`, track] as const);
  /** Seconds after the drill's start of each volley the game fires from the track's attack. */
  function gameVolleyTimes(track: AttackTrack, spanSeconds: number): number[] {
    const phaseIndex = archetype.phases.findIndex((phase) => phase.id === track.location.phaseId);
    const state = createSimulation(config, 1, { drill: { phaseIndices: [phaseIndex], loop: false } });
    setDebugSettings(state, { ...DEFAULT_DEBUG_SETTINGS, godMode: true });
    const enemy = state.enemies.find((candidate) => candidate.archetypeId === archetype.id)!;
    const startSeconds = state.elapsedSeconds;
    const clockOf = () => enemy.attackClocks.find((clock) => clock.attackId === track.attack.id)!;
    const times: number[] = [];
    let fired = clockOf().volleysFired;
    while (state.phase === "playing" && state.elapsedSeconds < startSeconds + spanSeconds) {
      advanceSimulation(state, fixedStepSeconds, IDLE);
      for (; fired < clockOf().volleysFired; fired++) times.push(state.elapsedSeconds - startSeconds);
    }
    return times;
  }

  test("the study keeps at least one cadence track", () => expect(cadenceTracks.length).toBeGreaterThan(0));
  test.each(labelled)("%s carries the shipped attack: projectile, pattern, fan, offsets and cadence", (_label, track) => {
    const file = shipped as CadencedFile;
    const game = file.phases.find((phase) => phase.id === track.location.phaseId)!.attacks.find(
      (attack) => attack.id === track.attack.id,
    );
    expect(game).toMatchObject(JSON.parse(JSON.stringify(track.attack)));
  });
  test.each(labelled)("%s fires its volleys on the study's cadence from the segment's telegraph", (_label, track) => {
    const cadence = track.attack.cadence;
    const cooldownSeconds = "cooldownAfterLastShotSeconds" in cadence ? cadence.cooldownAfterLastShotSeconds : undefined;
    if (cooldownSeconds === undefined || !("shotsPerBurst" in cadence))
      throw new Error("a cadence track fires on a fixed rhythm");
    const telegraphSeconds = segments.find((segment) => segment.id === segmentIdOf(track.location))!.telegraphSeconds;
    const period = (cadence.shotsPerBurst - 1) * cadence.shotIntervalSeconds + cooldownSeconds;
    const phaseIndex = archetype.phases.findIndex((phase) => phase.id === track.location.phaseId);
    const phaseDuration = archetype.phases[phaseIndex].exitAfterSeconds;
    const dueAt = (index: number) =>
      telegraphSeconds +
      cadence.initialDelaySeconds +
      Math.floor(index / cadence.shotsPerBurst) * period +
      (index % cadence.shotsPerBurst) * cadence.shotIntervalSeconds;
    // A finite attack whose next burst group is after the segment ends fires
    // only its first burst group; a repeating cadence is checked across five.
    if (phaseDuration !== null && dueAt(cadence.shotsPerBurst) >= phaseDuration) {
      const times = gameVolleyTimes(track, phaseDuration);
      const expectedCount = Array.from({ length: cadence.shotsPerBurst }, (_, index) => dueAt(index)).filter(
        (time) => time < phaseDuration,
      ).length;
      expect(times).toHaveLength(expectedCount);
      times.forEach((time, index) =>
        expect(Math.abs(time - dueAt(index))).toBeLessThanOrEqual(TOLERANCE_SECONDS),
      );
      return;
    }
    const times = gameVolleyTimes(track, telegraphSeconds + cadence.initialDelaySeconds + 5 * period + 1);
    expect(times.length).toBeGreaterThanOrEqual(5);
    times.slice(0, 5).forEach((time, index) =>
      expect(Math.abs(time - dueAt(index))).toBeLessThanOrEqual(TOLERANCE_SECONDS),
    );
  });
});

describe("study-game parity: marks", () => {
  const exported = exportedTracksOf(study, windows).flatMap(({ track, marks }) => (marks === null ? [] : [track]));
  const labelled = (tracks: readonly AttackTrack[]) =>
    tracks.map((track) => [`${segmentIdOf(track.location)} ${track.id}`, track] as const);
  test("the study exports at least one marked track", () => expect(exported.length).toBeGreaterThan(0));
  test.each(labelled(exported))("%s fires its marked volleys from the segment's entry", (_label, track) =>
    expectMarksFired(track),
  );
  test.each(labelled(exported))("%s repeats its first cycle's volleys one cycle period later", (_label, track) => {
    const { first, later, cycleSeconds } = repeatedVolleys(track);
    // A segment may end mid-cycle, cutting the repeat short, but never adds volleys.
    expect(later.length).toBeLessThanOrEqual(first.length);
    later.forEach((offset, index) =>
      expect(Math.abs(offset - (first[index] + cycleSeconds))).toBeLessThanOrEqual(TOLERANCE_SECONDS),
    );
  });
  test("at least one exported track repeats its whole first cycle within its segment", () => {
    expect(
      exported.some((track) => {
        const { first, later } = repeatedVolleys(track);
        return later.length > 0 && later.length === first.length;
      }),
    ).toBe(true);
  });
});
