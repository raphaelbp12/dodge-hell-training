import type { Segment } from "./study";
import styles from "./TaggerRoute.module.css";

export function SegmentSelect({
  label,
  segments,
  value,
  onChange,
}: Readonly<{
  label: string;
  segments: readonly Segment[];
  value: string;
  onChange: (segmentId: string) => void;
}>) {
  return (
    <select
      className={styles.cellSelect}
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      {!segments.some((segment) => segment.id === value) && (
        <option value={value}>{value} (unknown)</option>
      )}
      {segments.map((segment) => (
        <option key={segment.id} value={segment.id}>
          {segment.label}
        </option>
      ))}
    </select>
  );
}
