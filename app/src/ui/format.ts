/** "<n> s" with a site-chosen decimal count. */
export const formatSeconds = (seconds: number, digits: number): string =>
  `${seconds.toFixed(digits)} s`;

export const bossHealthPercent = (fraction: number): number =>
  Math.ceil(fraction * 100);

export const healthPercent = (hp: number, max: number): number =>
  Math.max(0, Math.min(100, (hp / max) * 100));

/** A clock multiplier with at most two decimals and no trailing zeros: 2 is "x2", 5/3 is "x1.67". */
export const formatMultiplier = (multiplier: number): string => `x${Number(multiplier.toFixed(2))}`;

export const formatZoom = (zoom: number): string =>
  zoom.toFixed(3).replace(/0+$/, "").replace(/\.$/, "");
