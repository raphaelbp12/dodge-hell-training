import { describe, expect, test, vi } from "vitest";

vi.mock("phaser", () => ({
  default: {
    Math: {
      Vector2: class {
        x: number;
        y: number;
        constructor(x: number, y: number) {
          this.x = x;
          this.y = y;
        }
      },
    },
    Display: { Color: { HexStringToColor: () => ({ color: 0 }) } },
    Textures: {
      FilterMode: { NEAREST: 1 },
      WrapMode: { CLAMP_TO_EDGE: 0 },
    },
  },
}));

vi.mock("./projectile-textures", () => ({
  createAppearanceTextures: () => new Map(),
  destroyAppearanceTextures: () => undefined,
}));
vi.mock("./fx/backdrop", () => ({
  Backdrop: class {
    drawStatic() {}
    draw() {}
    destroy() {}
  },
}));
vi.mock("./fx/entity-decor", () => ({
  EntityDecor: class {
    draw() {}
    destroy() {}
  },
}));

import { encounterConfigOf } from "../config/encounter";
import { advanceSimulation, createSimulation } from "../simulation/simulation";
import { ArenaRenderer } from "./arena-renderer";
import { pixelsPerTile } from "./presentation";
import {
  ENEMY_SPRITE_ROLES,
  createEnemySpriteTextures,
  destroyEnemySpriteTextures,
  enemySpriteFrameRgbaPixels,
  enemySpriteOf,
  enemySpritePlacement,
  enemySpriteRoleFor,
  enemySpriteTextureKey,
  hasEnemySprite,
  type EnemySpriteSpec,
} from "./enemy-sprites";

const ALL_IDS = [
  "killer-bee-queen",
  "small-worker-bee",
  "yellow-killer-bee",
  "red-killer-bee",
  "blue-killer-bee",
  "killer-bee-nest-blue",
  "killer-bee-nest-red",
  "killer-bee-nest-yellow",
  "killer-bee-nest-corpse-blue",
  "killer-bee-nest-corpse-red",
  "killer-bee-nest-corpse-yellow",
  "adolescent-yellow-beehemoth",
  "adolescent-red-beehemoth",
  "adolescent-blue-beehemoth",
] as const;

type FakeCanvasTexture = {
  key: string;
  width: number;
  height: number;
  data: Uint8ClampedArray | null;
  filter: number | null;
  refreshCount: number;
  putCount: number;
  context: {
    createImageData: (width: number, height: number) => {
      width: number;
      height: number;
      data: Uint8ClampedArray;
    };
    putImageData: (
      image: { data: Uint8ClampedArray },
      x: number,
      y: number,
    ) => void;
  };
  refresh: () => void;
  setFilter: (mode: number) => void;
  setWrap: () => void;
  setSmoothPixelArt: () => void;
};

function fakeTextureScene() {
  const created: FakeCanvasTexture[] = [];
  const scene = {
    textures: {
      exists: (key: string) => created.some((texture) => texture.key === key),
      remove: (key: string) => {
        const index = created.findIndex((texture) => texture.key === key);
        if (index >= 0) created.splice(index, 1);
      },
      createCanvas: (key: string, width: number, height: number) => {
        const texture: FakeCanvasTexture = {
          key,
          width,
          height,
          data: null,
          filter: null,
          refreshCount: 0,
          putCount: 0,
          context: {
            createImageData: (imageWidth, imageHeight) => ({
              width: imageWidth,
              height: imageHeight,
              data: new Uint8ClampedArray(imageWidth * imageHeight * 4),
            }),
            putImageData: (image) => {
              texture.data = new Uint8ClampedArray(image.data);
              texture.putCount++;
            },
          },
          refresh: () => {
            texture.refreshCount++;
          },
          setFilter: (mode) => {
            texture.filter = mode;
          },
          setWrap: () => undefined,
          setSmoothPixelArt: () => undefined,
        };
        created.push(texture);
        return texture;
      },
    },
  };
  return { scene, created };
}

describe("enemy sprite RGBA conversion", () => {
  test("turns palette letters into exact RGBA bytes and '.' into transparent pixels", () => {
    const spec = enemySpriteOf("small-worker-bee")!;
    const frame = spec.frames.stand!;
    const rgba = enemySpriteFrameRgbaPixels(frame, spec.palette);
    expect(rgba.width).toBe(5);
    expect(rgba.height).toBe(3);
    expect([...rgba.data.slice(0, 4)]).toEqual([242, 242, 242, 255]); // C
    expect([...rgba.data.slice(8, 12)]).toEqual([0, 0, 0, 0]); // '.'
    expect([...rgba.data.slice(12, 16)]).toEqual([242, 242, 242, 255]); // C
    // Row 1: "CCADC", x = 3 is D (#ff9b18).
    expect([...rgba.data.slice((1 * 5 + 3) * 4, (1 * 5 + 3) * 4 + 4)]).toEqual([
      255, 155, 24, 255,
    ]);
    // Row 2: ".BAB.", x = 1 B (#e57711), x = 2 A (#0c0c0c).
    expect([...rgba.data.slice((2 * 5 + 0) * 4, (2 * 5 + 0) * 4 + 4)]).toEqual([
      0, 0, 0, 0,
    ]);
    expect([...rgba.data.slice((2 * 5 + 1) * 4, (2 * 5 + 1) * 4 + 4)]).toEqual([
      229, 119, 17, 255,
    ]);
    expect([...rgba.data.slice((2 * 5 + 2) * 4, (2 * 5 + 2) * 4 + 4)]).toEqual([
      12, 12, 12, 255,
    ]);
  });
});

describe("enemy sprite specs", () => {
  test("all 14 original archetypes resolve with their sheet cell size and five frame roles", () => {
    expect(ALL_IDS).toHaveLength(14);
    for (const id of ALL_IDS) {
      expect(hasEnemySprite(id), id).toBe(true);
      const spec = enemySpriteOf(id);
      expect(spec, id).not.toBeNull();
      expect(spec!.id).toBe(id);
      expect(spec!.pixelsPerTile).toBe(9);
      expect(spec!.cellSizePixels).toBe(
        id === "small-worker-bee" ||
          id.endsWith("killer-bee") && id !== "killer-bee-queen"
          ? 8
          : 16,
      );
      for (const role of ENEMY_SPRITE_ROLES) expect(spec!.frames[role], `${id}.${role}`).toBeDefined();
    }
    expect(hasEnemySprite("celestial-gunner")).toBe(false);
    expect(enemySpriteOf("celestial-gunner")).toBeNull();
    expect(enemySpriteOf("no-such-archetype")).toBeNull();
  });
});

describe("enemy sprite textures", () => {
  test("creates one NEAREST canvas texture per existing archetype and frame role, and destroys them", () => {
    const { scene, created } = fakeTextureScene();
    const textures = createEnemySpriteTextures(scene as never, [
      "small-worker-bee",
      "killer-bee-queen",
      "not-an-archetype",
      "killer-bee-queen",
    ]);
    expect([...textures.keys()]).toEqual(["small-worker-bee", "killer-bee-queen"]);
    expect(created).toHaveLength(10);
    for (const id of ["small-worker-bee", "killer-bee-queen"]) {
      const spec = enemySpriteOf(id)!;
      for (const role of ENEMY_SPRITE_ROLES) {
        const key = enemySpriteTextureKey(id, role);
        expect(key).toBe(`enemy-sprite-${id}-${role}`);
        expect(textures.get(id)![role]).toBe(key);
        const texture = created.find((candidate) => candidate.key === key)!;
        expect(texture).toBeDefined();
        const frame = spec.frames[role]!;
        expect(texture.width).toBe(frame.widthPixels);
        expect(texture.height).toBe(frame.heightPixels);
        expect(texture.filter).toBe(1); // Phaser.Textures.FilterMode.NEAREST
        expect(texture.refreshCount).toBe(1);
        expect(texture.putCount).toBe(1);
        const expected = enemySpriteFrameRgbaPixels(frame, spec.palette);
        expect([...(texture.data ?? [])]).toEqual([...expected.data]);
      }
    }
    destroyEnemySpriteTextures(scene as never, textures);
    expect(created).toEqual([]);
  });

  test("creates no textures for non-sprite archetypes or a scene without textures", () => {
    const { scene, created } = fakeTextureScene();
    const textures = createEnemySpriteTextures(scene as never, ["celestial-gunner"]);
    expect(textures.size).toBe(0);
    expect(created).toEqual([]);
    const sceneWithoutTextures: Readonly<{ textures?: undefined }> = {};
    expect(createEnemySpriteTextures(sceneWithoutTextures, ["killer-bee-queen"]).size).toBe(0);
  });
});

describe("enemy sprite frames and placement", () => {
  test("selects stand, deterministic walk alternation, attack1 when telegraphing, and falls back when roles are absent", () => {
    const spec = enemySpriteOf("killer-bee-queen")!;
    const pose = { moved: false, telegraphing: false, elapsedSeconds: 0, enemyId: 1 };
    expect(enemySpriteRoleFor(spec, pose)).toBe("stand");
    expect(enemySpriteRoleFor(spec, { ...pose, moved: true, enemyId: 0 })).toBe("walk1");
    expect(enemySpriteRoleFor(spec, { ...pose, moved: true, enemyId: 1 })).toBe("walk2");
    expect(enemySpriteRoleFor(spec, { ...pose, moved: true, enemyId: 0, elapsedSeconds: 0.2 })).toBe(
      "walk2",
    );
    expect(enemySpriteRoleFor(spec, { ...pose, moved: true, telegraphing: true })).toBe("attack1");
    expect(
      enemySpriteRoleFor(spec, { ...pose, moved: true, elapsedSeconds: 0.4, enemyId: 7 }),
    ).toBe(enemySpriteRoleFor(spec, { ...pose, moved: true, elapsedSeconds: 0.4, enemyId: 7 }));

    const onlyStandWalk: EnemySpriteSpec = {
      ...spec,
      frames: { stand: spec.frames.stand!, walk1: spec.frames.walk1! },
    };
    expect(
      enemySpriteRoleFor(onlyStandWalk, { ...pose, telegraphing: true }),
    ).toBe("stand");
    expect(
      enemySpriteRoleFor(onlyStandWalk, { ...pose, moved: true, enemyId: 0 }),
    ).toBe("walk1");
    expect(
      enemySpriteRoleFor(onlyStandWalk, { ...pose, moved: true, enemyId: 1 }),
    ).toBe("walk1");

    const attack2Fallback: EnemySpriteSpec = {
      ...spec,
      frames: { stand: spec.frames.stand!, attack2: spec.frames.attack2! },
    };
    expect(
      enemySpriteRoleFor(attack2Fallback, { ...pose, telegraphing: true }),
    ).toBe("attack2");

    const singleFrame: EnemySpriteSpec = {
      ...spec,
      frames: { attack1: spec.frames.attack1! },
    };
    expect(enemySpriteRoleFor(singleFrame, pose)).toBe("attack1");
    expect(enemySpriteRoleFor({ ...spec, frames: {} }, pose)).toBeNull();
  });

  test("places a trimmed frame at its original cell offset from the enemy position with top-left origin", () => {
    const queen = enemySpriteOf("killer-bee-queen")!;
    const small = enemySpriteOf("small-worker-bee")!;
    const queenStand = queen.frames.stand!;
    const smallStand = small.frames.stand!;
    expect([queenStand.offsetXPixels, queenStand.offsetYPixels]).toEqual([0, 0]);
    expect(enemySpritePlacement(queen, queenStand, { x: 2, y: -3 })).toEqual({
      x: 2 * pixelsPerTile - (8 / 9) * pixelsPerTile,
      y: -3 * pixelsPerTile - (8 / 9) * pixelsPerTile,
      scale: pixelsPerTile / 9,
    });
    expect(enemySpritePlacement(queen, queenStand, { x: 1, y: 2 }, 18)).toEqual({
      x: 18 - (8 / 9) * 18,
      y: 2 * 18 - (8 / 9) * 18,
      scale: 2,
    });
    // Small Worker Bee content sits at rows 1..3, columns 1..5 of its 8x8
    // cell: its trimmed bottom aligns with the cell row 3, not row 7, so it is
    // not shifted down from the enemy position.
    expect([smallStand.offsetXPixels, smallStand.offsetYPixels]).toEqual([1, 1]);
    expect([smallStand.widthPixels, smallStand.heightPixels]).toEqual([5, 3]);
    const smallPlacement = enemySpritePlacement(small, smallStand, { x: 1, y: 2 });
    expect(smallPlacement).toEqual({
      x: pixelsPerTile - (4 / 9) * pixelsPerTile + (1 / 9) * pixelsPerTile,
      y: 2 * pixelsPerTile - (4 / 9) * pixelsPerTile + (1 / 9) * pixelsPerTile,
      scale: pixelsPerTile / 9,
    });
    expect(
      smallPlacement.y + smallStand.heightPixels * smallPlacement.scale,
    ).toBeCloseTo(2 * pixelsPerTile, 9);
  });
});

type GraphicsCall = { method: string; args: number[] };

function recordingScene() {
  const calls: GraphicsCall[] = [];
  const graphics: Record<string, unknown> = {};
  for (const method of [
    "fillStyle",
    "lineStyle",
    "fillRect",
    "strokeRect",
    "fillPoints",
    "strokePoints",
    "fillCircle",
    "strokeCircle",
    "lineBetween",
    "clear",
    "setDepth",
  ]) {
    graphics[method] = (...args: unknown[]) => {
      calls.push({
        method,
        args: args.filter((arg): arg is number => typeof arg === "number"),
      });
      return graphics;
    };
  }
  return { scene: { add: { graphics: () => graphics } }, calls };
}

describe("ArenaRenderer body fills for sprite-backed enemies", () => {
  test("does not draw the flat body polygon for a Nest enemy", () => {
    const state = createSimulation(encounterConfigOf("killer-bee-queen"), 1);
    expect(state.enemies.length).toBeGreaterThan(0);
    const { scene, calls } = recordingScene();
    new ArenaRenderer(scene as never, () => state).drawWorld(1);
    const fills = calls.filter((call) => call.method === "fillPoints");
    // Only the player body is filled; the Queen is drawn from her original sprite.
    expect(fills).toHaveLength(1);
  });

  test("still draws body polygons for a non-sprite encounter", () => {
    const state = createSimulation(encounterConfigOf("celestial"), 1);
    const idle = { north: false, south: false, east: false, west: false };
    for (let step = 0; step < 30; step++)
      advanceSimulation(state, state.config.simulation.fixedStepSeconds, idle);
    state.shards = [];
    const bodyEnemies = state.enemies.filter(
      (enemy) => !encounterConfigOf("celestial").archetypes[enemy.archetypeId].drawAs,
    );
    expect(bodyEnemies.length).toBeGreaterThan(0);
    const { scene, calls } = recordingScene();
    new ArenaRenderer(scene as never, () => state).drawWorld(1);
    const fills = calls.filter((call) => call.method === "fillPoints");
    expect(fills).toHaveLength(bodyEnemies.length + 1);
  });
});
