import { BossEmblem } from "../home/BossEmblem";
import pixelArt from "./pixel-art.json";

/** Boss sprites are keyed by encounter id, portals by dungeon (docs/boss-art-source.md). */
export type ArtId = keyof typeof pixelArt;

type Grid = Readonly<{ palette: readonly string[]; rows: readonly string[] }>;
const GRIDS: Readonly<Record<string, Grid>> = pixelArt;

/** One path per colour: each run of a colour in a row is a 1-pixel-high bar. */
function colourPaths({ palette, rows }: Grid): { fill: string; d: string }[] {
  const bars = palette.map(() => "");
  rows.forEach((row, y) => {
    for (const run of row.matchAll(/([^.])\1*/g))
      bars[parseInt(run[1], 36)] += `M${run.index} ${y}h${run[0].length}v1h-${run[0].length}z`;
  });
  return palette.map((fill, index) => ({ fill, d: bars[index] })).filter(({ d }) => d !== "");
}

/** A pixel grid as inline SVG; the caller's CSS sets its height. */
export function PixelArt({ id, className }: { id: ArtId; className?: string }) {
  const grid = GRIDS[id];
  return (
    <svg
      className={className}
      viewBox={`0 0 ${grid.rows[0].length} ${grid.rows.length}`}
      preserveAspectRatio="xMidYMax meet"
      shapeRendering="crispEdges"
      aria-hidden="true"
      data-art={id}
    >
      {colourPaths(grid).map((path) => (
        <path key={path.fill} {...path} />
      ))}
    </svg>
  );
}

/** A boss as its sprite, or as its emblem when the fight is a Dodge Hell original. */
export function BossArt({ encounterId, className }: { encounterId: string; className?: string }) {
  return encounterId in GRIDS ? (
    <PixelArt id={encounterId as ArtId} className={className} />
  ) : (
    <BossEmblem id={encounterId} className={className} />
  );
}
