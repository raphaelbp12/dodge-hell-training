/** One stroke or fill of an emblem, on a 64 x 64 grid in `currentColor`. */
export type EmblemPath = Readonly<{
  d: string;
  filled?: boolean;
  strokeWidth?: number;
  opacity?: number;
  miterJoin?: boolean;
}>;

const circle = (cx: number, cy: number, r: number) => ellipse(cx, cy, r, r);
function ellipse(cx: number, cy: number, rx: number, ry: number): string {
  return `M${cx - rx} ${cy} a${rx} ${ry} 0 1 0 ${2 * rx} 0 a${rx} ${ry} 0 1 0 ${-2 * rx} 0 Z`;
}
const STAR = "M32 0 L37 25 L62 32 L37 39 L32 64 L27 39 L2 32 L27 25 Z";

/** Original monochrome glyphs, one per encounter id. */
export const BOSS_EMBLEMS: Readonly<Record<string, readonly EmblemPath[]>> = {
  "killer-bee-queen": [
    { d: "M20 14 L24 4 L28 11 L32 2 L36 11 L40 4 L44 14 Z", filled: true },
    { d: "M18 26 C6 16 2 30 14 34 M46 26 C58 16 62 30 50 34", strokeWidth: 3 },
    { d: ellipse(32, 38, 13, 20), strokeWidth: 4 },
    { d: "M20 32 H44 M19 41 H45 M22 50 H42", strokeWidth: 5 },
    { d: "M32 58 V63", strokeWidth: 3 },
  ],
  "crystal-worm": [
    { d: circle(14, 48, 10), filled: true },
    { d: circle(28, 38, 8), strokeWidth: 4 },
    { d: circle(40, 27, 6.5), filled: true },
    { d: circle(50, 17, 5), strokeWidth: 3.5 },
    { d: circle(57, 8, 3.5), filled: true },
  ],
  loom: [
    { d: "M4 14 L60 50 M4 50 L60 14 M4 32 H60", strokeWidth: 2, opacity: 0.7 },
    { d: "M2 32 C14 20 50 20 62 32 C50 44 14 44 2 32 Z", strokeWidth: 4 },
    { d: "M22 28 H42 V36 H22 Z", filled: true },
  ],
  miasma: [
    { d: "M32 6 L56 18 V44 L32 56 L8 44 V18 Z", strokeWidth: 4, miterJoin: true },
    { d: "M8 18 L32 30 L56 18 M32 30 V56", strokeWidth: 3 },
    { d: "M32 6 L56 18 L32 30 L8 18 Z", filled: true },
    { d: "M18 48 V58 M44 50 V62", strokeWidth: 4 },
  ],
  patience: [
    { d: "M14 4 H50 M14 60 H50", strokeWidth: 5 },
    {
      d: "M18 6 C18 24 30 26 30 32 C30 38 18 40 18 58 H46 C46 40 34 38 34 32 C34 26 46 24 46 6",
      strokeWidth: 4,
    },
    { d: "M24 52 L32 40 L40 52 Z", filled: true },
    { d: "M32 34 V40", strokeWidth: 2 },
  ],
  celestial: [
    { d: STAR, filled: true, opacity: 0.35 },
    { d: STAR, strokeWidth: 2.5 },
    { d: "M16 32 C22 22 42 22 48 32 C42 42 22 42 16 32 Z", strokeWidth: 3.5 },
    { d: circle(32, 32, 5), filled: true },
  ],
  orrery: [
    { d: circle(32, 32, 12), strokeWidth: 2.5 },
    { d: circle(32, 32, 26), strokeWidth: 2.5 },
    { d: circle(32, 20, 3.5), filled: true },
    { d: circle(54, 44, 3.5), filled: true },
  ],
  "kitsune-umi": [
    { d: circle(32, 36, 12), strokeWidth: 3.5 },
    { d: "M32 24 V48", strokeWidth: 3 },
    { d: "M16 22 C8 10 2 22 14 28 M48 22 C56 10 62 22 50 28", strokeWidth: 3 },
    { d: circle(32, 36, 4), filled: true },
  ],
  leucoryx: [
    { d: "M18 16 V48 C18 56 46 56 46 48 V16", strokeWidth: 4 },
    { d: ellipse(32, 16, 14, 5), strokeWidth: 4 },
    { d: circle(32, 36, 8), strokeWidth: 2.5 },
    { d: circle(32, 36, 3), filled: true },
  ],
};

export const FALLBACK_EMBLEM: readonly EmblemPath[] = [{ d: circle(32, 32, 20), filled: true }];
