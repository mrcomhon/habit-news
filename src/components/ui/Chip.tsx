import type { ButtonHTMLAttributes, ReactNode } from "react";
import styles from "./Chip.module.scss";

interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  children: ReactNode;
}

/** Toggle button for filters and choices; aria-pressed tells its state. */
export function Chip({ active = false, className, children, ...rest }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={[styles.chip, active && styles.active, className].filter(Boolean).join(" ")}
      {...rest}
    >
      {children}
    </button>
  );
}
