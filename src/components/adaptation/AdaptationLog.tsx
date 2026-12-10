"use client";

import { useState } from "react";
import { FiArrowDownRight, FiArrowRight, FiArrowUpRight, FiList } from "react-icons/fi";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatClock, formatShortDate, toDateKey } from "@/lib/date";
import { useAppSelector } from "@/store/hooks";
import { selectLog, selectToday } from "@/store/selectors";
import type { AdaptationLogEntry, LogSignal } from "@/types";
import { formatLogValue, isHighlighted, SIGNAL_TAGS, toneOf, type Tone } from "./helpers";
import shared from "./shared.module.scss";
import styles from "./AdaptationLog.module.scss";

/** Entries shown at first and added by «Показать ещё». */
const PAGE_SIZE = 50;

const TAG_CLASS: Record<LogSignal, string> = {
  open: styles.tagAccent,
  save: styles.tagSuccess,
  dismiss: styles.tagDanger,
  "suggestion-applied": styles.tagSuccess,
  "suggestion-rejected": styles.tagMuted,
};

const ARROWS: Record<Tone, typeof FiArrowRight> = {
  up: FiArrowUpRight,
  down: FiArrowDownRight,
  neutral: FiArrowRight,
};

/** Numbers grow or fall; a changed time of day has no direction. */
function changeTone(entry: AdaptationLogEntry): Tone {
  const { before, after } = entry;
  if (typeof before !== "number" || typeof after !== "number") return "neutral";
  return toneOf(after, before);
}

/** "20:14" for today, "8 декабря, 20:14" for older entries. */
function formatWhen(iso: string, today: string): string {
  const day = toDateKey(new Date(iso));
  return day === today ? formatClock(iso) : `${formatShortDate(day)}, ${formatClock(iso)}`;
}

interface LogEntryProps {
  entry: AdaptationLogEntry;
  today: string;
  isNew: boolean;
  /** First entry of an action: a thin line separates actions. */
  startsGroup: boolean;
}

function LogEntry({ entry, today, isNew, startsGroup }: LogEntryProps) {
  const tone = changeTone(entry);
  const Arrow = ARROWS[tone];
  const classes = [styles.entry, startsGroup && styles.groupStart, isNew && shared.changed];

  return (
    <li className={classes.filter(Boolean).join(" ")} data-testid="log-entry">
      {isNew && <span className={shared.flash} aria-hidden="true" />}
      <div className={styles.head}>
        <span className={styles.label}>{entry.label}</span>
        <span className={`${styles.change} ${styles[tone]}`}>
          <span className="visually-hidden">было</span>
          {formatLogValue(entry, entry.before)}
          <Arrow className={styles.arrow} aria-hidden="true" />
          <span className="visually-hidden">стало</span>
          {formatLogValue(entry, entry.after)}
        </span>
      </div>
      <div className={styles.meta}>
        <time dateTime={entry.time}>{formatWhen(entry.time, today)}</time>
        <span className={`${styles.tag} ${TAG_CLASS[entry.signal]}`}>
          {SIGNAL_TAGS[entry.signal]}
        </span>
      </div>
      <p className={styles.reason}>{entry.reason}</p>
    </li>
  );
}

/** «Журнал»: every weight or parameter change, newest first, with the reason. */
export function AdaptationLog() {
  const log = useAppSelector(selectLog);
  const today = useAppSelector(selectToday);
  const highlights = useAppSelector((s) => s.ui.highlights);
  const [limit, setLimit] = useState(PAGE_SIZE);

  if (log.length === 0) {
    return (
      <div data-testid="adaptation-log">
        <EmptyState
          icon={<FiList />}
          title="Журнал пуст"
          text="Откройте, сохраните или скройте новость, или ответьте на подсказку по привычке — здесь появится запись, что изменилось и почему."
        />
      </div>
    );
  }

  const latestTime = log[0].time;
  const shown = log.slice(0, limit);
  const rest = log.length - shown.length;

  return (
    <div className={shared.section} data-testid="adaptation-log">
      <p className={shared.intro}>
        Новые сверху. Строка — один вес или параметр: было → стало и почему.
      </p>
      <ol className={shared.list}>
        {shown.map((entry, index) => (
          <LogEntry
            key={entry.id}
            entry={entry}
            today={today}
            isNew={entry.time === latestTime && isHighlighted(highlights, entry.target)}
            startsGroup={index > 0 && shown[index - 1].time !== entry.time}
          />
        ))}
      </ol>
      {rest > 0 && (
        <Button
          size="sm"
          variant="ghost"
          className={styles.more}
          onClick={() => setLimit(limit + PAGE_SIZE)}
        >
          Показать ещё ({rest})
        </Button>
      )}
    </div>
  );
}
