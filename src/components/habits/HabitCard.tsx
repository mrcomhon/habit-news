import { FiAlertTriangle, FiClock, FiEdit2, FiTrash2 } from "react-icons/fi";
import { IconButton } from "@/components/ui/Button";
import { getCompletion, getStreak, isAtRisk } from "@/lib/adaptation/habits";
import { SLOT_LABELS } from "@/lib/labels";
import { useAppDispatch } from "@/store/hooks";
import { toggleCheckin } from "@/store/thunks";
import type { Checkin, Habit, HabitSuggestion } from "@/types";
import styles from "./HabitCard.module.scss";
import { HabitSuggestionItem } from "./HabitSuggestionItem";
import { formatDayCount, formatGoal } from "./habitText";
import { MarkButtons } from "./MarkButtons";

interface HabitCardProps {
  habit: Habit;
  checkins: Checkin[];
  today: string;
  suggestions: HabitSuggestion[];
  onEdit: () => void;
  onDelete: () => void;
}

export function HabitCard({ habit, checkins, today, suggestions, onEdit, onDelete }: HabitCardProps) {
  const dispatch = useAppDispatch();

  const streak = getStreak(habit.id, checkins, today);
  const completion = getCompletion(habit, checkins, today);
  const atRisk = isAtRisk(habit, checkins, today);
  const todayStatus =
    checkins.find((c) => c.habitId === habit.id && c.date === today)?.status ?? null;

  const percent = Math.round(completion.rate * 100);
  // expected can be fractional (goal 3 over 10 days = 4.3); people read whole numbers.
  const expected = Math.max(1, Math.round(completion.expected));
  const completionHint = `Сделано ${completion.done} из ${expected} по цели за ${completion.days} дн`;
  const riskHint =
    streak > 0
      ? "Сегодня ещё не отмечено — серия прервётся, если пропустить день"
      : "Без сегодняшнего дня недельную цель уже не выполнить";

  const cardClass = [styles.card, todayStatus === "done" && styles.done].filter(Boolean).join(" ");

  return (
    <li
      className={cardClass}
      data-testid="habit-card"
      data-habit-id={habit.id}
      data-status={todayStatus ?? "none"}
    >
      <div className={styles.top}>
        <span className={styles.icon} aria-hidden="true">
          {habit.icon}
        </span>
        <div className={styles.titleBlock}>
          <h3 className={styles.name}>{habit.name}</h3>
          <p className={styles.meta}>
            {formatGoal(habit.targetPerWeek)}
            <span aria-hidden="true"> · </span>
            <span className={styles.slot}>
              <FiClock aria-hidden="true" />
              {SLOT_LABELS[habit.preferredSlot]}
            </span>
          </p>
          {atRisk && (
            <p className={styles.risk} title={riskHint}>
              <FiAlertTriangle aria-hidden="true" />
              {streak > 0 ? "Серия под угрозой" : "Цель недели под угрозой"}
            </p>
          )}
        </div>
        <div className={styles.tools}>
          <IconButton size="sm" label={`Изменить «${habit.name}»`} icon={<FiEdit2 />} onClick={onEdit} />
          <IconButton size="sm" label={`Удалить «${habit.name}»`} icon={<FiTrash2 />} onClick={onDelete} />
        </div>
      </div>

      <div className={styles.stats}>
        {streak > 0 ? (
          <span className={styles.streak} title={`Серия: ${formatDayCount(streak)} подряд`}>
            <span aria-hidden="true">🔥</span> {streak} дн
          </span>
        ) : (
          <span className={styles.noStreak}>серии нет</span>
        )}
        <div className={styles.completion} title={completionHint}>
          <span className={styles.percent}>
            {percent}% за {completion.days} дн
          </span>
          <span
            className={styles.bar}
            role="progressbar"
            aria-label={completionHint}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
          >
            <span className={styles.barFill} style={{ width: `${percent}%` }} />
          </span>
        </div>
      </div>

      <MarkButtons
        label={habit.name}
        status={todayStatus}
        onMark={(status) => dispatch(toggleCheckin(habit.id, today, status))}
      />

      {suggestions.map((suggestion) => (
        <HabitSuggestionItem key={suggestion.key} suggestion={suggestion} />
      ))}
    </li>
  );
}
