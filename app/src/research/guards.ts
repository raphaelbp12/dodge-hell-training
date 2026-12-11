import { isRecord } from "../game/config/validate/primitives";

export type Guards = Readonly<{
  reject: (path: string, reason: string) => never;
  record: (value: unknown, path: string) => Record<string, unknown>;
  array: (value: unknown, path: string) => readonly unknown[];
  nonEmptyString: (value: unknown, path: string) => string;
  string: (value: unknown, path: string) => string;
  finite: (value: unknown, path: string) => number;
  positiveFinite: (value: unknown, path: string) => number;
  nonNegativeFinite: (value: unknown, path: string) => number;
  nonNegativeInteger: (value: unknown, path: string) => number;
  positiveInteger: (value: unknown, path: string) => number;
}>;

/** The structural checks of a validator; every failure is a RangeError `<subject> <path> <reason>`. */
export function createGuards(subject: string): Guards {
  const reject = (path: string, reason: string): never => {
    throw new RangeError(`${subject} ${path} ${reason}`);
  };
  const record = (value: unknown, path: string): Record<string, unknown> => {
    if (!isRecord(value)) return reject(path, "must be an object");
    return value;
  };
  const array = (value: unknown, path: string): readonly unknown[] => {
    if (!Array.isArray(value)) return reject(path, "must be an array");
    return value;
  };
  const nonEmptyString = (value: unknown, path: string): string => {
    if (typeof value !== "string" || value.trim().length === 0)
      return reject(path, "must be a nonempty string");
    return value;
  };
  const string = (value: unknown, path: string): string => {
    if (typeof value !== "string") return reject(path, "must be a string");
    return value;
  };
  const finite = (value: unknown, path: string): number => {
    if (typeof value !== "number" || !Number.isFinite(value))
      return reject(path, "must be a finite number");
    return value;
  };
  const positiveFinite = (value: unknown, path: string): number => {
    if (typeof value !== "number" || !Number.isFinite(value) || value <= 0)
      return reject(path, "must be a positive finite number");
    return value;
  };
  const nonNegativeFinite = (value: unknown, path: string): number => {
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0)
      return reject(path, "must be a nonnegative finite number");
    return value;
  };
  const nonNegativeInteger = (value: unknown, path: string): number => {
    const number = nonNegativeFinite(value, path);
    if (!Number.isInteger(number)) return reject(path, "must be an integer");
    return number;
  };
  const positiveInteger = (value: unknown, path: string): number => {
    const number = positiveFinite(value, path);
    if (!Number.isInteger(number)) return reject(path, "must be an integer");
    return number;
  };
  return {
    reject,
    record,
    array,
    nonEmptyString,
    string,
    finite,
    positiveFinite,
    nonNegativeFinite,
    nonNegativeInteger,
    positiveInteger,
  };
}
