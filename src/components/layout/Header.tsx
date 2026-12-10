"use client";

import { useEffect, useState } from "react";
import { FiHelpCircle, FiMoon, FiSun } from "react-icons/fi";
import { Button, IconButton } from "@/components/ui/Button";
import { formatLongDate, greeting } from "@/lib/date";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { selectTodayProgress } from "@/store/selectors";
import { onboardingToggled, themeSet } from "@/store/uiSlice";
import styles from "./Header.module.scss";

export function Header() {
  const dispatch = useAppDispatch();
  const today = useAppSelector((s) => s.ui.today);
  const theme = useAppSelector((s) => s.ui.theme);
  const { done, total } = useAppSelector(selectTodayProgress);
  const [hour, setHour] = useState(() => new Date().getHours());

  useEffect(() => {
    const timer = window.setInterval(() => setHour(new Date().getHours()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const percent = total > 0 ? Math.round((done / total) * 100) : 0;

  return (
    <header className={styles.header}>
      <div className={styles.titleBlock}>
        <p className={styles.date}>{formatLongDate(today)}</p>
        <h1 className={styles.greeting}>{greeting(hour)}! Это ваш день.</h1>
      </div>

      <div className={styles.right}>
        <div className={styles.progress} data-testid="today-progress">
          <div
            className={styles.ring}
            style={{ "--percent": `${percent}%` } as React.CSSProperties}
            role="img"
            aria-label={`Сегодня выполнено ${done} из ${total} привычек`}
          >
            <span>{percent}%</span>
          </div>
          <div>
            <p className={styles.progressValue}>
              {done} из {total}
            </p>
            <p className={styles.progressLabel}>привычек сегодня</p>
          </div>
        </div>

        <Button icon={<FiHelpCircle />} onClick={() => dispatch(onboardingToggled(true))}>
          Как это работает
        </Button>
        <IconButton
          variant="secondary"
          label={theme === "dark" ? "Светлая тема" : "Тёмная тема"}
          icon={theme === "dark" ? <FiSun /> : <FiMoon />}
          onClick={() => dispatch(themeSet(theme === "dark" ? "light" : "dark"))}
        />
      </div>
    </header>
  );
}
