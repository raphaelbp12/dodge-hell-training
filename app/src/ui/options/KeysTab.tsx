import { useEffect, useEffectEvent, useRef, useState } from "react";
import {
  ACTION_NAMES,
  assignKey,
  DEFAULT_KEY_BINDINGS,
  labelOf,
  MOUSE_CODES,
  type ActionId,
} from "../../game/config/key-bindings";
import { KeyList } from "../KeyHints";
import { useOptions } from "./OptionsContext";
import styles from "./OptionsDialog.module.css";

const GROUPS: readonly (readonly [title: string, actions: readonly ActionId[]])[] = [
  ["Fight", ["moveUp", "moveLeft", "moveDown", "moveRight", "retry"]],
  ["Camera and view", ["rotateLeft", "rotateRight", "resetCamera", "zoomOut", "zoomIn", "hideOverlays"]],
];

const MODIFIER_CODE = /^(Control|Alt|Meta)/;

export function KeysTab() {
  const { options, update } = useOptions();
  const [waiting, setWaiting] = useState<ActionId | null>(null);
  const [refusal, setRefusal] = useState("");
  const swallowMenu = useRef(false);

  const stop = (next: ActionId | null = null) => {
    setWaiting(next);
    setRefusal("");
  };
  const take = useEffectEvent((code: string, key: string) => {
    const result = assignKey(options.keys, waiting!, { code, label: labelOf(code, key) });
    if (!result.ok) return setRefusal(result.reason);
    update((now) => ({ ...now, keys: result.bindings }));
    stop();
  });
  const cancel = useEffectEvent(() => stop());

  // A right press that was captured must not open the menu, which arrives after the wait has ended.
  useEffect(() => {
    const onMouseDown = () => (swallowMenu.current = false);
    const onContextMenu = (event: Event) => {
      if (swallowMenu.current) event.preventDefault();
    };
    window.addEventListener("mousedown", onMouseDown, true);
    window.addEventListener("contextmenu", onContextMenu, true);
    return () => {
      window.removeEventListener("mousedown", onMouseDown, true);
      window.removeEventListener("contextmenu", onContextMenu, true);
    };
  }, []);

  // Capture phase: the key reaches neither the dialog nor the Options hotkey.
  useEffect(() => {
    if (!waiting) return;
    const onKeyDown = (event: KeyboardEvent) => {
      // A browser shortcut stays the browser's.
      if ((event.ctrlKey || event.metaKey || event.altKey) && !MODIFIER_CODE.test(event.code)) return;
      event.preventDefault();
      event.stopPropagation();
      // The press that started the wait can still be repeating.
      if (event.repeat) return;
      if (event.code === "Escape") cancel();
      else take(event.code, event.key);
    };
    const onMouseDown = (event: MouseEvent) => {
      const code = MOUSE_CODES[event.button];
      if (!code) return;
      event.preventDefault();
      swallowMenu.current = true;
      take(code, "");
    };
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("mousedown", onMouseDown, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("mousedown", onMouseDown, true);
    };
  }, [waiting]);

  const shiftUsed = Object.values(options.keys).some(({ code }) => code.startsWith("Shift"));
  return (
    <>
      {GROUPS.map(([title, actions]) => (
        <section key={title}>
          <h3>{title}</h3>
          {actions.map((action) => {
            const shown = waiting === action ? "Press a key" : options.keys[action].label;
            return (
              <div key={action} className={styles.binding}>
                <span aria-hidden="true">{ACTION_NAMES[action]}</span>
                <button type="button" aria-label={`${ACTION_NAMES[action]}: ${shown}`} onClick={() => stop(action)}>
                  {shown}
                </button>
              </div>
            );
          })}
        </section>
      ))}
      <p role="status" className={styles.note}>
        {refusal}
      </p>
      {shiftUsed && (
        <p className={styles.note}>
          Pressing Shift five times quickly can open a Windows prompt. You can turn that off in Windows settings.
        </p>
      )}
      <button
        type="button"
        onClick={() => {
          stop();
          update((now) => ({ ...now, keys: DEFAULT_KEY_BINDINGS }));
        }}
      >
        Reset keys
      </button>
      <KeyList fixedOnly />
    </>
  );
}
