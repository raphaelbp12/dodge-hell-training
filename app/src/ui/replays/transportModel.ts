import { PLAYBACK_SPEEDS, type PlaybackView, type ReplayMark } from "../../game/replay/playback";

/** How far the back and forward buttons jump. Presentation only. */
export const SKIP_SECONDS = 5;
/** A jump to a hit lands this long before it, so the viewer sees the approach. */
export const HIT_LEAD_IN_SECONDS = 1.5;
/** "Previous hit" within this time of a hit's landing point goes to the hit before it. */
export const PREVIOUS_HIT_GRACE_SECONDS = 1;
/** The shortest a hit mark is drawn, as a share of the largest, so a small hit stays visible. */
export const MIN_MARK_HEIGHT_FRACTION = 0.3;

type Timing = Pick<PlaybackView, "fixedStepSeconds">;

export const stepsOf = (seconds: number, view: Timing): number =>
  Math.round(seconds / view.fixedStepSeconds);

export function skipTarget(view: PlaybackView, seconds: number): number {
  const limit = Math.min(view.totalSteps, view.scannedSteps);
  return Math.max(0, Math.min(limit, view.step + stepsOf(seconds, view)));
}

/** One target per cluster of hits: a hit less than the lead-in after the one before joins its cluster. */
export function hitTargets(view: PlaybackView): number[] {
  const lead = stepsOf(HIT_LEAD_IN_SECONDS, view);
  const targets: number[] = [];
  let previousStep = -Infinity;
  for (const mark of view.marks) {
    if (mark.kind !== "hit") continue;
    if (mark.step - previousStep >= lead) targets.push(Math.max(0, mark.step - lead));
    previousStep = mark.step;
  }
  return targets;
}

export function nextHitTarget(view: PlaybackView): number | null {
  return hitTargets(view).find((target) => target > view.step) ?? null;
}

/** Like a music player's back button: within the grace it goes to the target before, else it restarts the current one. */
export function previousHitTarget(view: PlaybackView): number | null {
  const targets = hitTargets(view);
  const before = view.step - stepsOf(PREVIOUS_HIT_GRACE_SECONDS, view);
  return targets.findLast((t) => t < before) ?? targets.findLast((t) => t < view.step) ?? null;
}

export function slowerSpeed(speed: number): number {
  const index = PLAYBACK_SPEEDS.findIndex((candidate) => candidate >= speed);
  return PLAYBACK_SPEEDS[Math.max(0, (index === -1 ? PLAYBACK_SPEEDS.length : index) - 1)];
}

export function fasterSpeed(speed: number): number {
  return PLAYBACK_SPEEDS.find((candidate) => candidate > speed) ?? PLAYBACK_SPEEDS[PLAYBACK_SPEEDS.length - 1];
}

export const positionFraction = (step: number, totalSteps: number): number =>
  totalSteps > 0 ? step / totalSteps : 0;

/** "m:ss.t", from whole tenths so 59.96 s reads 1:00.0, not 0:60.0. */
export function timeLabel(steps: number, view: Timing): string {
  const tenths = Math.round(steps * view.fixedStepSeconds * 10);
  const minutes = Math.floor(tenths / 600);
  const seconds = Math.floor((tenths % 600) / 10);
  return `${minutes}:${String(seconds).padStart(2, "0")}.${tenths % 10}`;
}

export function markHeightFraction(damageHp: number, marks: readonly ReplayMark[]): number {
  const largest = marks.reduce((max, mark) => (mark.kind === "hit" ? Math.max(max, mark.damageHp) : max), 0);
  const share = largest > 0 ? damageHp / largest : 1;
  return Math.max(MIN_MARK_HEIGHT_FRACTION, Math.min(1, share));
}
