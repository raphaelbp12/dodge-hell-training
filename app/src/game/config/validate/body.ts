import { loadOutline } from "./outline";
import { finiteNumber, optionalField, positiveNumber, record, reject, text } from "./primitives";

export type AuthoredBody = Readonly<{
  shape: string;
  widthTiles: number;
  heightTiles: number;
}>;

export function validateBody(value: unknown, path: string): AuthoredBody {
  const body = record(value, path);
  const shape = text(body.shape, `${path}.shape`);
  loadOutline(shape);
  return Object.freeze({
    shape,
    widthTiles: positiveNumber(body.widthTiles, `${path}.widthTiles`),
    heightTiles: positiveNumber(body.heightTiles, `${path}.heightTiles`),
  });
}

/** An enemy's body can lie above or below her position, so a hit area covers a sprite that stands on it. */
export type AuthoredEnemyBody = AuthoredBody & Readonly<{ offsetYTiles?: number; ignoresWalls?: true }>;

export function validateEnemyBody(value: unknown, path: string): AuthoredEnemyBody {
  const body = record(value, path);
  const offset = optionalField(body, "offsetYTiles", path, finiteNumber);
  // Gap E15: only `true` is authored; the enemy then passes through the arena walls.
  const walls = optionalField(body, "ignoresWalls", path, (flag, flagPath) => {
    if (flag !== true) reject(flagPath, "must be true when present");
    return true as const;
  });
  return Object.freeze({ ...validateBody(value, path), ...offset, ...walls });
}
