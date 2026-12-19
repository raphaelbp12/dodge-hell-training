/** One stroke or fill of an emblem, on a 64 x 64 grid in `currentColor`. */
export type EmblemPath = Readonly<{
  d: string;
  filled?: boolean;
  strokeWidth?: number;
  opacity?: number;
}>;

const circle = (cx: number, cy: number, r: number) =>
  `M${cx - r} ${cy} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0 Z`;

/** Original monochrome glyphs for the Dodge Hell originals, which have no RotMG sprite. */
export const BOSS_EMBLEMS: Readonly<Record<string, readonly EmblemPath[]>> = {
  loom: [
    { d: "M4 14 L60 50 M4 50 L60 14 M4 32 H60", strokeWidth: 2, opacity: 0.7 },
    { d: "M2 32 C14 20 50 20 62 32 C50 44 14 44 2 32 Z", strokeWidth: 4 },
    { d: "M22 28 H42 V36 H22 Z", filled: true },
  ],
  orrery: [
    { d: circle(32, 32, 12), strokeWidth: 2.5 },
    { d: circle(32, 32, 26), strokeWidth: 2.5 },
    { d: circle(32, 20, 3.5), filled: true },
    { d: circle(54, 44, 3.5), filled: true },
  ],
  // Plan V60: one ring with three filled dots round it, one for each furnace, placed as the furnaces
  // stand in the arena (y points down): one below, two above.
  foundry: [
    { d: circle(32, 32, 13), strokeWidth: 3 },
    { d: circle(32, 56, 4), filled: true },
    { d: circle(52.8, 20, 4), filled: true },
    { d: circle(11.2, 20, 4), filled: true },
  ],
  // Plan V61: one line that forks into two, with a dot on one branch.
  switchyard: [
    { d: "M32 58 V34 L14 10 M32 34 L50 10", strokeWidth: 3 },
    { d: circle(42.8, 19.6, 4), filled: true },
  ],
};

export const FALLBACK_EMBLEM: readonly EmblemPath[] = [{ d: circle(32, 32, 20), filled: true }];
