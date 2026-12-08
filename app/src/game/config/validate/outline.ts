import type { Vector2 } from "../../models";
import { isRecord, readPoint, reject } from "./primitives";
import shapesData from "../../data/shapes.json";

// Boundary between authored JSON and the derived runtime configuration.
//
// `strict` is not enabled for this project (G21), so the compiler does not
// reject a missing or mistyped authored value. Every value is therefore
// validated here at runtime, in the same defensive style as the storage
// adapter. A malformed data file is a programming error caught at module load,
// not a recoverable user condition, so these throw rather than fall back.

const minimumOutlineVertices = 3;
const maximumOutlineVertices = 8;
const normalizedOutlineSpanTiles = 1;

function outlineSpan(
  outline: readonly Vector2[],
  axis: "x" | "y",
): number {
  return (
    Math.max(...outline.map((vertex) => vertex[axis])) -
    Math.min(...outline.map((vertex) => vertex[axis]))
  );
}

export function validateOutline(
  value: unknown,
  name: string,
): readonly Vector2[] {
  const path = `shapes.${name}`;
  if (!Array.isArray(value)) reject(path, "must be an array of vertices");
  if (
    value.length < minimumOutlineVertices ||
    value.length > maximumOutlineVertices
  )
    reject(path, "must have 3 to 8 ordered vertices");
  const outline = value.map((vertex, index) =>
    readPoint(vertex, `${path}[${index}]`),
  );
  for (const axis of ["x", "y"] as const) {
    if (outlineSpan(outline, axis) !== normalizedOutlineSpanTiles)
      reject(path, `must span exactly 1 tile on ${axis} before scaling`);
  }
  return Object.freeze(outline);
}

function validateShapes(value: unknown): Readonly<
  Record<string, readonly Vector2[]>
> {
  if (!isRecord(value)) reject("shapes", "must be an object");
  const shapes = isRecord(value.shapes) ? value.shapes : undefined;
  if (!shapes) reject("shapes.shapes", "must be an object of named outlines");
  const names = Object.keys(shapes);
  if (names.length === 0) reject("shapes", "must define at least one outline");
  return Object.freeze(
    Object.fromEntries(
      names.map((name) => [name, validateOutline(shapes[name], name)]),
    ),
  );
}
export const AUTHORED_SHAPES = validateShapes(shapesData);

export function loadOutline(name: string): readonly Vector2[] {
  const outline = AUTHORED_SHAPES[name];
  if (!outline) reject(`shapes.${name}`, "is not a defined outline");
  return outline;
}
