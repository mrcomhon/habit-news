import { FiCheck, FiX } from "react-icons/fi";
import type { CheckinStatus } from "@/types";
import styles from "./MarkButtons.module.scss";

interface MarkButtonsProps {
  /** Habit name: screen readers announce the group as "Бег: Сделал, Пропустил". */
  label: string;
  /** Current mark of the day, or null when there is none. */
  status: CheckinStatus | null;
  onMark: (status: CheckinStatus) => void;
  disabled?: boolean;
  size?: "md" | "sm";
}

/**
 * «Сделал» / «Пропустил» for one habit and one day. The pressed button shows
 * the current mark (aria-pressed); the thunk removes the mark on a second click.
 * Used in the habit card (today) and in the calendar day panel (any day).
 */
export function MarkButtons({ label, status, onMark, disabled = false, size = "md" }: MarkButtonsProps) {
  return (
    <div className={`${styles.group} ${styles[size]}`} role="group" aria-label={label}>
      <button
        type="button"
        className={`${styles.button} ${styles.done}`}
        aria-pressed={status === "done"}
        disabled={disabled}
        onClick={() => onMark("done")}
      >
        <FiCheck aria-hidden="true" />
        Сделал
      </button>
      <button
        type="button"
        className={`${styles.button} ${styles.skipped}`}
        aria-pressed={status === "skipped"}
        disabled={disabled}
        onClick={() => onMark("skipped")}
      >
        <FiX aria-hidden="true" />
        Пропустил
      </button>
    </div>
  );
}
