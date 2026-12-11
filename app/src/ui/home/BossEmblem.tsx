import type { ReactNode } from "react";

/** Original monochrome glyphs, drawn in `currentColor` on a 64 x 64 grid. */
const EMBLEMS: Readonly<Record<string, ReactNode>> = {
  "killer-bee-queen": (
    <>
      <path d="M20 14 L24 4 L28 11 L32 2 L36 11 L40 4 L44 14 Z" fill="currentColor" />
      <path d="M18 26 C6 16 2 30 14 34 M46 26 C58 16 62 30 50 34" fill="none" strokeWidth="3" />
      <ellipse cx="32" cy="38" rx="13" ry="20" fill="none" strokeWidth="4" />
      <path d="M20 32 H44 M19 41 H45 M22 50 H42" strokeWidth="5" />
      <path d="M32 58 V63" strokeWidth="3" />
    </>
  ),
  "crystal-worm": (
    <>
      <circle cx="14" cy="48" r="10" fill="currentColor" />
      <circle cx="28" cy="38" r="8" fill="none" strokeWidth="4" />
      <circle cx="40" cy="27" r="6.5" fill="currentColor" />
      <circle cx="50" cy="17" r="5" fill="none" strokeWidth="3.5" />
      <circle cx="57" cy="8" r="3.5" fill="currentColor" />
    </>
  ),
  loom: (
    <>
      <path d="M4 14 L60 50 M4 50 L60 14 M4 32 H60" strokeWidth="2" opacity="0.7" />
      <path d="M2 32 C14 20 50 20 62 32 C50 44 14 44 2 32 Z" fill="none" strokeWidth="4" />
      <rect x="22" y="28" width="20" height="8" fill="currentColor" />
    </>
  ),
  miasma: (
    <>
      <path d="M32 6 L56 18 V44 L32 56 L8 44 V18 Z" fill="none" strokeWidth="4" strokeLinejoin="miter" />
      <path d="M8 18 L32 30 L56 18 M32 30 V56" strokeWidth="3" />
      <path d="M32 6 L56 18 L32 30 L8 18 Z" fill="currentColor" />
      <path d="M18 48 V58 M44 50 V62" strokeWidth="4" />
    </>
  ),
  patience: (
    <>
      <path d="M14 4 H50 M14 60 H50" strokeWidth="5" />
      <path d="M18 6 C18 24 30 26 30 32 C30 38 18 40 18 58 H46 C46 40 34 38 34 32 C34 26 46 24 46 6" fill="none" strokeWidth="4" />
      <path d="M24 52 L32 40 L40 52 Z" fill="currentColor" />
      <path d="M32 34 V40" strokeWidth="2" />
    </>
  ),
  celestial: (
    <>
      <path d="M32 0 L37 25 L62 32 L37 39 L32 64 L27 39 L2 32 L27 25 Z" fill="currentColor" opacity="0.35" />
      <path d="M32 0 L37 25 L62 32 L37 39 L32 64 L27 39 L2 32 L27 25 Z" fill="none" strokeWidth="2.5" />
      <path d="M16 32 C22 22 42 22 48 32 C42 42 22 42 16 32 Z" fill="none" strokeWidth="3.5" />
      <circle cx="32" cy="32" r="5" fill="currentColor" />
    </>
  ),
};

export function BossEmblem({ id }: { id: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      width="56"
      height="56"
      stroke="currentColor"
      strokeLinecap="square"
      aria-hidden="true"
    >
      {EMBLEMS[id] ?? <circle cx="32" cy="32" r="20" fill="currentColor" />}
    </svg>
  );
}
