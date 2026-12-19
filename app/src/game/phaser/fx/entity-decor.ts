import Phaser from "phaser";
import pixelArt from "../../../ui/art/pixel-art.json";
import { archetypeOf } from "../../config/encounter/lookup";
import type { Vector2 } from "../../models";
import { bodyCenterOf } from "../../simulation/enemies";
import type { SimulationState } from "../../simulation/simulation";
import { uprightOrientation } from "../camera-upright";
import { pixelsPerTile, presentation } from "../presentation";
import { telegraphColourOf } from "../telegraph";
import { type DecorContext, drawingOf } from "./decor/draw-looks";
import { type BodyExtents, bodyExtentsOf, DecorClock, localDirection } from "./decor/geometry";
import { type BodySprite, lookOf } from "./decor/looks";
import { Pen } from "./decor/pen";
import { drawCarapace, type PlayerPose } from "./decor/player-look";

/** Under the bodies (depth 1), over the floor (0). */
const UNDER_DEPTH = 0.5;
/** Under the bodies, so a sprite never covers the player or a minion. */
const SPRITE_DEPTH = 0.9;
/** Just under its sprite: a filter blurs what it is put on, so the glow is on a copy and the sprite stays sharp. */
const HALO_DEPTH = 0.89;
/** Strength of the glow, and its reach in sprite cells. */
const GLOW = { strength: 6, cells: 3 } as const;
/** Over the bodies, under the shot images (1.9). */
const OVER_DEPTH = 1.5;
/** A body smaller than this (tiles) has nothing worth dressing. */
const MIN_DECORATED_HALF_EXTENT_TILES = 0.05;
/** Player speed (tiles per second) at which the Carapace's wing cases move fully. */
const FULL_MOTION_TILES_PER_SECOND = 6;
/** Share of the new facing taken each frame, so the Carapace turns smoothly. */
const FACING_EASE = 0.25;
/** Distance per step of the gait (tiles): between five and six steps a second at the Paladin's 7 tiles/s. */
const STEP_TILES = 1.25;

type PixelGrid = Readonly<{ palette: readonly string[]; rows: readonly string[] }>;
const GRIDS: Readonly<Record<string, PixelGrid>> = pixelArt;

/** One texture per grid, drawn once and kept for the game's life. */
function spriteTexture(scene: Phaser.Scene, art: string): string {
  const key = `body-sprite-${art}`;
  if (scene.textures.exists(key)) return key;
  const { palette, rows } = GRIDS[art]!;
  const texture = scene.textures.createCanvas(key, rows[0]!.length, rows.length)!;
  rows.forEach((row, y) =>
    [...row].forEach((cell, x) => {
      if (cell === ".") return;
      texture.context.fillStyle = palette[parseInt(cell, 36)]!;
      texture.context.fillRect(x, y, 1, 1);
    }),
  );
  texture.refresh();
  texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
  return key;
}

/**
 * Presentation-only decoration of the player and enemies (shadows, wings,
 * markings ...), drawn around and inside the hitbox polygons `ArenaRenderer`
 * keeps drawing unchanged. A look with a sprite is drawn here in place of its polygon. Shared by the live encounter and the Home preview.
 */
export class EntityDecor {
  private readonly scene: Phaser.Scene;
  private readonly sprites: { body: Phaser.GameObjects.Image; halo: Phaser.GameObjects.Image }[] = [];
  private readonly getState: () => SimulationState;
  private readonly under: Phaser.GameObjects.Graphics;
  private readonly over: Phaser.GameObjects.Graphics;
  private readonly pen = new Pen();
  private readonly clock = new DecorClock();
  private readonly extents = new WeakMap<readonly Vector2[], BodyExtents>();
  private readonly ctx: DecorContext = { t: 0, lookX: 0, lookY: 0, accent: 0, seed: 0 };
  private readonly pose: PlayerPose = { facingX: 0, facingY: 1, motion: 0, stride: 0 };
  private readonly direction = { x: 0, y: 0 };
  private lastPlayerX = Number.NaN;
  private lastPlayerY = Number.NaN;
  private lastElapsedSeconds = 0;

  constructor(scene: Phaser.Scene, getState: () => SimulationState) {
    this.scene = scene;
    this.getState = getState;
    this.under = scene.add.graphics().setDepth(UNDER_DEPTH);
    this.over = scene.add.graphics().setDepth(OVER_DEPTH);
  }

  /** Called once per drawn frame, after the bodies and projectiles. */
  draw(_zoom: number, cameraRotation: number): void {
    const state = this.getState();
    const t = this.clock.advance(state.elapsedSeconds);
    const orientation = uprightOrientation(cameraRotation);
    const { player } = state;
    const ctx = this.ctx;
    this.under.clear();
    this.over.clear();
    let sprites = 0;
    for (const enemy of state.enemies) {
      const archetype = archetypeOf(state.config, enemy.archetypeId);
      const look = lookOf(enemy.archetypeId);
      if (archetype.drawAs || look.kind === "none") continue;
      const center = bodyCenterOf(state.config, enemy);
      const body = this.extentsOf(archetype.verticesTiles);
      if (body.halfWidthTiles < MIN_DECORATED_HALF_EXTENT_TILES) continue;
      localDirection(
        player.positionTiles.x - center.x,
        player.positionTiles.y - center.y,
        orientation,
        this.direction,
      );
      ctx.t = t;
      ctx.lookX = this.direction.x;
      ctx.lookY = this.direction.y;
      ctx.accent = look.accent;
      ctx.seed = enemy.id;
      const drawing = drawingOf(look.kind);
      if (look.sprite) {
        const telegraph = telegraphColourOf(state, enemy);
        const colour = telegraph && presentation.telegraphColors[telegraph];
        const { body: image, halo } = this.placeSprite(sprites++, look.sprite, center, orientation, colour);
        // Its shadow lies at the sprite's feet, which can be below the hitbox.
        const toSide = image.displayWidth / 2 / pixelsPerTile;
        const toFeet = (image.displayHeight * (1 - look.sprite.positionShare)) / pixelsPerTile;
        const pen = this.pen.frame(this.under, center, orientation, toSide, toFeet);
        drawing.under(pen, ctx);
        // The canvas renderer has no filters, so the warning is a disc behind the sprite there.
        if (colour !== null && !halo.filters) pen.circle(0, 0, 1.2, colour);
        continue;
      }
      drawing.under(this.framed(this.under, center, orientation, body, false), ctx);
      drawing.over(this.framed(this.over, center, orientation, body, true), ctx);
    }
    for (const spare of this.sprites.slice(sprites)) {
      spare.body.setVisible(false);
      spare.halo.setVisible(false);
    }
    this.updatePose(state, orientation);
    const body = this.extentsOf(state.config.player.verticesTiles);
    drawCarapace(this.framed(this.over, player.positionTiles, orientation, body, false), this.pose);
  }

  destroy(): void {
    this.under.destroy();
    this.over.destroy();
    for (const { body, halo } of this.sprites) {
      body.destroy();
      halo.destroy();
    }
  }

  /** Places the `index`th sprite of the frame; `warning` is the colour of the halo behind it, null for none. */
  private placeSprite(index: number, sprite: BodySprite, position: Vector2, orientation: number, warning: number | null) {
    const texture = spriteTexture(this.scene, sprite.art);
    const pair = (this.sprites[index] ??= this.newSprite(texture));
    for (const image of [pair.body, pair.halo])
      image
        .setTexture(texture)
        .setOrigin(0.5, sprite.positionShare)
        .setPosition(position.x * pixelsPerTile, position.y * pixelsPerTile)
        .setScale(pixelsPerTile / sprite.cellsPerTile)
        .setRotation(orientation);
    pair.body.setVisible(true);
    pair.halo.setVisible(warning !== null);
    const glow = pair.halo.filters?.internal.list[0] as Phaser.Filters.Glow | undefined;
    if (glow && warning !== null) glow.color = warning;
    return pair;
  }

  private newSprite(texture: string) {
    const body = this.scene.add.image(0, 0, texture).setDepth(SPRITE_DEPTH);
    const halo = this.scene.add.image(0, 0, texture).setDepth(HALO_DEPTH).enableFilters();
    halo.filters?.internal.addGlow(0, GLOW.strength, 0, 1, false, 10, GLOW.cells).setPaddingOverride(null);
    return { body, halo };
  }

  private framed(
    graphics: Phaser.GameObjects.Graphics,
    position: Vector2,
    orientation: number,
    body: BodyExtents,
    inside: boolean,
  ): Pen {
    return inside
      ? this.pen.frame(graphics, position, orientation, body.detailHalfWidthTiles, body.detailHalfHeightTiles)
      : this.pen.frame(graphics, position, orientation, body.halfWidthTiles, body.halfHeightTiles);
  }

  private extentsOf(vertices: readonly Vector2[]): BodyExtents {
    let body = this.extents.get(vertices);
    if (!body) {
      body = bodyExtentsOf(vertices);
      this.extents.set(vertices, body);
    }
    return body;
  }

  /** Facing and motion from the player's position change since the last frame that advanced the simulation. */
  private updatePose(state: SimulationState, orientation: number): void {
    const { x, y } = state.player.positionTiles;
    const stepSeconds = state.elapsedSeconds - this.lastElapsedSeconds;
    const pose = this.pose;
    if (stepSeconds > 0 && Number.isFinite(this.lastPlayerX)) {
      const dx = x - this.lastPlayerX;
      const dy = y - this.lastPlayerY;
      const speed = Math.hypot(dx, dy) / stepSeconds;
      localDirection(dx, dy, orientation, this.direction);
      pose.stride = (pose.stride + (Math.hypot(dx, dy) / STEP_TILES) * Math.PI * 2) % (Math.PI * 2);
      if (speed > 0) {
        pose.facingX += (this.direction.x - pose.facingX) * FACING_EASE;
        pose.facingY += (this.direction.y - pose.facingY) * FACING_EASE;
      }
      pose.motion += (Math.min(1, speed / FULL_MOTION_TILES_PER_SECOND) - pose.motion) * FACING_EASE;
    } else if (stepSeconds < 0) pose.motion = 0;
    this.lastPlayerX = x;
    this.lastPlayerY = y;
    this.lastElapsedSeconds = state.elapsedSeconds;
  }
}
