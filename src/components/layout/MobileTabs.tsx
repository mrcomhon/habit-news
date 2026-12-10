"use client";

import { FiActivity, FiCalendar, FiCheckSquare, FiRss } from "react-icons/fi";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { mobileTabSet, type MobileTab } from "@/store/uiSlice";
import styles from "./MobileTabs.module.scss";

const TABS: { id: MobileTab; label: string; icon: React.ReactNode }[] = [
  { id: "today", label: "Сегодня", icon: <FiCheckSquare /> },
  { id: "calendar", label: "Календарь", icon: <FiCalendar /> },
  { id: "news", label: "Новости", icon: <FiRss /> },
  { id: "adaptation", label: "Адаптация", icon: <FiActivity /> },
];

/** Bottom tab bar, visible only below 1100px. */
export function MobileTabs() {
  const dispatch = useAppDispatch();
  const active = useAppSelector((s) => s.ui.mobileTab);

  return (
    <nav className={styles.bar} aria-label="Разделы">
      {TABS.map((tab) => (
        <button
          key={tab.id}
          type="button"
          className={tab.id === active ? styles.active : styles.tab}
          aria-current={tab.id === active ? "page" : undefined}
          onClick={() => {
            dispatch(mobileTabSet(tab.id));
            window.scrollTo({ top: 0 });
          }}
        >
          <span className={styles.icon} aria-hidden="true">
            {tab.icon}
          </span>
          {tab.label}
        </button>
      ))}
    </nav>
  );
}
