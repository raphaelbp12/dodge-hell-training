import Phaser from "phaser";
import { WEAPON_HIT_ZONE_WIDTH_TILES } from "../config/data";
import type { Vector2 } from "../models";
import { drawBladeTip } from "./fx/juice/blade";
import { weaponZonePixels } from "./hit-zone-drawing";
import { weaponZoneShown } from "./overlay-visibility";
import { presentation, tilesToPixels } from "./presentation";
import { replayAimShown } from "./replay-aim";
import type { ReplayView } from "./replay-view";

/** Over the shots' own depth, and at the blade's when only the tip is drawn. */
const BEAM_DEPTH = 2;
const TIP_DEPTH = 2.2;

type WeaponView = Readonly<{
  replay: boolean;
  aim: number | null;
  playerTiles: Vector2;
  lengthTiles: number;
  phase: string;
  overlaysVisible: boolean;
  /** The "Weapon beam" option (DC-V63-16). */
  beam: boolean;
  clockSeconds: number;
  zoom: number;
}>;

/**
 * The translucent weapon hit zone from the simulation's own geometry (D-31-14), and a replay's aim line.
 * With the beam off, only the tip circle: it is drawn here because the juice layer does not exist in lite mode.
 */
export function drawWeaponZone(
  graphics: Phaser.GameObjects.Graphics,
  replayView: Pick<ReplayView, "clear" | "drawAim">,
  { replay, aim, playerTiles, lengthTiles, phase, overlaysVisible, beam, clockSeconds, zoom }: WeaponView,
): void {
  graphics.clear().setDepth(beam ? BEAM_DEPTH : TIP_DEPTH);
  replayView.clear();
  if (aim === null) return;
  if (!beam) {
    // H does not hide the tip, as it does not hide the blade; a paused fight keeps it, as it keeps the blade.
    if (phase !== "playing" && phase !== "paused") return;
    const tip = tilesToPixels({
      x: playerTiles.x + Math.cos(aim) * lengthTiles,
      y: playerTiles.y + Math.sin(aim) * lengthTiles,
    });
    drawBladeTip(graphics, tip.x, tip.y, clockSeconds, 1);
    return;
  }
  if (!(replay ? replayAimShown(aim, overlaysVisible) : weaponZoneShown(aim, phase, overlaysVisible))) return;
  if (replay) replayView.drawAim(playerTiles, aim, lengthTiles, zoom);
  const zone = presentation.weaponZone;
  graphics
    .fillStyle(zone.color, zone.alpha)
    .fillPoints(
      weaponZonePixels(playerTiles, aim, lengthTiles, WEAPON_HIT_ZONE_WIDTH_TILES).map(
        (corner) => new Phaser.Math.Vector2(corner.x, corner.y),
      ),
      true,
    );
}
