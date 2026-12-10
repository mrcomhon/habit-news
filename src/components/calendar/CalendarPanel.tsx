"use client";

import { useMemo, useState } from "react";
import { FiCalendar, FiChevronLeft, FiChevronRight } from "react-icons/fi";
import { Button, IconButton } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Panel";
import { formatMonthTitle, monthMatrix } from "@/lib/date";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { selectCheckins, selectEvents, selectHabits, selectToday } from "@/store/selectors";
import { dayOpened } from "@/store/uiSlice";
import { CalendarDay, CalendarLegend } from "./CalendarDay";
import styles from "./CalendarPanel.module.scss";
import {
  countEventsByDate,
  getDayMarks,
  groupMarksByDate,
  monthOf,
  shiftMonth,
} from "./calendarUtils";
import { DayPanel } from "./DayPanel";
import { UpcomingEvents } from "./UpcomingEvents";

const WEEKDAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

export function CalendarPanel() {
  const dispatch = useAppDispatch();
  const today = useAppSelector(selectToday);
  const habits = useAppSelector(selectHabits);
  const checkins = useAppSelector(selectCheckins);
  const events = useAppSelector(selectEvents);
  const selectedDate = useAppSelector((s) => s.ui.selectedDate);

  // The visible month is local: other blocks do not care which month is shown.
  const [visible, setVisible] = useState(() => monthOf(today));

  // Lookups for 42 cells; rebuilt only when marks or events change, not on month switch.
  const marksByDate = useMemo(() => groupMarksByDate(checkins), [checkins]);
  const eventsByDate = useMemo(() => countEventsByDate(events), [events]);

  const days = monthMatrix(visible.year, visible.month).flat();

  function openDay(date: string) {
    dispatch(dayOpened(date));
  }

  function openUpcoming(date: string) {
    setVisible(monthOf(date));
    openDay(date);
  }

  return (
    <Panel
      title="Календарь"
      icon={<FiCalendar />}
      testId="calendar-panel"
      actions={
        <Button size="sm" onClick={() => setVisible(monthOf(today))}>
          Сегодня
        </Button>
      }
    >
      <div className={styles.toolbar}>
        <IconButton
          size="sm"
          label="Предыдущий месяц"
          icon={<FiChevronLeft />}
          onClick={() => setVisible(shiftMonth(visible, -1))}
        />
        <p className={styles.monthTitle} aria-live="polite" data-testid="calendar-month">
          {formatMonthTitle(visible.year, visible.month)}
        </p>
        <IconButton
          size="sm"
          label="Следующий месяц"
          icon={<FiChevronRight />}
          onClick={() => setVisible(shiftMonth(visible, 1))}
        />
      </div>

      {/* Every cell has a full aria-label with the date, so the header is decorative. */}
      <div className={styles.weekdays} aria-hidden="true">
        {WEEKDAYS.map((name) => (
          <span key={name}>{name}</span>
        ))}
      </div>

      <div className={styles.grid}>
        {days.map((date) => (
          <CalendarDay
            key={date}
            date={date}
            inMonth={monthOf(date).month === visible.month}
            isToday={date === today}
            marks={date > today ? [] : getDayMarks(date, habits, marksByDate)}
            eventCount={eventsByDate.get(date) ?? 0}
            onOpen={openDay}
          />
        ))}
      </div>

      <CalendarLegend />
      <UpcomingEvents events={events} today={today} onOpen={openUpcoming} />

      {/* Keyed by date: switching days starts the panel (and its forms) from scratch. */}
      {selectedDate && (
        <DayPanel key={selectedDate} date={selectedDate} onClose={() => dispatch(dayOpened(null))} />
      )}
    </Panel>
  );
}
