import type { Vector2 } from "../../models";

export function reject(path: string, reason: string): never {
  throw new RangeError(`Authored data ${path} ${reason}`);
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function finiteNumber(value: unknown, path: string): number {
  if (typeof value !== "number" || !Number.isFinite(value))
    reject(path, "must be a finite number");
  return value;
}

export function readPoint(value: unknown, path: string): Vector2 {
  if (!isRecord(value)) reject(path, "must be an object with x and y tiles");
  return {
    x: finiteNumber(value.x, `${path}.x`),
    y: finiteNumber(value.y, `${path}.y`),
  };
}

export function positiveNumber(value: unknown, path: string): number {
  const number = finiteNumber(value, path);
  if (number <= 0) reject(path, "must be positive");
  return number;
}

export function nonnegativeNumber(value: unknown, path: string): number {
  const number = finiteNumber(value, path);
  if (number < 0) reject(path, "must be nonnegative");
  return number;
}

/** Gap E17: a survive-clock multiplier of a zone: any finite number above 1. */
export function zoneMultiplier(value: unknown, path: string): number {
  const number = finiteNumber(value, path);
  if (number <= 1) reject(path, "must be above 1");
  return number;
}

/** DC-V59-15, DC-V61-6: the strike field's survive-clock multiplier: an integer of at least 2. */
export function clockMultiplier(value: unknown, path: string): number {
  const number = finiteNumber(value, path);
  if (!Number.isInteger(number) || number < 2) reject(path, "must be an integer of at least 2");
  return number;
}

export function safeCount(value: unknown, path: string): number {
  const number = positiveNumber(value, path);
  if (!Number.isSafeInteger(number)) reject(path, "must be a safe integer");
  return number;
}

export function safeNonnegativeCount(value: unknown, path: string): number {
  const number = nonnegativeNumber(value, path);
  if (!Number.isSafeInteger(number)) reject(path, "must be a safe integer");
  return number;
}

export function boolean(value: unknown, path: string): boolean {
  if (typeof value !== "boolean") reject(path, "must be a boolean");
  return value;
}

export function text(value: unknown, path: string): string {
  if (typeof value !== "string" || value.trim().length === 0)
    reject(path, "must be a nonempty string");
  return value;
}

export function record(value: unknown, path: string): Record<string, unknown> {
  if (!isRecord(value)) reject(path, "must be an object");
  return value;
}

/** `{}` when `source[key]` is undefined, else `{ [key]: read(...) }`, so an absent optional key stays absent. */
export function optionalField<K extends string, T>(
  source: Record<string, unknown>,
  key: K,
  path: string,
  read: (value: unknown, path: string) => T,
): { [P in K]?: T } {
  return (
    source[key] === undefined
      ? {}
      : { [key]: read(source[key], `${path}.${key}`) }
  ) as { [P in K]?: T };
}

/** Rejects every listed field that is present (`in`) on `source`. */
export function rejectAuthoredFields(
  source: Record<string, unknown>,
  path: string,
  fields: readonly string[],
  reason: string,
): void {
  for (const field of fields)
    if (field in source) reject(`${path}.${field}`, reason);
}

/** An array read item by item at `path[index]`; the reasons stay per caller. */
export function frozenList<T>(
  value: unknown,
  path: string,
  notArrayReason: string,
  emptyReason: string,
  read: (item: unknown, itemPath: string) => T,
): readonly T[] {
  if (!Array.isArray(value)) reject(path, notArrayReason);
  if (value.length === 0) reject(path, emptyReason);
  return Object.freeze(
    value.map((item: unknown, index: number) => read(item, `${path}[${index}]`)),
  );
}

export function ringRadiusFraction(value: unknown, path: string): number {
  const fraction = positiveNumber(value, path);
  if (fraction >= 1) reject(path, "must be inside the arena, below 1");
  return fraction;
}

export function oneOf<T extends string>(
  value: unknown,
  path: string,
  allowed: readonly T[],
  reason: string,
): T {
  if (!allowed.includes(value as T)) reject(path, reason);
  return value as T;
}
