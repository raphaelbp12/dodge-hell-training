/** "<n> s" with a site-chosen decimal count. */
export const formatSeconds = (seconds: number, digits: number): string =>
  `${seconds.toFixed(digits)} s`;

export const bossHealthPercent = (fraction: number): number =>
  Math.ceil(fraction * 100);

export const healthPercent = (hp: number, max: number): number =>
  Math.max(0, Math.min(100, (hp / max) * 100));

export const formatZoom = (zoom: number): string =>
  zoom.toFixed(3).replace(/0+$/, "").replace(/\.$/, "");
