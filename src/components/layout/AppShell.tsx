"use client";

import { AdaptationPanel } from "@/components/adaptation/AdaptationPanel";
import { CalendarPanel } from "@/components/calendar/CalendarPanel";
import { HabitsToday } from "@/components/habits/HabitsToday";
import { NewsFeed } from "@/components/news/NewsFeed";
import { useAppSelector } from "@/store/hooks";
import styles from "./AppShell.module.scss";
import { Header } from "./Header";
import { MobileTabs } from "./MobileTabs";
import { Onboarding } from "./Onboarding";
import { Toasts } from "./Toasts";

/**
 * Desktop: three columns (habits + calendar | news | adaptation).
 * Mobile: one column, the tab bar at the bottom chooses which block is visible.
 * All blocks are always rendered; CSS hides the inactive ones on small screens.
 */
export function AppShell() {
  const hydrated = useAppSelector((s) => s.ui.hydrated);
  const tab = useAppSelector((s) => s.ui.mobileTab);

  if (!hydrated) {
    return (
      <div className={styles.skeleton} aria-busy="true" aria-label="Загрузка">
        <div className={styles.skeletonBar} />
        <div className={styles.skeletonGrid}>
          <div />
          <div />
          <div />
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <Header />
      <main className={styles.grid} data-active-tab={tab}>
        <div className={styles.habits} data-tab="today">
          <HabitsToday />
        </div>
        <div className={styles.calendar} data-tab="calendar">
          <CalendarPanel />
        </div>
        <div className={styles.news} data-tab="news">
          <NewsFeed />
        </div>
        <aside className={styles.adaptation} data-tab="adaptation" aria-label="Адаптация">
          <AdaptationPanel />
        </aside>
      </main>
      <MobileTabs />
      <Toasts />
      <Onboarding />
    </div>
  );
}
