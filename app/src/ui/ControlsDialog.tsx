import { useEffect, useRef } from "react";
import styles from "../App.module.css";
import { KeyList } from "./KeyHints";

export function ControlsDialog({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const opener = document.activeElement;
    const element = dialog.current!;
    element.showModal();
    // Focusing Close, the last element, scrolled the list to its end: the keys come first.
    element.scrollTop = 0;
    return () => {
      element.close();
      if (opener instanceof HTMLElement && opener.isConnected)
        opener.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className={styles.controls}
      aria-labelledby="controls-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onKeyDown={(event) => {
        if (event.key === "Tab") {
          event.preventDefault();
          dialog.current?.querySelector<HTMLButtonElement>("button")?.focus();
        }
      }}
    >
      <h2 id="controls-title">Controls</h2>
      <KeyList />
      <p>The Help page explains every status effect.</p>
      <button type="button" autoFocus onClick={onClose}>
        Close
      </button>
    </dialog>
  );
}
