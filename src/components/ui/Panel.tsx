import { useId, type ReactNode } from "react";
import styles from "./Panel.module.scss";

interface PanelProps {
  title: string;
  icon?: ReactNode;
  /** Small text next to the title, e.g. "3 из 5". */
  meta?: ReactNode;
  /** Buttons on the right side of the header. */
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  /** For e2e tests and anchors. */
  testId?: string;
}

/** A card-like section with a header. Every block of the page is a Panel. */
export function Panel({ title, icon, meta, actions, children, className, testId }: PanelProps) {
  const titleId = useId();
  return (
    <section
      className={[styles.panel, className].filter(Boolean).join(" ")}
      aria-labelledby={titleId}
      data-testid={testId}
    >
      <header className={styles.header}>
        <h2 id={titleId} className={styles.title}>
          {icon && (
            <span className={styles.icon} aria-hidden="true">
              {icon}
            </span>
          )}
          {title}
          {meta && <span className={styles.meta}>{meta}</span>}
        </h2>
        {actions && <div className={styles.actions}>{actions}</div>}
      </header>
      <div className={styles.body}>{children}</div>
    </section>
  );
}
