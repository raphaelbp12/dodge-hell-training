import { loadOutline } from "./outline";
import { finiteNumber, optionalField, positiveNumber, record, text } from "./primitives";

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
export type AuthoredEnemyBody = AuthoredBody & Readonly<{ offsetYTiles?: number }>;

export function validateEnemyBody(value: unknown, path: string): AuthoredEnemyBody {
  const offset = optionalField(record(value, path), "offsetYTiles", path, finiteNumber);
  return Object.freeze({ ...validateBody(value, path), ...offset });
}
