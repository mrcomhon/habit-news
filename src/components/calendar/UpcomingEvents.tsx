import type { CalendarEvent } from "@/types";
import styles from "./CalendarPanel.module.scss";
import { relativeDayLabel, sortEvents } from "./calendarUtils";

const UPCOMING_LIMIT = 3;

interface UpcomingEventsProps {
  events: CalendarEvent[];
  today: string;
  onOpen: (date: string) => void;
}

/** Next events starting from today; a click opens the day panel. */
export function UpcomingEvents({ events, today, onOpen }: UpcomingEventsProps) {
  const upcoming = sortEvents(events.filter((e) => e.date >= today)).slice(0, UPCOMING_LIMIT);

  return (
    <div className={styles.upcoming}>
      <h3 className={styles.upcomingHeading}>Ближайшие события</h3>
      {upcoming.length === 0 ? (
        <p className={styles.upcomingEmpty}>Пока ничего не запланировано — нажмите на день, чтобы добавить событие.</p>
      ) : (
        <ul className={styles.upcomingList}>
          {upcoming.map((event) => (
            <li key={event.id}>
              <button
                type="button"
                className={styles.upcomingItem}
                data-testid="upcoming-event"
                onClick={() => onOpen(event.date)}
              >
                <span className={styles.upcomingWhen}>
                  {relativeDayLabel(event.date, today)} · {event.time || "весь день"}
                </span>
                <span className={styles.upcomingTitle}>{event.title}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
