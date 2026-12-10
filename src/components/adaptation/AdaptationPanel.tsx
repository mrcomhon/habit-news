"use client";

import { useState } from "react";
import { FiActivity } from "react-icons/fi";
import { Chip } from "@/components/ui/Chip";
import { Panel } from "@/components/ui/Panel";
import { useAppSelector } from "@/store/hooks";
import { AdaptationLog } from "./AdaptationLog";
import { DataControls } from "./DataControls";
import { HabitInsights } from "./HabitInsights";
import { WeightsSection } from "./WeightsSection";
import styles from "./AdaptationPanel.module.scss";

type Section = "weights" | "log" | "habits" | "data";

/**
 * «Адаптация»: what the app learned from the user and why.
 * Four sections, one visible at a time; the choice lives in local state.
 */
export function AdaptationPanel() {
  const [section, setSection] = useState<Section>("weights");
  const logSize = useAppSelector((s) => s.adaptation.log.length);

  const sections: { id: Section; label: string }[] = [
    { id: "weights", label: "Веса" },
    { id: "log", label: `Журнал (${logSize})` },
    { id: "habits", label: "Привычки" },
    { id: "data", label: "Данные" },
  ];

  return (
    <Panel title="Адаптация" icon={<FiActivity />} testId="adaptation-panel">
      <div className={styles.sections} role="group" aria-label="Раздел адаптации">
        {sections.map((s) => (
          <Chip
            key={s.id}
            active={s.id === section}
            className={styles.chip}
            onClick={() => setSection(s.id)}
          >
            {s.label}
          </Chip>
        ))}
      </div>

      {section === "weights" && <WeightsSection />}
      {section === "log" && <AdaptationLog />}
      {section === "habits" && <HabitInsights />}
      {section === "data" && <DataControls />}
    </Panel>
  );
}
