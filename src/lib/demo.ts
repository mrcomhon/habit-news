// «Заполнить примером»: 4 habits, 3 weeks of marks and a few events, so the
// calendar and all three kinds of suggestions are visible right away.

import { addDays, toDateKey } from "@/lib/date";
import type { CalendarEvent, Checkin, Habit, TimeSlot } from "@/types";

const DEMO_DAYS = 21;

/**
 * One letter per day, oldest first, the last letter is yesterday (today stays
 * empty so the user can mark it). Upper case — done, lower case — skipped,
 * the letter is the time of day: M/m morning, D/d day, E/e evening; "." — no mark.
 */
interface DemoHabit {
  habit: Omit<Habit, "id" | "createdAt">;
  pattern: string;
}

const DEMO_HABITS: DemoHabit[] = [
  {
    // Planned for the morning, but it works out in the evening → "slot" suggestion.
    habit: { name: "Зарядка", icon: "🤸", targetPerWeek: 5, preferredSlot: "morning" },
    pattern: "Em.EE.m.EmE.E.mEE.EmE",
  },
  {
    // Goal 6 a week, done about twice → "goal-down" suggestion.
    habit: { name: "Чтение 20 минут", icon: "📚", targetPerWeek: 6, preferredSlot: "evening" },
    pattern: "E..e.E...E.e....E..e.",
  },
  {
    // Goal 3 a week, done almost every day → "goal-up" suggestion.
    habit: { name: "Прогулка", icon: "🚶", targetPerWeek: 3, preferredSlot: "day" },
    pattern: "DD.DDDDD.DDDDD.DDDDDD",
  },
  {
    // Steady, no suggestion; has a streak and is not done today → «Серия под угрозой».
    habit: { name: "Вода 2 литра", icon: "💧", targetPerWeek: 7, preferredSlot: "day" },
    pattern: "DDdDD.DDDdDD.DDdDDDDD",
  },
];

const SLOT_BY_LETTER: Record<string, TimeSlot> = { m: "morning", d: "day", e: "evening" };
const HOUR_BY_SLOT: Record<TimeSlot, number> = { morning: 8, day: 14, evening: 20 };

function atHour(dateKey: string, hour: number, minute = 0): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(y, m - 1, d, hour, minute).toISOString();
}

export function createDemoData(now: Date): {
  habits: Habit[];
  checkins: Checkin[];
  events: CalendarEvent[];
} {
  const today = toDateKey(now);
  const firstDay = addDays(today, -DEMO_DAYS);

  const habits: Habit[] = [];
  const checkins: Checkin[] = [];

  DEMO_HABITS.forEach(({ habit, pattern }, habitIndex) => {
    const id = `demo-habit-${habitIndex + 1}`;
    habits.push({ ...habit, id, createdAt: atHour(firstDay, 9) });

    [...pattern].forEach((letter, dayIndex) => {
      if (letter === ".") return;
      const date = addDays(firstDay, dayIndex);
      const slot = SLOT_BY_LETTER[letter.toLowerCase()];
      checkins.push({
        id: `${id}-${date}`,
        habitId: id,
        date,
        status: letter === letter.toUpperCase() ? "done" : "skipped",
        markedAt: atHour(date, HOUR_BY_SLOT[slot], 10 + habitIndex * 7),
        slot,
      });
    });
  });

  const events: CalendarEvent[] = [
    { id: "demo-event-1", date: addDays(today, -6), time: "18:30", title: "Тренировка в зале", note: "" },
    { id: "demo-event-2", date: addDays(today, -2), time: "11:00", title: "Созвон с ментором", note: "Разобрать вопросы по Redux" },
    { id: "demo-event-3", date: today, time: "19:00", title: "Ужин с семьёй", note: "" },
    { id: "demo-event-4", date: addDays(today, 1), time: "10:00", title: "Стоматолог", note: "Клиника на Кабанбай батыра" },
    { id: "demo-event-5", date: addDays(today, 3), time: "", title: "День рождения брата", note: "Купить подарок заранее" },
    { id: "demo-event-6", date: addDays(today, 8), time: "15:00", title: "Собеседование", note: "Показать проект и рассказать про адаптацию" },
  ];

  return { habits, checkins, events };
}
