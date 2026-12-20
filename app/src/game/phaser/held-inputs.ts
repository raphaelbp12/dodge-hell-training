import type { ActionId } from "../config/key-bindings";

/** Which actions are held down. A suppressed one (held through a pause) counts again only after a new press. */
export class HeldInputs {
  private held = new Set<ActionId>();
  private suppressed = new Set<ActionId>();

  /** `repeat` is a key's auto-repeat, which is not a new press. */
  press(action: ActionId, repeat = false): void {
    this.held.add(action);
    if (!repeat) this.suppressed.delete(action);
  }

  release(action: ActionId): void {
    this.held.delete(action);
    this.suppressed.delete(action);
  }

  has(action: ActionId): boolean {
    return this.held.has(action) && !this.suppressed.has(action);
  }

  suppress(action: ActionId): void {
    this.suppressed.add(action);
  }

  /** Suppresses everything held and lets it go, so only a repeat or a new press brings it back. */
  suppressHeld(): void {
    for (const action of this.held) this.suppressed.add(action);
    this.held.clear();
  }

  clear(): void {
    this.held.clear();
    this.suppressed.clear();
  }
}
