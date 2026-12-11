/** Clamps a value into [0, 1]. */
export const clampUnit = (value: number): number => Math.min(1, Math.max(0, value));

/** Wraps an angle in degrees into [0, 360), for negative input too. */
export const wrapDegrees = (degrees: number): number => ((degrees % 360) + 360) % 360;
