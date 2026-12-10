"use client";

import { useState } from "react";
import { FiCheckSquare, FiPlay, FiPlus } from "react-icons/fi";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Panel } from "@/components/ui/Panel";
import { createDemoData } from "@/lib/demo";
import { loadDemo } from "@/store/actions";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  selectCheckins,
  selectHabitsForToday,
  selectSuggestions,
  selectToday,
  selectTodayProgress,
} from "@/store/selectors";
import { toastShown } from "@/store/uiSlice";
import type { Habit } from "@/types";
import { DeleteHabitDialog } from "./DeleteHabitDialog";
import { HabitCard } from "./HabitCard";
import { HabitForm } from "./HabitForm";
import styles from "./HabitsToday.module.scss";

/** null — the form is closed; { habit: null } — adding; { habit } — editing. */
type FormState = { habit: Habit | null } | null;

export function HabitsToday() {
  const dispatch = useAppDispatch();
  const habits = useAppSelector(selectHabitsForToday);
  const checkins = useAppSelector(selectCheckins);
  const suggestions = useAppSelector(selectSuggestions);
  const today = useAppSelector(selectToday);
  const { done, total } = useAppSelector(selectTodayProgress);

  const [form, setForm] = useState<FormState>(null);
  const [habitToDelete, setHabitToDelete] = useState<Habit | null>(null);

  function fillWithDemo() {
    dispatch(loadDemo(createDemoData(new Date())));
    dispatch(
      toastShown(
        "Добавлены 4 привычки, 3 недели отметок и события — посмотрите календарь и подсказки",
        "success",
      ),
    );
  }

  const addHabit = () => setForm({ habit: null });

  return (
    <Panel
      title="Привычки сегодня"
      icon={<FiCheckSquare />}
      meta={total > 0 ? <span className={styles.meta}>{`${done} из ${total}`}</span> : undefined}
      testId="habits-panel"
      actions={
        // The empty state has its own «Добавить привычку», no need for two.
        habits.length > 0 && (
          <Button size="sm" icon={<FiPlus />} aria-label="Добавить привычку" onClick={addHabit}>
            {/* On a 360px screen only the icon is left, so the title stays on one line. */}
            <span className={styles.addLabel}>Добавить</span>
          </Button>
        )
      }
    >
      {habits.length === 0 ? (
        <EmptyState
          icon={<FiCheckSquare />}
          title="Здесь будут ваши привычки"
          text="Отмечайте каждый день «Сделал» или «Пропустил». Блок считает серию и процент за 14 дней, а по отметкам подсказывает удобное время и посильную цель."
          action={
            <>
              <Button variant="primary" icon={<FiPlay />} onClick={fillWithDemo}>
                Заполнить примером
              </Button>
              <Button icon={<FiPlus />} onClick={addHabit}>
                Добавить привычку
              </Button>
            </>
          }
        />
      ) : (
        <ul className={styles.list}>
          {habits.map((habit) => (
            <HabitCard
              key={habit.id}
              habit={habit}
              checkins={checkins}
              today={today}
              suggestions={suggestions[habit.id] ?? []}
              onEdit={() => setForm({ habit })}
              onDelete={() => setHabitToDelete(habit)}
            />
          ))}
        </ul>
      )}

      {/* Mounted only while open, so each opening starts with fresh fields. */}
      {form && <HabitForm habit={form.habit} onClose={() => setForm(null)} />}
      {habitToDelete && (
        <DeleteHabitDialog habit={habitToDelete} onClose={() => setHabitToDelete(null)} />
      )}
    </Panel>
  );
}
