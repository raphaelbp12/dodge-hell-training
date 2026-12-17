import { BOSS_EMBLEMS, FALLBACK_EMBLEM } from "./bossEmblems";

/** Draws an encounter's emblem from its path data in `currentColor`. */
export function BossEmblem({ id, className }: { id: string; className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 64 64"
      stroke="currentColor"
      strokeLinecap="square"
      aria-hidden="true"
    >
      {(BOSS_EMBLEMS[id] ?? FALLBACK_EMBLEM).map((path, index) => (
        <path
          key={index}
          d={path.d}
          fill={path.filled ? "currentColor" : "none"}
          strokeWidth={path.strokeWidth}
          opacity={path.opacity}
        />
      ))}
    </svg>
  );
}
