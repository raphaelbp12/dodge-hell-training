import styles from "./TaggerRoute.module.css";

export function TaggerConfirmBar({
  message,
  onConfirm,
  onClear,
}: Readonly<{ message: string; onConfirm: () => void; onClear: () => void }>) {
  return (
    <div className={styles.confirm} role="alertdialog" aria-label="Confirm">
      <span>{message}</span>
      <button
        type="button"
        onClick={() => {
          onClear();
          onConfirm();
        }}
      >
        Confirm
      </button>
      <button type="button" onClick={onClear}>
        Cancel
      </button>
    </div>
  );
}
