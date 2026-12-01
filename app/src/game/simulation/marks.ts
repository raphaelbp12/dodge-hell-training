import type { AttackMarks } from "../config/encounter";

/** One marked volley: its offset from the segment's entry and its place in the burst count. */
export type MarkedVolley = Readonly<{
  offsetSeconds: number;
  burstIndex: number;
  shotIndex: number;
}>;

/**
 * Whether a volley at `offsetSeconds` is due by `atSeconds`, with the same
 * relative rounding tolerance the cadence clock uses, so a volley computed as
 * `k * period` still fires on the step that lands on it.
 */
function dueBy(offsetSeconds: number, atSeconds: number): boolean {
  const tolerance =
    Math.max(Math.abs(offsetSeconds), Math.abs(atSeconds)) * Number.EPSILON * 16;
  return offsetSeconds <= atSeconds + tolerance;
}

/**
 * Plan V23 Q05-Q09: every volley of `marks` whose offset is in the half-open
 * span (`fromOffsetSeconds`, `toOffsetSeconds`], in time order. Without a
 * period the marks fire once. With one, cycle `k` is the marks shifted by
 * `k * periodSeconds`; a cycle whose first volley is after the stop does not
 * start, and a started cycle finishes. Each cycle is computed from `k`
 * directly so error never accumulates, and only the cycles that can reach
 * the span are visited.
 */
export function markedVolleysBetween(
  marks: AttackMarks,
  fromOffsetSeconds: number,
  toOffsetSeconds: number,
): MarkedVolley[] {
  const { bursts, periodSeconds, stopAfterSeconds } = marks;
  const first = bursts[0][0];
  const last = bursts[bursts.length - 1][bursts[bursts.length - 1].length - 1];
  let firstCycle = 0;
  let lastCycle = 0;
  const repeats = periodSeconds !== undefined && periodSeconds > 0;
  if (repeats) {
    firstCycle = Math.max(0, Math.floor((fromOffsetSeconds - last) / periodSeconds) - 1);
    lastCycle = Math.floor((toOffsetSeconds - first) / periodSeconds) + 1;
  }
  const volleys: MarkedVolley[] = [];
  for (let cycle = firstCycle; cycle <= lastCycle; cycle++) {
    const shift = repeats ? cycle * periodSeconds : 0;
    if (stopAfterSeconds !== undefined && !dueBy(first + shift, stopAfterSeconds)) break;
    for (let burst = 0; burst < bursts.length; burst++) {
      for (let shot = 0; shot < bursts[burst].length; shot++) {
        const offsetSeconds = bursts[burst][shot] + shift;
        if (dueBy(offsetSeconds, toOffsetSeconds) && !dueBy(offsetSeconds, fromOffsetSeconds))
          volleys.push({
            offsetSeconds,
            burstIndex: cycle * bursts.length + burst,
            shotIndex: shot,
          });
      }
    }
  }
  if (repeats)
    volleys.sort(
      (a, b) =>
        a.offsetSeconds - b.offsetSeconds ||
        a.burstIndex - b.burstIndex ||
        a.shotIndex - b.shotIndex,
    );
  return volleys;
}

/** The fewest marks an attack needs to have a cycle of its own (D-30-5). */
const MIN_MARKS_FOR_CYCLE = 2;

/**
 * Plan V30 D-30-4 to D-30-9: each attack's effective repeat period, in the
 * order of `attacks`. An authored `periodSeconds` wins and stays out of the
 * maximum. Every other marked attack, single-mark ones included, uses the
 * segment's derived period: the largest cycle `lastMark + (lastMark -
 * firstMark) / (markCount - 1)` among those with two or more marks, counted
 * over the flattened mark list. An attack without marks has no period.
 * Returns `undefined` when no attack yields a cycle and no period is derived
 * (the open edge of plan V30: an all-single-mark segment).
 * Production calls `derivedMarkPeriod`; this per-attack view is kept for the
 * parity and draft-preview tests, which need each attack's effective period.
 */
export function effectiveMarkPeriods(
  attacks: readonly Readonly<{ marks?: AttackMarks }>[],
): (number | undefined)[] | undefined {
  const derived = derivedMarkPeriod(attacks);
  if (derived === undefined) return undefined;
  return attacks.map(({ marks }) =>
    marks === undefined ? undefined : (marks.periodSeconds ?? derived),
  );
}

/** The segment's derived period alone (see `effectiveMarkPeriods`), without allocating. */
export function derivedMarkPeriod(
  attacks: readonly Readonly<{ marks?: AttackMarks }>[],
): number | undefined {
  let derived = -Infinity;
  for (const { marks } of attacks) {
    if (marks === undefined || marks.periodSeconds !== undefined) continue;
    const { bursts } = marks;
    let markCount = 0;
    for (const burst of bursts) markCount += burst.length;
    if (markCount < MIN_MARKS_FOR_CYCLE) continue;
    const firstMark = bursts[0][0];
    const lastBurst = bursts[bursts.length - 1];
    const lastMark = lastBurst[lastBurst.length - 1];
    const cycle = lastMark + (lastMark - firstMark) / (markCount - 1);
    // A cycle must be positive: marks all at 0 s derive no period (phase 108).
    if (cycle > 0) derived = Math.max(derived, cycle);
  }
  return derived === -Infinity ? undefined : derived;
}
