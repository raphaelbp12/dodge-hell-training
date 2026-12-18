import Phaser from "phaser";
import enemySpritesData from "../data/enemy-sprites.json";
import type { Vector2 } from "../models";
import { pixelsPerTile } from "./presentation";

export const ENEMY_SPRITE_ROLES = [
  "stand",
  "walk1",
  "walk2",
  "attack1",
  "attack2",
] as const;

export type EnemySpriteRole = (typeof ENEMY_SPRITE_ROLES)[number];

export type EnemySpritePalette = Readonly<Record<string, string>>;

export type EnemySpriteFrameSpec = Readonly<{
  widthPixels: number;
  heightPixels: number;
  /** Trim offset from the original square cell's top-left corner. */
  offsetXPixels: number;
  offsetYPixels: number;
  rows: readonly string[];
}>;

export type EnemySpriteSpec = Readonly<{
  id: string;
  sheet: string;
  sheetIndex: number;
  cellSizePixels: 8 | 16;
  pixelsPerTile: number;
  palette: EnemySpritePalette;
  frames: Readonly<Partial<Record<EnemySpriteRole, EnemySpriteFrameSpec>>>;
}>;

export type EnemySpriteTextureKeys = Readonly<
  Partial<Record<EnemySpriteRole, string>>
>;

export type EnemySpritePlacement = Readonly<{
  x: number;
  y: number;
  scale: number;
}>;

export type EnemySpritePose = Readonly<{
  moved: boolean;
  telegraphing: boolean;
  elapsedSeconds: number;
  enemyId: number;
}>;

export type RgbaPixels = Readonly<{
  width: number;
  height: number;
  data: Uint8ClampedArray;
}>;

/** Walk frames alternate at six frames a second. */
const WALK_FRAMES_PER_SECOND = 6;

function parseHex(hex: string): readonly [number, number, number] {
  return [
    Number.parseInt(hex.slice(1, 3), 16),
    Number.parseInt(hex.slice(3, 5), 16),
    Number.parseInt(hex.slice(5, 7), 16),
  ];
}

function sheetCellSize(sheet: string): 8 | 16 {
  if (sheet.includes("16x16")) return 16;
  if (sheet.includes("8x8")) return 8;
  throw new Error(`Unknown enemy sprite sheet cell size: ${sheet}`);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseFrame(
  label: string,
  value: unknown,
  palette: EnemySpritePalette,
): EnemySpriteFrameSpec {
  if (!isRecord(value)) throw new Error(`${label} must be an object`);
  const widthPixels = value.widthPixels;
  const heightPixels = value.heightPixels;
  const offsetXPixels = value.offsetXPixels;
  const offsetYPixels = value.offsetYPixels;
  const rows = value.rows;
  if (!Number.isInteger(widthPixels) || (widthPixels as number) <= 0)
    throw new Error(`${label}.widthPixels must be a positive integer`);
  if (!Number.isInteger(heightPixels) || (heightPixels as number) <= 0)
    throw new Error(`${label}.heightPixels must be a positive integer`);
  if (!Number.isInteger(offsetXPixels) || (offsetXPixels as number) < 0)
    throw new Error(`${label}.offsetXPixels must be a nonnegative integer`);
  if (!Number.isInteger(offsetYPixels) || (offsetYPixels as number) < 0)
    throw new Error(`${label}.offsetYPixels must be a nonnegative integer`);
  if (!Array.isArray(rows) || rows.length !== heightPixels)
    throw new Error(`${label}.rows must have ${String(heightPixels)} rows`);
  const width = widthPixels as number;
  const height = heightPixels as number;
  const parsedRows: string[] = [];
  for (let y = 0; y < height; y++) {
    const row: unknown = rows[y];
    if (typeof row !== "string" || row.length !== width)
      throw new Error(`${label}.rows[${y}] must have ${width} characters`);
    for (const character of row) {
      if (character === ".") continue;
      if (!(character in palette))
        throw new Error(`${label} uses palette letter ${character} not in palette`);
    }
    parsedRows.push(row);
  }
  return Object.freeze({
    widthPixels: width,
    heightPixels: height,
    offsetXPixels: offsetXPixels as number,
    offsetYPixels: offsetYPixels as number,
    rows: Object.freeze(parsedRows),
  });
}

function parseEnemySprites(): ReadonlyMap<string, EnemySpriteSpec> {
  const raw = enemySpritesData as unknown;
  if (!isRecord(raw)) throw new Error("enemy-sprites.json must be an object");
  const pixelsPerTileValue = raw.pixelsPerTile;
  if (
    typeof pixelsPerTileValue !== "number" ||
    !Number.isFinite(pixelsPerTileValue) ||
    pixelsPerTileValue <= 0
  )
    throw new Error("enemy-sprites.json pixelsPerTile must be positive");
  if (!isRecord(raw.sprites))
    throw new Error("enemy-sprites.json sprites must be an object");
  const specs = new Map<string, EnemySpriteSpec>();
  for (const [id, spriteValue] of Object.entries(raw.sprites)) {
    if (!isRecord(spriteValue))
      throw new Error(`enemy-sprites.json ${id} must be an object`);
    const sheet = spriteValue.sheet;
    const sheetIndex = spriteValue.sheetIndex;
    if (typeof sheet !== "string")
      throw new Error(`enemy-sprites.json ${id}.sheet must be a string`);
    if (!Number.isInteger(sheetIndex) || (sheetIndex as number) < 0)
      throw new Error(`enemy-sprites.json ${id}.sheetIndex must be a nonnegative integer`);
    if (!isRecord(spriteValue.palette))
      throw new Error(`enemy-sprites.json ${id}.palette must be an object`);
    const palette: Record<string, string> = {};
    for (const [letter, colour] of Object.entries(spriteValue.palette)) {
      if (typeof colour !== "string" || !/^#[0-9a-fA-F]{6}$/.test(colour))
        throw new Error(`enemy-sprites.json ${id}.palette.${letter} must be #rrggbb`);
      palette[letter] = colour;
    }
    const frozenPalette = Object.freeze(palette);
    if (!isRecord(spriteValue.frames))
      throw new Error(`enemy-sprites.json ${id}.frames must be an object`);
    const frames: Partial<Record<EnemySpriteRole, EnemySpriteFrameSpec>> = {};
    const cellSizePixels = sheetCellSize(sheet);
    for (const [role, frameValue] of Object.entries(spriteValue.frames)) {
      if (!(ENEMY_SPRITE_ROLES as readonly string[]).includes(role))
        throw new Error(`enemy-sprites.json ${id} has unknown frame role ${role}`);
      const frame = parseFrame(
        `enemy-sprites.json ${id}.${role}`,
        frameValue,
        frozenPalette,
      );
      if (
        frame.offsetXPixels + frame.widthPixels > cellSizePixels ||
        frame.offsetYPixels + frame.heightPixels > cellSizePixels
      )
        throw new Error(
          `enemy-sprites.json ${id}.${role} trim extends outside its ${cellSizePixels}x${cellSizePixels} cell`,
        );
      frames[role as EnemySpriteRole] = frame;
    }
    specs.set(
      id,
      Object.freeze({
        id,
        sheet,
        sheetIndex: sheetIndex as number,
        cellSizePixels,
        pixelsPerTile: pixelsPerTileValue,
        palette: frozenPalette,
        frames: Object.freeze(frames),
      }),
    );
  }
  return specs;
}

const ENEMY_SPRITES = parseEnemySprites();

/** The original pixel-grid sprite spec for an archetype, or null for a procedural-only enemy. */
export function enemySpriteOf(archetypeId: string): EnemySpriteSpec | null {
  return ENEMY_SPRITES.get(archetypeId) ?? null;
}

export function hasEnemySprite(archetypeId: string): boolean {
  return ENEMY_SPRITES.has(archetypeId);
}

/** Converts a palette-indexed frame grid into RGBA bytes; '.' is transparent. */
export function enemySpriteFrameRgbaPixels(
  frame: EnemySpriteFrameSpec,
  palette: EnemySpritePalette,
): RgbaPixels {
  const width = frame.widthPixels;
  const height = frame.heightPixels;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    const row = frame.rows[y] ?? "";
    for (let x = 0; x < width; x++) {
      const character = row[x] ?? ".";
      if (character === ".") continue;
      const hex = palette[character];
      if (hex === undefined)
        throw new RangeError(`No palette colour for '${character}'`);
      const [red, green, blue] = parseHex(hex);
      const offset = (y * width + x) * 4;
      data[offset] = red;
      data[offset + 1] = green;
      data[offset + 2] = blue;
      data[offset + 3] = 255;
    }
  }
  return { width, height, data };
}

export function enemySpriteTextureKey(
  archetypeId: string,
  role: EnemySpriteRole,
): string {
  return `enemy-sprite-${archetypeId}-${role}`;
}

/**
 * Top-left placement of a trimmed frame's original square cell: the cell is
 * centred on the enemy's position, the trim offset restores the frame's
 * position inside that cell, and the sprite scales from its native
 * pixelsPerTile to the presentation tile. The image is drawn with origin
 * (0, 0) at the returned point.
 */
export function enemySpritePlacement(
  spec: EnemySpriteSpec,
  frame: EnemySpriteFrameSpec,
  positionTiles: Vector2,
  cssPixelsPerTile: number = pixelsPerTile,
): EnemySpritePlacement {
  const scale = cssPixelsPerTile / spec.pixelsPerTile;
  const halfCell = (spec.cellSizePixels / 2) * scale;
  return {
    x:
      positionTiles.x * cssPixelsPerTile -
      halfCell +
      frame.offsetXPixels * scale,
    y:
      positionTiles.y * cssPixelsPerTile -
      halfCell +
      frame.offsetYPixels * scale,
    scale,
  };
}

function firstPresent(
  spec: EnemySpriteSpec,
  preferred: readonly EnemySpriteRole[],
): EnemySpriteRole | null {
  for (const role of preferred) if (spec.frames[role]) return role;
  return null;
}

/**
 * Deterministic frame role: telegraphs attack, movement alternates walk frames,
 * stillness stands, and any missing role falls back to the nearest present one.
 */
export function enemySpriteRoleFor(
  spec: EnemySpriteSpec,
  pose: EnemySpritePose,
): EnemySpriteRole | null {
  const present = ENEMY_SPRITE_ROLES.filter((role) => spec.frames[role]);
  if (present.length === 0) return null;
  if (present.length === 1) return present[0]!;
  if (pose.telegraphing) {
    const attack = firstPresent(spec, ["attack1", "attack2"]);
    if (attack) return attack;
  }
  if (pose.moved) {
    const parity =
      Math.floor(pose.elapsedSeconds * WALK_FRAMES_PER_SECOND + pose.enemyId) % 2;
    const walk =
      parity === 0
        ? firstPresent(spec, ["walk1", "walk2"])
        : firstPresent(spec, ["walk2", "walk1"]);
    if (walk) return walk;
  }
  return firstPresent(spec, ["stand"]) ?? present[0]!;
}

function createEnemySpriteTexture(
  textures: Phaser.Scene["textures"],
  key: string,
  frame: EnemySpriteFrameSpec,
  palette: EnemySpritePalette,
): void {
  if (textures.exists(key)) textures.remove(key);
  const rgba = enemySpriteFrameRgbaPixels(frame, palette);
  const texture = textures.createCanvas(key, rgba.width, rgba.height);
  if (!texture) throw new Error(`Could not create enemy sprite texture ${key}`);
  const imageData = texture.context.createImageData(rgba.width, rgba.height);
  imageData.data.set(rgba.data);
  texture.context.putImageData(imageData, 0, 0);
  texture.refresh();
  texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
}

/**
 * Creates one canvas texture per frame role for each sprite archetype that
 * exists in the given encounter archetype ids. Archetypes without a sprite
 * entry are skipped, so a scene without textures (tests) yields an empty map.
 */
type EnemySpriteScene =
  | Pick<Phaser.Scene, "textures">
  | Readonly<{ textures?: undefined }>;

export function createEnemySpriteTextures(
  scene: EnemySpriteScene,
  archetypeIds: Iterable<string>,
): ReadonlyMap<string, EnemySpriteTextureKeys> {
  const textures = new Map<string, EnemySpriteTextureKeys>();
  const textureManager = scene.textures;
  if (!textureManager) return textures;
  for (const id of archetypeIds) {
    if (textures.has(id)) continue;
    const spec = enemySpriteOf(id);
    if (!spec) continue;
    const keys: Partial<Record<EnemySpriteRole, string>> = {};
    for (const role of ENEMY_SPRITE_ROLES) {
      const frame = spec.frames[role];
      if (!frame) continue;
      const key = enemySpriteTextureKey(id, role);
      createEnemySpriteTexture(textureManager, key, frame, spec.palette);
      keys[role] = key;
    }
    textures.set(id, Object.freeze(keys));
  }
  return textures;
}

export function destroyEnemySpriteTextures(
  scene: EnemySpriteScene,
  textures: ReadonlyMap<string, EnemySpriteTextureKeys>,
): void {
  const textureManager = scene.textures;
  if (!textureManager) return;
  for (const keys of textures.values()) {
    for (const key of Object.values(keys)) {
      if (key && textureManager.exists(key)) textureManager.remove(key);
    }
  }
}
