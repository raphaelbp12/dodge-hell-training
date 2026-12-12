/** Every colour the juice layer draws (0xRRGGBB); unit-tested against `reservedColourReason`. */
export const juicePalette = {
  /** Player hit: hot gold sparks. */
  hitSparks: [0xffd25a, 0xffd890, 0xffe08a],
  hitRing: 0xffd060,
  /** Weapon zone damage on enemies: cool sparks. */
  weaponSparks: [0x8fe8f0, 0x7fd0ff],
  killBurst: [0xffd25a, 0x8fe8f0, 0xb8c4e0],
  bombRing: 0xffcf6a,
  bombDebris: [0xc79a54, 0xa8743a, 0xffd060],
  deathPuff: [0x9a86b8, 0x7a6a98, 0xb8a8d0],
  spawnRing: 0xa890d8,
  go: 0xffd25a,
  /** Player shatter fragments, kept off near-white. */
  shatter: [0xb8c4e0, 0xd8dcf0, 0x9aa8d0],
  deathRing: 0x7a3a8a,
  confetti: [0xffd25a, 0xf0d070, 0xe8c050, 0xffdc7a],
  trail: 0x7a6aa0,
  glow: 0x6a4c2a,
  mote: 0x9a8cb8,
  /** Graze: a tight near miss answers with pale gold sparks and a thin ring. */
  grazeSparks: [0xffe27a, 0xfff0a8, 0xffd25a],
  grazeRing: 0xffe27a,
  /** The sword blade along the weapon zone; cool steel, kept off the reserved colours. */
  blade: {
    edge: 0x5fb4d6,
    core: 0xb4e6f4,
    shimmer: 0xcdf0f8,
    tip: 0x9fe0f0,
  },
  /** Phase-change pulse by telegraph colour name. */
  telegraph: {
    white: 0xc8d0e8,
    amber: 0xffd060,
    red: 0xc0283c,
    violet: 0xa078ff,
    cyan: 0x50e0f0,
  } as Readonly<Record<string, number>>,
} as const;

/** The blade is never drawn above this alpha, so it cannot blend into a reserved colour over honey. */
export const BLADE_MAX_ALPHA = 0.7;

export function allJuiceColours(): number[] {
  return Object.values(juicePalette).flatMap((value) =>
    Array.isArray(value)
      ? value
      : typeof value === "number"
        ? [value]
        : Object.values(value),
  ) as number[];
}
