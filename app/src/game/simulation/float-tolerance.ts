/** The slack, in seconds, that absorbs float rounding around a time of this magnitude (16 ulp). */
export function roundingToleranceSeconds(magnitudeSeconds: number): number {
  return magnitudeSeconds * Number.EPSILON * 16;
}
