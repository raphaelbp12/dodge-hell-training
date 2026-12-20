/** True when the player asked the system for less motion. False where `matchMedia` is missing. */
export const prefersReducedMotion = (): boolean =>
  typeof window !== "undefined" && (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);
