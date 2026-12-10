import { MarkButtons } from "@/components/habits/MarkButtons";
import { Modal } from "@/components/ui/Modal";
import { formatLongDate } from "@/lib/date";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { selectCheckins, selectHabits, selectToday } from "@/store/selectors";
import { toggleCheckin } from "@/store/thunks";
import { capitalize, DAY_KIND_LABELS, getDayKind, habitsOnDay, type DayKind } from "./calendarUtils";
import { DayEvents } from "./DayEvents";
import styles from "./DayPanel.module.scss";

interface DayPanelProps {
  date: string;
  onClose: () => void;
}

/** Side sheet for one day: habit marks (also backdated) and the day's events. */
export function DayPanel({ date, onClose }: DayPanelProps) {
  const today = useAppSelector(selectToday);
  const kind = getDayKind(date, today);

  return (
    <Modal
      open
      variant="sheet"
      onClose={onClose}
      title={capitalize(formatLongDate(date))}
      subtitle={DAY_KIND_LABELS[kind]}
    >
      <div data-testid="day-panel" data-date={date}>
        <DayHabits date={date} kind={kind} />
        <DayEvents date={date} />
      </div>
    </Modal>
  );
}

function DayHabits({ date, kind }: { date: string; kind: DayKind }) {
  const dispatch = useAppDispatch();
  const habits = useAppSelector(selectHabits);
  const checkins = useAppSelector(selectCheckins);
  const dayHabits = habitsOnDay(habits, date);

  let emptyText = "";
  if (habits.length === 0) emptyText = "Привычек пока нет — добавьте их в блоке «Привычки сегодня».";
  else if (dayHabits.length === 0) emptyText = "В этот день привычек ещё не было.";

  return (
    <section className={styles.section}>
      <h3 className={styles.sectionTitle}>Привычки</h3>

      {emptyText ? (
        <p className={styles.empty}>{emptyText}</p>
      ) : (
        <>
          {kind === "future" && <p className={styles.hint}>Будущий день — отмечать рано</p>}
          {kind === "past" && (
            <p className={styles.hint}>Отметки задним числом не влияют на «лучшее время»</p>
          )}
          <ul className={styles.list}>
            {dayHabits.map((habit) => {
              const status =
                checkins.find((c) => c.habitId === habit.id && c.date === date)?.status ?? null;
              return (
                <li
                  key={habit.id}
                  className={styles.habitRow}
                  data-testid="day-habit"
                  data-habit-id={habit.id}
                >
                  <span className={styles.habitName}>
                    <span aria-hidden="true">{habit.icon}</span> {habit.name}
                  </span>
                  <MarkButtons
                    size="sm"
                    label={habit.name}
                    status={status}
                    disabled={kind === "future"}
                    onMark={(next) => dispatch(toggleCheckin(habit.id, date, next))}
                  />
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
