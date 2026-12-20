import Phaser from "phaser";
import { projectileOf } from "../../../config/encounter";
import { DEFAULT_GAME_OPTIONS } from "../../../config/options";
import { prefersReducedMotion } from "../../../reduced-motion";
import { pixelsPerTile } from "../../presentation";
import type { EncounterFxListener, FxFrame } from "../types";
import { drawBlade } from "./blade";
import { EventEffects } from "./event-effects";
import { juicePalette } from "./juice-palette";
import { createMotes, stepMotes, type Mote } from "./motes";
import { ParticleField, alphaOf, sizeOf, type Rng } from "./particle-field";

const OVER_DEPTH = 2.5;
const UNDER_DEPTH = 0.5;
const OVER_CAPACITY = 700;
const UNDER_CAPACITY = 80;
const MAX_FRAME_SECONDS = 0.05;
const RING_LINE_CSS_PIXELS = 2.5;
const MOTE_COUNT = 24;
const REDUCED_MOTE_COUNT = 6;
const MOTE_ALPHA = 0.1;
const GLOW_CAPACITY = 400;
const GLOW_ALPHA = 0.3;
const GLOW_TEXTURE_PIXELS = 64;
const GLOW_DEPTH = 0.4;
const BLADE_DEPTH = 2.2; // above the weapon-zone rectangle (2), below the particles
const SHAKE_SECONDS = 0.15;
const SHAKE_STEPS = 6;

let textureCounter = 0;

function drawField(
  graphics: Phaser.GameObjects.Graphics,
  field: ParticleField,
  zoom: number,
): void {
  graphics.clear();
  const lineWidth = RING_LINE_CSS_PIXELS / zoom;
  for (let i = 0; i < field.count; i++) {
    const p = field.particles[i]!;
    const x = p.xTiles * pixelsPerTile;
    const y = p.yTiles * pixelsPerTile;
    const radius = sizeOf(p) * pixelsPerTile;
    if (p.kind === "ring") {
      graphics.lineStyle(lineWidth, p.color, alphaOf(p));
      graphics.strokeCircle(x, y, radius);
    } else {
      graphics.fillStyle(p.color, alphaOf(p));
      graphics.fillCircle(x, y, Math.max(radius, 0.5 / zoom));
    }
  }
}

function makeGlowTexture(scene: Phaser.Scene): string | null {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = GLOW_TEXTURE_PIXELS;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const half = GLOW_TEXTURE_PIXELS / 2;
  const gradient = ctx.createRadialGradient(half, half, 0, half, half, half);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, GLOW_TEXTURE_PIXELS, GLOW_TEXTURE_PIXELS);
  const key = `juice-glow-${textureCounter++}`;
  return scene.textures.addCanvas(key, canvas) ? key : null;
}

function shakeKeyframes(strength: number, rng: Rng): Keyframe[] {
  const frames: Keyframe[] = [];
  for (let i = 0; i < SHAKE_STEPS; i++) {
    const falloff = 1 - i / SHAKE_STEPS;
    const dx = (rng() * 2 - 1) * strength * falloff;
    const dy = (rng() * 2 - 1) * strength * falloff;
    frames.push({ transform: `translate(${dx}px, ${dy}px)` });
  }
  frames.push({ transform: "translate(0px, 0px)" });
  return frames;
}

/** Visual juice for the live encounter: particles, trail, shot glow, motes, screen shake. */
export function createJuiceFx(
  scene: Phaser.Scene,
  host: HTMLElement,
): EncounterFxListener {
  const rng: Rng = Math.random;
  const reducedMotion = prefersReducedMotion();
  let switches = DEFAULT_GAME_OPTIONS.graphics;
  let lastFrame: FxFrame | null = null;

  const over = new ParticleField(OVER_CAPACITY, rng);
  const under = new ParticleField(UNDER_CAPACITY, rng);
  const overGraphics = scene.add.graphics().setDepth(OVER_DEPTH);
  const underGraphics = scene.add.graphics().setDepth(UNDER_DEPTH);
  const moteGraphics = scene.add.graphics().setDepth(UNDER_DEPTH);
  const bladeGraphics = scene.add.graphics().setDepth(BLADE_DEPTH);
  let bladeClockSeconds = 0;

  let shake: Animation | null = null;
  const effects = new EventEffects(over, under, reducedMotion, (strength) => {
    if (!switches.screenShake) return;
    const canvas = host.querySelector("canvas");
    if (!canvas || typeof canvas.animate !== "function") return;
    shake?.cancel();
    shake = canvas.animate(shakeKeyframes(strength, rng), {
      duration: SHAKE_SECONDS * 1000,
      easing: "linear",
    });
  });

  let motes: Mote[] | null = null;
  const glowKey = makeGlowTexture(scene);
  const glows: Phaser.GameObjects.Image[] = [];
  const glowRadiusByProjectile = new Map<string, number>();

  function drawMotes(view: Phaser.Geom.Rectangle, dt: number, zoom: number): void {
    motes ??= createMotes(reducedMotion ? REDUCED_MOTE_COUNT : MOTE_COUNT, view, rng);
    stepMotes(motes, view, dt);
    moteGraphics.clear();
    if (!switches.particles) return;
    moteGraphics.fillStyle(juicePalette.mote, MOTE_ALPHA);
    for (const m of motes) moteGraphics.fillCircle(m.x, m.y, 1.4 / zoom);
  }

  function drawGlows(frame: FxFrame): void {
    if (!glowKey) return;
    const { shards, config } = frame.state;
    const used = switches.projectileGlow ? Math.min(shards.length, GLOW_CAPACITY) : 0;
    while (glows.length < used)
      glows.push(
        scene.add
          .image(0, 0, glowKey)
          .setDepth(GLOW_DEPTH)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(juicePalette.glow)
          .setAlpha(GLOW_ALPHA),
      );
    for (let i = 0; i < glows.length; i++) {
      const image = glows[i]!;
      if (i >= used) {
        image.setVisible(false);
        continue;
      }
      const shard = shards[i]!;
      let radius = glowRadiusByProjectile.get(shard.projectileId);
      if (radius === undefined) {
        radius = Math.max(
          ...projectileOf(config, shard.projectileId).verticesTiles.map((v) =>
            Math.hypot(v.x, v.y),
          ),
        );
        glowRadiusByProjectile.set(shard.projectileId, radius);
      }
      const diameter = (radius * 2 + 0.5) * pixelsPerTile;
      image
        .setVisible(true)
        .setPosition(
          shard.positionTiles.x * pixelsPerTile,
          shard.positionTiles.y * pixelsPerTile,
        )
        .setDisplaySize(diameter, diameter);
    }
  }

  function drawSword(frame: FxFrame, dt: number): void {
    bladeGraphics.clear();
    if (!switches.weaponBeam || frame.sessionPhase !== "playing" || frame.aimRadians === null) return;
    bladeClockSeconds += dt;
    const cutting = frame.events.some((e) => e.kind === "enemy-damaged" && e.source === "weapon");
    drawBlade(
      bladeGraphics,
      frame.state.player.positionTiles,
      frame.aimRadians,
      frame.state.config.player.weapon.lengthTiles,
      bladeClockSeconds,
      cutting,
      frame.zoom,
    );
  }

  /** Particles that are off are dropped as soon as they are born; the events still start the shake. */
  function drawParticles(zoom: number): void {
    if (!switches.particles) {
      over.clear();
      under.clear();
    }
    drawField(overGraphics, over, zoom);
    drawField(underGraphics, under, zoom);
  }

  return {
    setGraphics(next) {
      switches = next;
      if (!next.screenShake) shake?.cancel();
      if (!lastFrame) return;
      // A paused scene gets no frames, so redraw what this one shows now.
      drawParticles(lastFrame.zoom);
      drawMotes(scene.cameras.main.worldView, 0, lastFrame.zoom);
      drawGlows(lastFrame);
      drawSword(lastFrame, 0);
    },
    frame(frame) {
      lastFrame = frame;
      const dt = Math.min(frame.deltaSeconds, MAX_FRAME_SECONDS);
      effects.frame(frame);
      over.step(dt);
      under.step(dt);
      drawParticles(frame.zoom);
      drawMotes(scene.cameras.main.worldView, dt, frame.zoom);
      drawGlows(frame);
      drawSword(frame, dt);
    },
    reset() {
      lastFrame = null;
      effects.reset();
      over.clear();
      under.clear();
      overGraphics.clear();
      underGraphics.clear();
      bladeGraphics.clear();
      shake?.cancel();
      shake = null;
    },
    setPaused() {},
    destroy() {
      shake?.cancel();
      shake = null;
      overGraphics.destroy();
      underGraphics.destroy();
      moteGraphics.destroy();
      bladeGraphics.destroy();
      for (const image of glows) image.destroy();
      glows.length = 0;
      if (glowKey) scene.textures.remove(glowKey);
    },
  };
}
