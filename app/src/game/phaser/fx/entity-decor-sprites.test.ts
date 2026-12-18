import { describe, expect, test, vi } from "vitest";

vi.mock("phaser", () => ({
  default: {
    Textures: {
      FilterMode: { NEAREST: 1 },
      WrapMode: { CLAMP_TO_EDGE: 0 },
    },
  },
}));

import { encounterConfigOf } from "../../config/encounter";
import { advanceSimulation, createSimulation } from "../../simulation/simulation";
import { enemySpriteOf, enemySpriteRoleFor } from "../enemy-sprites";
import { pixelsPerTile } from "../presentation";
import { EntityDecor } from "./entity-decor";

type FakeGraphics = {
  calls: string[];
};

type FakeImage = {
  textureKey: string;
  x: number;
  y: number;
  originX: number;
  originY: number;
  scale: number;
  flipX: boolean;
  tint: number;
  visible: boolean;
  depth: number;
  destroyed: boolean;
  setTexture: (key: string) => FakeImage;
  setPosition: (x: number, y: number) => FakeImage;
  setOrigin: (x: number, y: number) => FakeImage;
  setScale: (scale: number) => FakeImage;
  setFlipX: (flip: boolean) => FakeImage;
  setTint: (tint: number) => FakeImage;
  setVisible: (visible: boolean) => FakeImage;
  setDepth: (depth: number) => FakeImage;
  setRotation: (rotation: number) => FakeImage;
  destroy: () => void;
};

function fakeGraphics(): FakeGraphics {
  const calls: string[] = [];
  const graphics: Record<string, unknown> = {};
  const proxy = new Proxy(graphics, {
    get(_target, property) {
      if (property === "calls") return calls;
      if (typeof property !== "string") return undefined;
      return () => {
        calls.push(property);
        return proxy;
      };
    },
  });
  return proxy as unknown as FakeGraphics;
}

function fakeImage(x: number, y: number, key: string): FakeImage {
  const image: FakeImage = {
    textureKey: key,
    x,
    y,
    originX: 0.5,
    originY: 0.5,
    scale: 1,
    flipX: false,
    tint: 0xffffff,
    visible: true,
    depth: 0,
    destroyed: false,
    setTexture(next) {
      image.textureKey = next;
      return image;
    },
    setPosition(nextX, nextY) {
      image.x = nextX;
      image.y = nextY;
      return image;
    },
    setOrigin(originX, originY) {
      image.originX = originX;
      image.originY = originY;
      return image;
    },
    setScale(scale) {
      image.scale = scale;
      return image;
    },
    setFlipX(flip) {
      image.flipX = flip;
      return image;
    },
    setTint(tint) {
      image.tint = tint;
      return image;
    },
    setVisible(visible) {
      image.visible = visible;
      return image;
    },
    setDepth(depth) {
      image.depth = depth;
      return image;
    },
    setRotation() {
      return image;
    },
    destroy() {
      image.destroyed = true;
    },
  };
  return image;
}

function fakeScene() {
  const textures = new Map<string, unknown>();
  const images: FakeImage[] = [];
  const graphics: FakeGraphics[] = [];
  const scene = {
    textures: {
      exists: (key: string) => textures.has(key),
      remove: (key: string) => {
        textures.delete(key);
      },
      createCanvas: (key: string) => {
        const texture = {
          context: {
            createImageData: (width: number, height: number) => ({
              data: new Uint8ClampedArray(width * height * 4),
            }),
            putImageData: () => undefined,
          },
          refresh: () => undefined,
          setFilter: () => undefined,
          setWrap: () => undefined,
          setSmoothPixelArt: () => undefined,
        };
        textures.set(key, texture);
        return texture;
      },
    },
    add: {
      graphics: () => {
        const next = fakeGraphics();
        graphics.push(next);
        return next;
      },
      image: (x: number, y: number, key: string) => {
        const next = fakeImage(x, y, key);
        images.push(next);
        return next;
      },
    },
  };
  return { scene, textures, images, graphics };
}

function nestState() {
  const state = createSimulation(encounterConfigOf("killer-bee-queen"), 1);
  const enemy = state.enemies[0]!;
  Object.assign(enemy.positionTiles, { x: 2, y: -1 });
  Object.assign(state.player.positionTiles, { x: 0, y: 0 });
  state.elapsedSeconds = 10;
  return { state, enemy };
}

describe("EntityDecor original enemy sprites", () => {
  test("draws one anchored upright image instead of procedural look graphics for a sprite-backed enemy", () => {
    const { scene, textures, images, graphics } = fakeScene();
    const { state, enemy } = nestState();
    const decor = new EntityDecor(scene as never, () => state);
    expect(textures.has("enemy-sprite-killer-bee-queen-stand")).toBe(true);
    decor.draw(1, 0);

    expect(images).toHaveLength(1);
    const image = images[0]!;
    expect(image.textureKey).toBe("enemy-sprite-killer-bee-queen-stand");
    expect(image.x).toBe(enemy.positionTiles.x * pixelsPerTile - (8 / 9) * pixelsPerTile);
    expect(image.y).toBe(enemy.positionTiles.y * pixelsPerTile - (8 / 9) * pixelsPerTile);
    expect(image.originX).toBe(0);
    expect(image.originY).toBe(0);
    expect(image.scale).toBe(pixelsPerTile / 9);
    expect(image.depth).toBe(1.5);
    expect(image.tint).toBe(0xffffff);
    expect(image.visible).toBe(true);
    // Player is left of the Queen, so the sprite mirrors horizontally.
    expect(image.flipX).toBe(true);

    const underCalls = graphics[0]!.calls.filter(
      (call) => call !== "setDepth" && call !== "clear",
    );
    expect(underCalls).toEqual([]);

    decor.draw(1, 0);
    expect(images).toHaveLength(1);
    const overCarapace = graphics[1]!.calls;
    expect(overCarapace.length).toBeGreaterThan(0);
  });

  test("anchors the trimmed Small Worker Bee at its original cell offset with its content bottom on the enemy, not shifted down", () => {
    const { scene, images } = fakeScene();
    const { state, enemy } = nestState();
    enemy.archetypeId = "small-worker-bee";
    const decor = new EntityDecor(scene as never, () => state);
    decor.draw(1, 0);
    expect(images).toHaveLength(1);
    const image = images[0]!;
    expect(image.textureKey).toBe("enemy-sprite-small-worker-bee-stand");
    const frame = enemySpriteOf("small-worker-bee")!.frames.stand!;
    // Cell top-left is (enemy - 4 px); content rows 1..3, columns 1..5 start
    // 1 px inside that cell and are 5 x 3 px.
    expect(image.x).toBe(
      enemy.positionTiles.x * pixelsPerTile - (4 / 9) * pixelsPerTile + (1 / 9) * pixelsPerTile,
    );
    expect(image.y).toBe(
      enemy.positionTiles.y * pixelsPerTile - (4 / 9) * pixelsPerTile + (1 / 9) * pixelsPerTile,
    );
    expect(image.originX).toBe(0);
    expect(image.originY).toBe(0);
    expect(image.scale).toBe(pixelsPerTile / 9);
    expect(image.y + frame.heightPixels * image.scale).toBeCloseTo(
      enemy.positionTiles.y * pixelsPerTile,
      9,
    );
  });

  test("mirrors by screen-space direction and switches to attack1 during the phase telegraph", () => {
    const { scene, images } = fakeScene();
    const { state } = nestState();
    const decor = new EntityDecor(scene as never, () => state);
    decor.draw(1, 0);
    expect(images[0]!.flipX).toBe(true);

    Object.assign(state.player.positionTiles, { x: 8 });
    state.elapsedSeconds = 1;
    decor.draw(1, 0);
    expect(images[0]!.flipX).toBe(false);
    expect(images[0]!.textureKey).toBe("enemy-sprite-killer-bee-queen-attack1");
  });

  test("alternates walk frames deterministically when the enemy moves and returns to stand when still", () => {
    const { scene, images } = fakeScene();
    const { state, enemy } = nestState();
    const decor = new EntityDecor(scene as never, () => state);
    decor.draw(1, 0);
    expect(images[0]!.textureKey).toBe("enemy-sprite-killer-bee-queen-stand");

    const spec = enemySpriteOf("killer-bee-queen")!;
    Object.assign(enemy.positionTiles, { x: 2.1 });
    state.elapsedSeconds = 10.05;
    decor.draw(1, 0);
    const firstWalk = enemySpriteRoleFor(spec, {
      moved: true,
      telegraphing: false,
      elapsedSeconds: state.elapsedSeconds,
      enemyId: enemy.id,
    })!;
    expect(images[0]!.textureKey).toBe(`enemy-sprite-killer-bee-queen-${firstWalk}`);

    Object.assign(enemy.positionTiles, { x: 2.2 });
    const previousWalk = firstWalk;
    // Advance enough to guarantee the other parity frame.
    state.elapsedSeconds += 1 / 6;
    decor.draw(1, 0);
    const secondWalk = enemySpriteRoleFor(spec, {
      moved: true,
      telegraphing: false,
      elapsedSeconds: state.elapsedSeconds,
      enemyId: enemy.id,
    })!;
    expect(secondWalk).not.toBe(previousWalk);
    expect(images[0]!.textureKey).toBe(`enemy-sprite-killer-bee-queen-${secondWalk}`);

    state.elapsedSeconds += 0.1;
    decor.draw(1, 0);
    expect(images[0]!.textureKey).toBe("enemy-sprite-killer-bee-queen-stand");
  });

  test("hides unused pooled images, leaves non-sprite enemies procedural, and destroys images and textures", () => {
    const { scene, textures, images } = fakeScene();
    const { state, enemy } = nestState();
    const decor = new EntityDecor(scene as never, () => state);
    decor.draw(1, 0);
    expect(images).toHaveLength(1);
    expect(images[0]!.visible).toBe(true);

    const removed = state.enemies.pop()!;
    expect(removed.id).toBe(enemy.id);
    decor.draw(1, 0);
    expect(images[0]!.visible).toBe(false);

    const celestial = createSimulation(encounterConfigOf("celestial"), 1);
    const idle = { north: false, south: false, east: false, west: false };
    for (let step = 0; step < 30; step++)
      advanceSimulation(celestial, celestial.config.simulation.fixedStepSeconds, idle);
    const celestialScene = fakeScene();
    const celestialDecor = new EntityDecor(celestialScene.scene as never, () => celestial);
    celestialDecor.draw(1, 0);
    expect(celestialScene.images).toHaveLength(0);
    const underCalls = celestialScene.graphics[0]!.calls.filter(
      (call) => call !== "setDepth" && call !== "clear",
    );
    expect(underCalls.length).toBeGreaterThan(0);
    celestialDecor.destroy();
    expect(celestialScene.textures.size).toBe(0);

    decor.destroy();
    expect(images[0]!.destroyed).toBe(true);
    expect(textures.size).toBe(0);
  });
});
