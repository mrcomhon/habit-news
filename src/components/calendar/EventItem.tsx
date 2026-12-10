import { FiEdit2, FiTrash2 } from "react-icons/fi";
import { Button, IconButton } from "@/components/ui/Button";
import type { CalendarEvent } from "@/types";
import styles from "./DayPanel.module.scss";

interface EventItemProps {
  event: CalendarEvent;
  isEditing: boolean;
  isConfirming: boolean;
  onEdit: () => void;
  onAskDelete: () => void;
  onCancelDelete: () => void;
  onDelete: () => void;
}

export function EventItem({
  event,
  isEditing,
  isConfirming,
  onEdit,
  onAskDelete,
  onCancelDelete,
  onDelete,
}: EventItemProps) {
  return (
    <li
      className={[styles.event, isEditing && styles.eventEditing].filter(Boolean).join(" ")}
      data-testid="day-event"
    >
      <span className={styles.eventTime}>{event.time || "Весь день"}</span>
      <div className={styles.eventBody}>
        <p className={styles.eventTitle}>{event.title}</p>
        {event.note && <p className={styles.eventNote}>{event.note}</p>}
      </div>
      <div className={styles.eventTools}>
        <IconButton size="sm" label={`Изменить «${event.title}»`} icon={<FiEdit2 />} onClick={onEdit} />
        <IconButton size="sm" label={`Удалить «${event.title}»`} icon={<FiTrash2 />} onClick={onAskDelete} />
      </div>

      {isConfirming && (
        <div className={styles.confirm} role="group" aria-label={`Удалить «${event.title}»?`}>
          <span>Удалить?</span>
          <Button size="sm" variant="danger" onClick={onDelete}>
            Удалить
          </Button>
          {/* Focus goes to the safe choice: Enter right after the click does not delete. */}
          <Button size="sm" variant="ghost" autoFocus onClick={onCancelDelete}>
            Отмена
          </Button>
        </div>
      )}
    </li>
  );
}
