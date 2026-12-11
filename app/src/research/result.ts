/** The success-or-message result shared by the research modules' edit, draft and session calls. */
export type Result<T> =
  | Readonly<{ ok: true; value: T }>
  | Readonly<{ ok: false; error: string }>;

export function ok<T>(value: T): Result<T> {
  return { ok: true, value };
}

export function fail<T = never>(error: string): Result<T> {
  return { ok: false, error };
}

/** The message of a thrown value, whatever was thrown. */
export const errorMessage = (cause: unknown): string =>
  cause instanceof Error ? cause.message : String(cause);

/** A failed result carrying the message of a thrown value. */
export function failFrom(cause: unknown): Readonly<{ ok: false; error: string }> {
  return { ok: false, error: errorMessage(cause) };
}
