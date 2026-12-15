/** DC-V59-28: how many bars the phase counter is cut into. */
export const PHASE_COUNTER_SEGMENTS = 30;

/** "Phase 2 - Eclipse" is "Eclipse"; a label with no name of its own stays whole. */
export function phaseNameOf(label: string): string {
  const dash = label.indexOf(" - ");
  return dash === -1 ? label : label.slice(dash + 3);
}

/** Whole segments covered by `progress` (0 to 1). The tolerance absorbs a product such as 29/30 * 30. */
export function filledSegments(progress: number): number {
  return Math.min(PHASE_COUNTER_SEGMENTS, Math.max(0, Math.floor(progress * PHASE_COUNTER_SEGMENTS + 1e-9)));
}
