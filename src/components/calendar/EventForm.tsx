import { useId, useState, type FormEvent } from "react";
import { FiPlus } from "react-icons/fi";
import { Button } from "@/components/ui/Button";
import { Field, fieldClasses } from "@/components/ui/Field";
import { eventAdded, eventUpdated } from "@/store/eventsSlice";
import { useAppDispatch } from "@/store/hooks";
import { toastShown } from "@/store/uiSlice";
import type { CalendarEvent } from "@/types";
import styles from "./DayPanel.module.scss";

const TITLE_MAX = 80;
const NOTE_MAX = 300;

interface EventFormProps {
  date: string;
  /** Event to edit, or null to add a new one. */
  event: CalendarEvent | null;
  /** Called after saving an edit or pressing «Отмена». */
  onDone: () => void;
}

/** One form for both cases: adding a new event and editing an existing one. */
export function EventForm({ date, event, onDone }: EventFormProps) {
  const dispatch = useAppDispatch();
  const id = useId();
  const [time, setTime] = useState(event?.time ?? "");
  const [title, setTitle] = useState(event?.title ?? "");
  const [note, setNote] = useState(event?.note ?? "");
  const [error, setError] = useState("");

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (cleanTitle === "") {
      setError("Введите название события");
      return;
    }
    setError("");

    const draft = { date, time, title: cleanTitle, note: note.trim() };
    if (event) {
      dispatch(eventUpdated({ ...draft, id: event.id }));
      dispatch(toastShown(`Событие «${cleanTitle}» изменено`, "success"));
    } else {
      dispatch(eventAdded(draft));
      dispatch(toastShown(`Событие «${cleanTitle}» добавлено`, "success"));
      setTime("");
      setTitle("");
      setNote("");
    }
    onDone();
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate data-testid="event-form">
      <h4 className={styles.formTitle}>{event ? "Изменить событие" : "Новое событие"}</h4>

      <div className={styles.formRow}>
        <Field label="Время" htmlFor={`${id}-time`}>
          <input
            id={`${id}-time`}
            type="time"
            className={fieldClasses.input}
            value={time}
            onChange={(e) => setTime(e.target.value)}
          />
        </Field>
        <Field label="Название" htmlFor={`${id}-title`}>
          <input
            id={`${id}-title`}
            className={fieldClasses.input}
            value={title}
            maxLength={TITLE_MAX}
            placeholder="Например, Созвон"
            autoComplete="off"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${id}-error` : undefined}
            onChange={(e) => setTitle(e.target.value)}
          />
        </Field>
      </div>
      <p className={styles.formHint}>Без времени событие будет на весь день.</p>
      {error && (
        <p id={`${id}-error`} className={styles.error} role="alert">
          {error}
        </p>
      )}

      <Field label="Заметка" htmlFor={`${id}-note`}>
        <textarea
          id={`${id}-note`}
          className={fieldClasses.textarea}
          value={note}
          maxLength={NOTE_MAX}
          rows={2}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>

      <div className={styles.formActions}>
        {event && (
          <Button variant="ghost" onClick={onDone}>
            Отмена
          </Button>
        )}
        <Button type="submit" variant="primary" icon={event ? undefined : <FiPlus />}>
          {event ? "Сохранить" : "Добавить событие"}
        </Button>
      </div>
    </form>
  );
}
