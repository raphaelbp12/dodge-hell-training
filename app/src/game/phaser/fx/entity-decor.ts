import type Phaser from "phaser";
import { archetypeOf } from "../../config/encounter/lookup";
import type { Vector2 } from "../../models";
import type { SimulationState } from "../../simulation/simulation";
import { uprightOrientation } from "../camera-upright";
import { type DecorContext, drawingOf } from "./decor/draw-looks";
import { type BodyExtents, bodyExtentsOf, DecorClock, localDirection } from "./decor/geometry";
import { lookOf } from "./decor/looks";
import { Pen } from "./decor/pen";
import { drawPaladinOver, drawPaladinUnder, drawScoutOver, type PlayerPose } from "./decor/player-look";
import { DEFAULT_PLAYER_SKIN, type PlayerSkinId } from "../../config/skins";
import { playerDrawnVerticesOf } from "../presentation";

/** Under the bodies (depth 1), over the floor (0). */
const UNDER_DEPTH = 0.5;
/** Over the bodies, under the shot images (1.9). */
const OVER_DEPTH = 1.5;
/** A body smaller than this (tiles) has nothing worth dressing. */
const MIN_DECORATED_HALF_EXTENT_TILES = 0.05;
/** Player speed (tiles per second) at which the cape trails fully. */
const FULL_MOTION_TILES_PER_SECOND = 6;
/** Share of the new facing taken each frame, so the visor and cape turn smoothly. */
const FACING_EASE = 0.25;
/** Distance per step of the gait (tiles): between five and six steps a second at the Paladin's 7 tiles/s. */
const STEP_TILES = 1.25;

/**
 * Presentation-only decoration of the player and enemies (shadows, wings,
 * markings ...), drawn around and inside the hitbox polygons `ArenaRenderer`
 * keeps drawing unchanged. Shared by the live encounter and the Home preview.
 */
export class EntityDecor {
  private readonly getState: () => SimulationState;
  private readonly under: Phaser.GameObjects.Graphics;
  private readonly over: Phaser.GameObjects.Graphics;
  private readonly pen = new Pen();
  private readonly clock = new DecorClock();
  private readonly extents = new WeakMap<readonly Vector2[], BodyExtents>();
  private readonly ctx: DecorContext = { t: 0, lookX: 0, lookY: 0, accent: 0, seed: 0 };
  private readonly pose: PlayerPose = { facingX: 0, facingY: 1, motion: 0, t: 0, stride: 0 };
  private readonly skin: PlayerSkinId;
  private readonly direction = { x: 0, y: 0 };
  private lastPlayerX = Number.NaN;
  private lastPlayerY = Number.NaN;
  private lastElapsedSeconds = 0;

  constructor(scene: Phaser.Scene, getState: () => SimulationState, skin: PlayerSkinId = DEFAULT_PLAYER_SKIN) {
    this.getState = getState;
    this.skin = skin;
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
    for (const enemy of state.enemies) {
      const archetype = archetypeOf(state.config, enemy.archetypeId);
      const look = lookOf(enemy.archetypeId);
      if (archetype.drawAs || look.kind === "none") continue;
      const body = this.extentsOf(archetype.verticesTiles);
      if (body.halfWidthTiles < MIN_DECORATED_HALF_EXTENT_TILES) continue;
      localDirection(
        player.positionTiles.x - enemy.positionTiles.x,
        player.positionTiles.y - enemy.positionTiles.y,
        orientation,
        this.direction,
      );
      ctx.t = t;
      ctx.lookX = this.direction.x;
      ctx.lookY = this.direction.y;
      ctx.accent = look.accent;
      ctx.seed = enemy.id;
      const drawing = drawingOf(look.kind);
      drawing.under(this.framed(this.under, enemy.positionTiles, orientation, body, false), ctx);
      drawing.over(this.framed(this.over, enemy.positionTiles, orientation, body, true), ctx);
    }
    this.updatePose(state, orientation, t);
    const body = this.extentsOf(playerDrawnVerticesOf(this.skin, state.config.player.verticesTiles));
    if (this.skin === "scout") {
      // Hull frame, not the detail box: the Scout's shapes keep inside the hitbox themselves.
      drawScoutOver(this.framed(this.over, player.positionTiles, orientation, body, false), this.pose);
      return;
    }
    drawPaladinUnder(this.framed(this.under, player.positionTiles, orientation, body, false), this.pose);
    drawPaladinOver(this.framed(this.over, player.positionTiles, orientation, body, true), this.pose);
  }

  destroy(): void {
    this.under.destroy();
    this.over.destroy();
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
  private updatePose(state: SimulationState, orientation: number, t: number): void {
    const { x, y } = state.player.positionTiles;
    const stepSeconds = state.elapsedSeconds - this.lastElapsedSeconds;
    const pose = this.pose;
    pose.t = t;
    if (stepSeconds > 0 && Number.isFinite(this.lastPlayerX)) {
      const dx = x - this.lastPlayerX;
      const dy = y - this.lastPlayerY;
      const speed = Math.hypot(dx, dy) / stepSeconds;
      localDirection(dx, dy, orientation, this.direction);
      if (speed > 0) {
        pose.facingX += (this.direction.x - pose.facingX) * FACING_EASE;
        pose.facingY += (this.direction.y - pose.facingY) * FACING_EASE;
      }
      pose.motion += (Math.min(1, speed / FULL_MOTION_TILES_PER_SECOND) - pose.motion) * FACING_EASE;
      // Wrapped so a long run keeps the phase precise.
      pose.stride = (pose.stride + (Math.hypot(dx, dy) / STEP_TILES) * Math.PI) % (Math.PI * 2);
    } else if (stepSeconds < 0) pose.motion = 0;
    this.lastPlayerX = x;
    this.lastPlayerY = y;
    this.lastElapsedSeconds = state.elapsedSeconds;
  }
}
