import { decorColours } from "./palette";

/** The shared drawings an archetype can wear; `none` draws nothing (ground markings, hidden or point-sized bodies). */
export type LookKind =
  | "bee"
  | "nest"
  | "portal"
  | "shade"
  | "turret"
  | "planet"
  | "lamp"
  | "furnace"
  | "signal"
  | "wagon"
  | "generic"
  | "none";

/** A pixel sprite drawn in place of the body polygon: a grid in `src/ui/art/pixel-art.json`. */
export type BodySprite = Readonly<{
  art: string;
  cellsPerTile: number;
  /**
   * Where the middle of the hit area lies on the sprite: 0 is its top edge, 0.5 its middle, 1 its bottom. A boss the
   * player can strike keeps 0.5 and moves the hit area with `body.offsetYTiles` in the enemy's file instead.
   */
  positionShare: number;
}>;

export type Look = Readonly<{ kind: LookKind; accent: number; sprite?: BodySprite }>;

const c = decorColours;

/** A boss drawn as its sprite over a plain shadow. */
const boss = (art: string, cellsPerTile: number, positionShare = 0.5): Look => ({
  kind: "generic",
  accent: c.thread,
  sprite: { art, cellsPerTile, positionShare },
});

/**
 * A character of the recreation's client, drawn as its sprite. The client draws a character with its feet on its position
 * and every shot 0.5 tiles above its point; we draw shots on their points, so the feet go 0.5 tiles BELOW the position:
 * positionShare = 1 - 0.5 x cellsPerTile / rows. A character's scale is 1000 / Size cells of the original per tile
 * (Dancer Miko, Size 140: 7.143). The struck area stays centred on the position (`body`, no offset).
 */
const standing = (art: string, cellsPerTile: number, rows: number): Look =>
  boss(art, cellsPerTile, 1 - (0.5 * cellsPerTile) / rows);

/** Presentation-only look per enemy archetype id (one entry per file in `src/game/data/enemies/`). */
export const LOOKS: Readonly<Record<string, Look>> = {
  "killer-bee-queen": boss("killer-bee-queen", 7.5),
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
  "crystal-worm-child-head": boss("crystal-worm", 10),
  "celestial-prism": boss("celestial", 10),
  "celestial-gunner": { kind: "turret", accent: c.lilac },
  "loom-core": boss("loom", 15 / 2),
  "loom-post": { kind: "turret", accent: c.thread },
  "loom-shuttle": { kind: "generic", accent: c.thread },
  "miasma-cube": boss("miasma", 7.5),
  "miasma-portal": { kind: "portal", accent: c.miasma },
  "miasma-red-portal": { kind: "portal", accent: c.portalRed },
  "patience-king": boss("patience", 10),
  "patience-shade": { kind: "shade", accent: c.shadeGlow },
  // Point-sized (3e-13 tile) body: nothing to dress.
  "patience-turret": { kind: "none", accent: c.ink },
  // `drawAs` ground marking and hidden spawner: the renderer draws no body.
  "celestial-portal": { kind: "none", accent: c.ink },
  "celestial-spawner": { kind: "none", accent: c.ink },
  // Plan V59 "Look": the Sun, the Lamp and the Wanderer.
  "orrery-core": boss("orrery", 15 / 2),
  "orrery-lamp": { kind: "lamp", accent: c.paleGold },
  "orrery-wanderer": { kind: "planet", accent: c.moonBlue },
  // Point-sized posts, a hidden spawner and a ground-hazard star: nothing to dress.
  "orrery-cage-post-inner": { kind: "none", accent: c.ink },
  "orrery-cage-post-outer": { kind: "none", accent: c.ink },
  "orrery-rim-post": { kind: "none", accent: c.ink },
  "orrery-sky": { kind: "none", accent: c.ink },
  "orrery-star": { kind: "none", accent: c.ink },
  // DC-V59-27, the Eclipse: its Moons are dressed like the Wanderer; its lane posts are point-sized.
  "orrery-moon": { kind: "planet", accent: c.moonBlue },
  "orrery-lane-post-near": { kind: "none", accent: c.ink },
  "orrery-lane-post-far": { kind: "none", accent: c.ink },
  // DC-V59-31, Transit: the Traveller is dressed like the Wanderer.
  "orrery-traveller": { kind: "planet", accent: c.moonBlue },
  // Leucoryx counter (docs/leucoryx-encounter.md v7): authored placeholder looks.
  "leucoryx-cylinder": boss("leucoryx", 7.5),
  "leucoryx-gun": { kind: "turret", accent: c.leucoryxSteel },
  // Ground-hazard portal and hidden tank columns: the renderer draws no body.
  "leucoryx-portal": { kind: "none", accent: c.ink },
  "leucoryx-tank-column": { kind: "none", accent: c.ink },
  // Umi Simulator Rage: hidden controller and hidden lantern zone anchor; the boss is the only drawn enemy.
  "umi-controller": { kind: "none", accent: c.ink },
  // The original is 16 cells high at Size 130 (2.08 tiles); ours has 17 rows, so 17 / 2.08 cells per tile.
  "umi-boss": standing("kitsune-umi", 17 / 2.08, 17),
  "umi-lantern": { kind: "none", accent: c.ink },
  // Plan V60 Foundry: the Crucible and its three furnaces.
  "foundry-crucible": boss("foundry", 17 / 2.4),
  "foundry-furnace": { kind: "furnace", accent: c.iron },
  // Plan V61 Switchyard: the Shunter, the signal lamp and the wagon; the post is hidden.
  "switchyard-shunter": boss("switchyard", 13 / 1.8),
  "switchyard-signal": { kind: "signal", accent: c.lampAmber },
  "switchyard-wagon": { kind: "wagon", accent: c.steel },
  "switchyard-post": { kind: "none", accent: c.ink },
  // Dancer Miko (docs/exalted-sanctum/moonlight-village.md): her shots leave from near her feet. The lantern is a hidden zone anchor, like Umi's.
  "miko-dancer": standing("dancer-miko", 1000 / 140, 16),
  "miko-lantern": { kind: "none", accent: c.ink },
  // Drummer Kaguya (docs/exalted-sanctum/sheets/kaguya.md): drawn as Miko is, 1000 / Size 140, feet half a tile below her position. Every helper is hidden.
  "kaguya-drummer": standing("drummer-kaguya", 1000 / 140, 16),
  "kaguya-lantern": { kind: "none", accent: c.ink },
  "kaguya-centre-1": { kind: "none", accent: c.ink },
  "kaguya-bolt-7-cross": { kind: "none", accent: c.ink },
  "kaguya-bolt-7-plus": { kind: "none", accent: c.ink },
  "kaguya-centre-7": { kind: "none", accent: c.ink },
  "kaguya-centre-6": { kind: "none", accent: c.ink },
  "kaguya-hex-5": { kind: "none", accent: c.ink },
  "kaguya-centre-5": { kind: "none", accent: c.ink },
  "kaguya-wall-a": { kind: "none", accent: c.ink },
  "kaguya-wall-b": { kind: "none", accent: c.ink },
  "kaguya-wall-c": { kind: "none", accent: c.ink },
  "kaguya-wall-d": { kind: "none", accent: c.ink },
  "kaguya-centre-4": { kind: "none", accent: c.ink },
  "kaguya-drum": { kind: "none", accent: c.ink },
  "kaguya-centre-3": { kind: "none", accent: c.ink },
  "kaguya-dome-k3": { kind: "none", accent: c.ink },
  "kaguya-dome-k2": { kind: "none", accent: c.ink },
  "kaguya-centre-2": { kind: "none", accent: c.ink },
  "miko-edge-spawner": { kind: "none", accent: c.ink },
  "miko-walker-1": { kind: "none", accent: c.ink },
  "miko-walker-2": { kind: "none", accent: c.ink },
  // Floral Burst: a hidden spawner and its two hidden casters, which only give the fans their heading.
  "miko-burst-spawner": { kind: "none", accent: c.ink },
  "miko-fan-caster": { kind: "none", accent: c.ink },
  "miko-wall-caster": { kind: "none", accent: c.ink },
  // Sage Genji: a struck boss whose 2 x 2 hit area is centred on his position, as the extract has it, and the client draws a character with its feet 0.5 tiles below its position (scale 1000 / Size cells a tile, his sprite has 16 rows). The rigs and the lantern are hidden anchors.
  "genji-sage": boss("sage-genji", 1000 / 140, 1 - (0.5 * 1000) / 140 / 16),
  "genji-lantern": { kind: "none", accent: c.ink },
  "genji-rig-1": { kind: "none", accent: c.ink },
  "genji-rig-2": { kind: "none", accent: c.ink },
  "genji-rig-3": { kind: "none", accent: c.ink },
  "genji-rig-4": { kind: "none", accent: c.ink },
  "genji-rig-5": { kind: "none", accent: c.ink },
  "genji-rig-6": { kind: "none", accent: c.ink },
  "genji-rig-7": { kind: "none", accent: c.ink },
  "genji-rig-8": { kind: "none", accent: c.ink },
};

/** A shadow only, so an archetype added later is still grounded. */
export const FALLBACK_LOOK: Look = { kind: "generic", accent: c.thread };

export function lookOf(archetypeId: string): Look {
  return LOOKS[archetypeId] ?? FALLBACK_LOOK;
}
