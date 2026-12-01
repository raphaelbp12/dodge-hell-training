import { describe, expect, test } from "vitest";
import type { Vector2 } from "../models";
import { weaponHitZone, weaponHitZoneOverlapsBody } from "./geometry";

const ORIGIN = { x: 0, y: 0 };

function square(center: Vector2, half: number): Vector2[] {
  return [
    { x: center.x - half, y: center.y - half },
    { x: center.x + half, y: center.y - half },
    { x: center.x + half, y: center.y + half },
    { x: center.x - half, y: center.y + half },
  ];
}

/** An 8-sided body approximating a circle whose vertices sit on `radius`. */
function octagon(center: Vector2, radius: number): Vector2[] {
  return Array.from({ length: 8 }, (_, index) => ({
    x: center.x + radius * Math.cos((index * Math.PI) / 4),
    y: center.y + radius * Math.sin((index * Math.PI) / 4),
  }));
}

function hits(angle: number, body: Vector2[]): boolean {
  return weaponHitZoneOverlapsBody(weaponHitZone(ORIGIN, angle, 2, 1), body);
}

describe("weaponHitZone", () => {
  test("starts at the player centre and extends along the aim", () => {
    const zone = weaponHitZone({ x: 1, y: 1 }, 0, 2, 1);
    expect(zone).toHaveLength(4);
    const xs = zone.map((vertex) => vertex.x);
    const ys = zone.map((vertex) => vertex.y);
    expect(Math.min(...xs)).toBeCloseTo(1);
    expect(Math.max(...xs)).toBeCloseTo(3);
    expect(Math.min(...ys)).toBeCloseTo(0.5);
    expect(Math.max(...ys)).toBeCloseTo(1.5);
  });

  test("rotates about the player centre at 90 degrees", () => {
    const zone = weaponHitZone(ORIGIN, Math.PI / 2, 2, 1);
    expect(Math.min(...zone.map((vertex) => vertex.y))).toBeCloseTo(0);
    expect(Math.max(...zone.map((vertex) => vertex.y))).toBeCloseTo(2);
    expect(Math.max(...zone.map((vertex) => Math.abs(vertex.x)))).toBeCloseTo(0.5);
  });
});

describe("weaponHitZoneOverlapsBody", () => {
  test("hits an enemy straight ahead", () => {
    expect(hits(0, square({ x: 1, y: 0 }, 0.25))).toBe(true);
  });

  test("misses an enemy behind the player", () => {
    expect(hits(0, square({ x: -1, y: 0 }, 0.25))).toBe(false);
  });

  test("misses an enemy beside the zone beyond its half width", () => {
    expect(hits(0, square({ x: 1, y: 1 }, 0.25))).toBe(false);
  });

  test("hits an enemy touching the far end", () => {
    expect(hits(0, square({ x: 2.25, y: 0 }, 0.25))).toBe(true);
  });

  test("misses an enemy just past the far end", () => {
    expect(hits(0, square({ x: 2.3, y: 0 }, 0.25))).toBe(false);
  });

  test("follows a 90 degree aim", () => {
    const above = square({ x: 0, y: 1 }, 0.25);
    const ahead = square({ x: 1, y: 0 }, 0.25);
    expect(hits(Math.PI / 2, above)).toBe(true);
    expect(hits(Math.PI / 2, ahead)).toBe(false);
  });

  test("hits a rounded body that overlaps only by its edge", () => {
    // Zone top edge is y = 0.5; the body's lowest vertex reaches y = 0.45.
    expect(hits(0, octagon({ x: 1, y: 0.7 }, 0.25))).toBe(true);
  });

  test("misses a rounded body that stops short of the edge", () => {
    expect(hits(0, octagon({ x: 1, y: 0.8 }, 0.25))).toBe(false);
  });
});
