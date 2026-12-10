import type { CSSProperties } from "react";
import { formatShortDate } from "@/lib/date";
import styles from "./CalendarDay.module.scss";
import { formatEventCount, type HabitMark } from "./calendarUtils";

/** More habits than this — a small pie instead of dots, so the cell stays readable. */
const MAX_DOTS = 6;

interface CalendarDayProps {
  date: string;
  inMonth: boolean;
  isToday: boolean;
  /** Empty for future days: there is nothing to show yet. */
  marks: HabitMark[];
  eventCount: number;
  onOpen: (date: string) => void;
}

/** "10 декабря: выполнено 2 из 4, 1 событие" */
function describeDay(date: string, marks: HabitMark[], eventCount: number): string {
  const parts: string[] = [];
  if (marks.length > 0) {
    const done = marks.filter((m) => m.status === "done").length;
    parts.push(`выполнено ${done} из ${marks.length}`);
  }
  if (eventCount > 0) parts.push(formatEventCount(eventCount));
  const dayName = formatShortDate(date);
  return parts.length > 0 ? `${dayName}: ${parts.join(", ")}` : dayName;
}

export function CalendarDay({ date, inMonth, isToday, marks, eventCount, onOpen }: CalendarDayProps) {
  const done = marks.filter((m) => m.status === "done").length;
  const classes = [styles.day, !inMonth && styles.outside, isToday && styles.today]
    .filter(Boolean)
    .join(" ");

  return (
    <button
      type="button"
      className={classes}
      data-testid="calendar-day"
      data-date={date}
      aria-label={describeDay(date, marks, eventCount)}
      aria-current={isToday ? "date" : undefined}
      onClick={() => onOpen(date)}
    >
      <span className={styles.number}>{Number(date.slice(8, 10))}</span>

      <span className={styles.progress} aria-hidden="true">
        {marks.length > MAX_DOTS ? (
          <span
            className={styles.pie}
            style={{ "--percent": `${(done / marks.length) * 100}%` } as CSSProperties}
          />
        ) : (
          marks.map((mark) => (
            <span
              key={mark.habitId}
              className={[styles.dot, mark.status && styles[mark.status]].filter(Boolean).join(" ")}
            />
          ))
        )}
      </span>

      <span className={styles.events} aria-hidden="true">
        {eventCount > 0 && (
          <>
            <span className={styles.eventBar} />
            {eventCount}
          </>
        )}
      </span>
    </button>
  );
}

/** Explains the marks of the cells; uses the same classes so it always matches. */
export function CalendarLegend() {
  return (
    <ul className={styles.legend} aria-label="Обозначения">
      <li>
        <span className={`${styles.dot} ${styles.done}`} aria-hidden="true" />
        сделал
      </li>
      <li>
        <span className={`${styles.dot} ${styles.skipped}`} aria-hidden="true" />
        пропустил
      </li>
      <li>
        <span className={styles.dot} aria-hidden="true" />
        нет отметки
      </li>
      <li>
        <span className={styles.eventBar} aria-hidden="true" />
        событие
      </li>
    </ul>
  );
}
