"use client";

import { Fragment } from "react";
import { FiCheckSquare } from "react-icons/fi";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { HABIT_RULES } from "@/lib/adaptation/config";
import { getBestSlot, getCompletion, getSlotStats } from "@/lib/adaptation/habits";
import { SLOT_LABELS } from "@/lib/labels";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { selectCheckins, selectHabits, selectSuggestions, selectToday } from "@/store/selectors";
import { resolveSuggestion } from "@/store/thunks";
import type { Checkin, Habit, HabitSuggestion } from "@/types";
import { completionText, goalStatus, goalText, slotRateItems, slotStatus } from "./habitStatus";
import { isHighlighted } from "./helpers";
import shared from "./shared.module.scss";
import styles from "./HabitInsights.module.scss";

const percent = (rate: number) => Math.round(rate * 100);

function SuggestionCard({ suggestion }: { suggestion: HabitSuggestion }) {
  const dispatch = useAppDispatch();
  return (
    <div className={styles.suggestion} data-testid="adaptation-suggestion">
      <p className={styles.suggestionText}>{suggestion.text}</p>
      <p className={styles.suggestionReason}>{suggestion.reason}</p>
      <div className={styles.actions}>
        <Button
          size="sm"
          variant="primary"
          onClick={() => dispatch(resolveSuggestion(suggestion, true))}
        >
          Применить
        </Button>
        <Button size="sm" variant="ghost" onClick={() => dispatch(resolveSuggestion(suggestion, false))}>
          Не сейчас
        </Button>
      </div>
    </div>
  );
}

interface HabitCardProps {
  habit: Habit;
  checkins: Checkin[];
  today: string;
  suggestions: HabitSuggestion[];
  dismissed: Record<string, string>;
  highlighted: boolean;
  flashKey: string;
}

function HabitCard({
  habit,
  checkins,
  today,
  suggestions,
  dismissed,
  highlighted,
  flashKey,
}: HabitCardProps) {
  const completion = getCompletion(habit, checkins, today);
  const stats = getSlotStats(habit.id, checkins);
  const best = getBestSlot(habit.id, checkins);
  const hasGoalSuggestion = suggestions.some((s) => s.type !== "slot");
  const hasSlotSuggestion = suggestions.some((s) => s.type === "slot");

  return (
    <li
      className={[styles.card, highlighted && shared.changed].filter(Boolean).join(" ")}
      data-testid={`habit-insight-${habit.id}`}
    >
      {highlighted && <span key={flashKey} className={shared.flash} aria-hidden="true" />}
      <div>
        <h3 className={styles.name}>
          <span aria-hidden="true">{habit.icon}</span> {habit.name}
        </h3>
        <p className={styles.goal}>
          Цель {goalText(habit.targetPerWeek)} · время: {SLOT_LABELS[habit.preferredSlot].toLowerCase()}
        </p>
      </div>

      <dl className={styles.facts}>
        <dt>Выполнение</dt>
        <dd>{completionText(completion)}</dd>
        <dt>Время дня</dt>
        <dd>
          {slotRateItems(stats).map((text, index) => (
            <Fragment key={text}>
              {index > 0 && " · "}
              <span className={styles.slot}>{text}</span>
            </Fragment>
          ))}
        </dd>
      </dl>

      {suggestions.map((s) => (
        <SuggestionCard key={s.key} suggestion={s} />
      ))}

      {(!hasGoalSuggestion || !hasSlotSuggestion) && (
        <ul className={styles.statuses}>
          {!hasGoalSuggestion && <li>{goalStatus(habit, completion, today, dismissed)}</li>}
          {!hasSlotSuggestion && <li>{slotStatus(habit, stats, best, dismissed)}</li>}
        </ul>
      )}
    </li>
  );
}

/** The rules behind suggestions, built from HABIT_RULES. */
function HabitRules() {
  const r = HABIT_RULES;
  return (
    <details className={shared.details}>
      <summary>Правила подсказок</summary>
      <div className={shared.detailsBody}>
        <ul>
          <li>
            Выполнение — за последние {r.windowDays} дн (у новой привычки — с дня создания):
            сделано / (цель × дни / 7).
          </li>
          <li>
            Ниже {percent(r.lowCompletion)}% — предложим снизить цель на 1, если привычке не меньше{" "}
            {r.minHabitAgeDays} дн.
          </li>
          <li>
            Выше {percent(r.highCompletion)}% и не меньше {r.highCompletionMinMarks} отметок за окно —
            предложим повысить цель на 1.
          </li>
          <li>
            Цель — от {r.minTargetPerWeek} до {r.maxTargetPerWeek} раз в неделю.
          </li>
          <li>
            Лучшее время — время дня, где не меньше {r.bestSlotMinMarks} отметок и выше доля «сделал».
            Отметки задним числом из календаря не считаются: неизвестно, когда привычка была сделана.
          </li>
          <li>«Не сейчас» скрывает подсказку на {r.suggestionMuteDays} дн и пишет это в журнал.</li>
        </ul>
      </div>
    </details>
  );
}

/** «Привычки»: completion, best time and suggestions — and why there is none. */
export function HabitInsights() {
  const habits = useAppSelector(selectHabits);
  const checkins = useAppSelector(selectCheckins);
  const today = useAppSelector(selectToday);
  const suggestions = useAppSelector(selectSuggestions);
  const dismissed = useAppSelector((s) => s.adaptation.dismissedSuggestions);
  const highlights = useAppSelector((s) => s.ui.highlights);
  const flashKey = useAppSelector((s) => s.adaptation.log[0]?.time ?? "");

  if (habits.length === 0) {
    return (
      <div className={shared.section}>
        <EmptyState
          icon={<FiCheckSquare />}
          title="Привычек пока нет"
          text="Добавьте привычку или заполните пример — здесь появятся процент выполнения, лучшее время дня и подсказки."
        />
        <HabitRules />
      </div>
    );
  }

  return (
    <div className={shared.section}>
      <p className={shared.intro}>
        Подсказки берутся из ваших отметок. Каждый ответ на подсказку попадает в журнал.
      </p>
      <ul className={`${shared.list} ${styles.cards}`}>
        {habits.map((habit) => (
          <HabitCard
            key={habit.id}
            habit={habit}
            checkins={checkins}
            today={today}
            suggestions={suggestions[habit.id] ?? []}
            dismissed={dismissed}
            highlighted={isHighlighted(highlights, `habit:${habit.id}`)}
            flashKey={flashKey}
          />
        ))}
      </ul>
      <HabitRules />
    </div>
  );
}
