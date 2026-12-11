import { decorColours } from "./palette";

/** The shared drawings an archetype can wear; `none` draws nothing (ground markings, hidden or point-sized bodies). */
export type LookKind =
  | "queen"
  | "bee"
  | "nest"
  | "crystal"
  | "portal"
  | "cube"
  | "king"
  | "shade"
  | "loom"
  | "turret"
  | "generic"
  | "none";

export type Look = Readonly<{ kind: LookKind; accent: number }>;

const c = decorColours;

/** Presentation-only look per enemy archetype id (one entry per file in `src/game/data/enemies/`). */
export const LOOKS: Readonly<Record<string, Look>> = {
  "killer-bee-queen": { kind: "queen", accent: c.wingQueen },
  "adolescent-blue-beehemoth": { kind: "bee", accent: c.wingBlue },
  "adolescent-red-beehemoth": { kind: "bee", accent: c.wingRed },
  "adolescent-yellow-beehemoth": { kind: "bee", accent: c.wingYellow },
  "blue-killer-bee": { kind: "bee", accent: c.wingBlue },
  "red-killer-bee": { kind: "bee", accent: c.wingRed },
  "yellow-killer-bee": { kind: "bee", accent: c.wingYellow },
  "small-worker-bee": { kind: "bee", accent: c.wingQueen },
  "killer-bee-nest-blue": { kind: "nest", accent: c.wingBlue },
  "killer-bee-nest-red": { kind: "nest", accent: c.wingRed },
  "killer-bee-nest-yellow": { kind: "nest", accent: c.wingYellow },
  "crystal-worm-child-head": { kind: "crystal", accent: c.crystalCore },
  "celestial-prism": { kind: "crystal", accent: c.lilac },
  "celestial-gunner": { kind: "turret", accent: c.lilac },
  "loom-core": { kind: "loom", accent: c.thread },
  "loom-post": { kind: "turret", accent: c.thread },
  "loom-shuttle": { kind: "generic", accent: c.thread },
  "miasma-cube": { kind: "cube", accent: c.miasma },
  "miasma-portal": { kind: "portal", accent: c.miasma },
  "miasma-red-portal": { kind: "portal", accent: c.portalRed },
  "patience-king": { kind: "king", accent: c.royalCape },
  "patience-shade": { kind: "shade", accent: c.shadeGlow },
  // Point-sized (3e-13 tile) body: nothing to dress.
  "patience-turret": { kind: "none", accent: c.ink },
  // `drawAs` ground marking and hidden spawner: the renderer draws no body.
  "celestial-portal": { kind: "none", accent: c.ink },
  "celestial-spawner": { kind: "none", accent: c.ink },
};

/** Shadow and eyes, so an archetype added later still looks alive. */
export const FALLBACK_LOOK: Look = { kind: "generic", accent: c.thread };

export function lookOf(archetypeId: string): Look {
  return LOOKS[archetypeId] ?? FALLBACK_LOOK;
}
