import { useState, type KeyboardEvent, type RefObject } from "react";
import { ModalDialog } from "../ModalDialog";
import { GameTab } from "./GameTab";
import { GraphicsTab } from "./GraphicsTab";
import { KeysTab } from "./KeysTab";
import { useOptions } from "./OptionsContext";
import { SoundsTab } from "./SoundsTab";
import styles from "./OptionsDialog.module.css";

/** In the order shown; the dialog opens on the first. */
const TABS = [
  { id: "game", label: "Game" },
  { id: "graphics", label: "Graphics" },
  { id: "sounds", label: "Sounds" },
  { id: "keys", label: "Keys" },
] as const;

type TabId = (typeof TABS)[number]["id"];

const TAB_STEP: Partial<Record<string, number>> = { ArrowLeft: -1, ArrowRight: 1 };

export function OptionsDialog({
  onClose,
  fallbackFocus,
}: {
  onClose: () => void;
  /** Takes the focus on closing when nothing had it on opening: the dialog that opened by itself. */
  fallbackFocus?: RefObject<HTMLElement | null>;
}) {
  const [selected, setSelected] = useState<TabId>(TABS[0].id);
  const { options, update } = useOptions();
  const onShow = (element: HTMLDialogElement, opener: Element | null) => {
    element.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus();
    return () => {
      // StrictMode runs the effect twice, so the opener can also be a tab of this very dialog.
      const opened = opener !== document.body && !element.contains(opener);
      const target = opened ? opener : fallbackFocus?.current;
      if (target instanceof HTMLElement && target.isConnected) target.focus({ preventScroll: true });
    };
  };
  const onTabKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = TAB_STEP[event.key];
    if (!step) return;
    event.preventDefault();
    const index = TABS.findIndex((tab) => tab.id === selected);
    const next = (index + step + TABS.length) % TABS.length;
    setSelected(TABS[next].id);
    event.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')[next].focus();
  };
  return (
    <ModalDialog
      onShow={onShow}
      className={styles.dialog}
      aria-labelledby="options-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <h2 id="options-title">Options</h2>
      <div role="tablist" aria-label="Options sections" className={styles.tabs} onKeyDown={onTabKey}>
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`options-tab-${id}`}
            aria-selected={selected === id}
            aria-controls={selected === id ? "options-panel" : undefined}
            tabIndex={selected === id ? 0 : -1}
            onClick={() => setSelected(id)}
          >
            {label}
          </button>
        ))}
      </div>
      {/* Focusable, so the keyboard can scroll a panel that holds no control. */}
      <div
        key={selected}
        role="tabpanel"
        id="options-panel"
        aria-labelledby={`options-tab-${selected}`}
        className={styles.panel}
        tabIndex={0}
      >
        {selected === "game" ? (
          <GameTab />
        ) : selected === "graphics" ? (
          <GraphicsTab />
        ) : selected === "sounds" ? (
          <SoundsTab />
        ) : (
          <>
            <KeysTab />
            <p className={styles.note}>The Help page explains every status effect.</p>
          </>
        )}
      </div>
      <div className={styles.footer}>
        <label className={styles.switch}>
          <input
            type="checkbox"
            checked={!options.openOnStartup}
            onChange={(event) => {
              const openOnStartup = !event.target.checked;
              update((now) => ({ ...now, openOnStartup }));
            }}
          />
          Do not open this dialog on startup
        </label>
        <button type="button" onClick={onClose}>
          Close
        </button>
      </div>
    </ModalDialog>
  );
}
