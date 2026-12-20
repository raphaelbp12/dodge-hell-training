import { useId, useState, type ReactNode } from "react";
import { ModalDialog } from "../ui/ModalDialog";
import styles from "./TaggerRoute.module.css";

/**
 * A header button that opens read-only help in a modal dialog. The glossary
 * and the step guide share it, so both open, close and look the same.
 */
export function InfoDialog({
  label,
  title,
  children,
}: Readonly<{
  /** The button's text. */
  label: string;
  /** The dialog's heading and accessible name. */
  title: string;
  children: ReactNode;
}>) {
  const [open, setOpen] = useState(false);
  const titleId = useId();

  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {label}
      </button>
      {open && (
        <ModalDialog
          className={styles.glossaryDialog}
          aria-labelledby={titleId}
          onClose={(event) => {
            // StrictMode reopens the dialog before the first close event arrives; that one is stale.
            if (!event.currentTarget.open) setOpen(false);
          }}
          onClick={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <div className={styles.glossaryHeader}>
            <h2 id={titleId}>{title}</h2>
            <button type="button" onClick={() => setOpen(false)}>
              Close
            </button>
          </div>
          {children}
        </ModalDialog>
      )}
    </>
  );
}
