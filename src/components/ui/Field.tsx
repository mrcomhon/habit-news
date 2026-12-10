import type { ReactNode } from "react";
import styles from "./Field.module.scss";

/** Class names for native controls, so every form looks the same. */
export const fieldClasses = {
  input: styles.input,
  select: styles.input,
  textarea: `${styles.input} ${styles.textarea}`,
};

interface FieldProps {
  label: string;
  /** id of the control inside, for <label htmlFor>. */
  htmlFor: string;
  hint?: string;
  children: ReactNode;
}

export function Field({ label, htmlFor, hint, children }: FieldProps) {
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {hint && <p className={styles.hint}>{hint}</p>}
    </div>
  );
}
