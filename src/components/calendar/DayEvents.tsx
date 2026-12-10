import { useState } from "react";
import { eventDeleted } from "@/store/eventsSlice";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { selectEvents } from "@/store/selectors";
import { toastShown } from "@/store/uiSlice";
import type { CalendarEvent } from "@/types";
import { sortEvents } from "./calendarUtils";
import styles from "./DayPanel.module.scss";
import { EventForm } from "./EventForm";
import { EventItem } from "./EventItem";

/** «События» section of the day panel: list, inline delete confirm, add/edit form. */
export function DayEvents({ date }: { date: string }) {
  const dispatch = useAppDispatch();
  const allEvents = useAppSelector(selectEvents);
  const events = sortEvents(allEvents.filter((e) => e.date === date));

  /** Event shown in the form, or null — the form adds a new one. */
  const [editing, setEditing] = useState<CalendarEvent | null>(null);
  /** Event whose «Удалить?» confirm is visible. */
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  function startEdit(event: CalendarEvent) {
    setEditing(event);
    setConfirmingId(null);
  }

  function remove(event: CalendarEvent) {
    dispatch(eventDeleted(event.id));
    dispatch(toastShown(`Событие «${event.title}» удалено`, "info"));
    setConfirmingId(null);
    if (editing?.id === event.id) setEditing(null);
  }

  return (
    <section className={styles.section}>
      <h3 className={styles.sectionTitle}>События</h3>

      {events.length === 0 ? (
        <p className={styles.empty}>На этот день событий нет</p>
      ) : (
        <ul className={styles.list}>
          {events.map((event) => (
            <EventItem
              key={event.id}
              event={event}
              isEditing={editing?.id === event.id}
              isConfirming={confirmingId === event.id}
              onEdit={() => startEdit(event)}
              onAskDelete={() => setConfirmingId(event.id)}
              onCancelDelete={() => setConfirmingId(null)}
              onDelete={() => remove(event)}
            />
          ))}
        </ul>
      )}

      {/* The key resets the fields when another event is picked for editing. */}
      <EventForm
        key={editing?.id ?? "new"}
        date={date}
        event={editing}
        onDone={() => setEditing(null)}
      />
    </section>
  );
}
