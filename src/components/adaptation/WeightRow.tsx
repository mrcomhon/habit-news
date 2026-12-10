import type { SignalCounts } from "@/types";
import { toneOf } from "./helpers";
import shared from "./shared.module.scss";
import styles from "./WeightRow.module.scss";

/** How a weight is drawn on its bar. */
export interface BarScale {
  min: number;
  max: number;
  /** Default weight: a thin marker is drawn here. */
  neutral: number;
  /** Where the filled part starts: scale start for multipliers, the middle for keywords. */
  origin: number;
}

interface WeightRowProps {
  testId: string;
  label: string;
  value: number;
  /** Text of the value: "1.45" or "+0.10". */
  valueText: string;
  /** "×" for multipliers. */
  prefix?: string;
  scale: BarScale;
  counts?: SignalCounts;
  /** Changed by the last action. */
  highlighted: boolean;
  /** Changes with every action, so the flash animation starts again. */
  flashKey: string;
}

/** Position on the bar in percent, kept inside 0…100. */
function toPercent(value: number, scale: BarScale): number {
  const share = (value - scale.min) / (scale.max - scale.min);
  return Math.min(100, Math.max(0, share * 100));
}

/** One weight: label, value as text and a bar. The bar is only a picture, the text says it all. */
export function WeightRow({
  testId,
  label,
  value,
  valueText,
  prefix = "",
  scale,
  counts,
  highlighted,
  flashKey,
}: WeightRowProps) {
  const tone = toneOf(value, scale.neutral);
  const from = toPercent(scale.origin, scale);
  const to = toPercent(value, scale);
  const up = counts ? counts.open + counts.save : 0;
  const down = counts ? counts.dismiss : 0;
  const tally = `открыли или сохранили ${up}, скрыли ${down}`;

  return (
    <li
      className={[styles.row, highlighted && shared.changed].filter(Boolean).join(" ")}
      data-testid={testId}
    >
      {highlighted && <span key={flashKey} className={shared.flash} aria-hidden="true" />}
      <div className={styles.top}>
        <span className={styles.label}>{label}</span>
        {up + down > 0 && (
          <span className={styles.tally} title={tally}>
            <span aria-hidden="true">
              ↑{up} ↓{down}
            </span>
            <span className="visually-hidden">{tally}</span>
          </span>
        )}
        <span className={`${styles.value} ${styles[tone]}`}>
          {prefix && <span aria-hidden="true">{prefix}</span>}
          <span data-testid="weight-value">{valueText}</span>
        </span>
      </div>
      <div className={styles.track} aria-hidden="true">
        <span
          className={`${styles.fill} ${styles[`fill-${tone}`]}`}
          style={{ left: `${Math.min(from, to)}%`, width: `${Math.abs(to - from)}%` }}
        />
        <span className={styles.marker} style={{ left: `${toPercent(scale.neutral, scale)}%` }} />
      </div>
      {highlighted && <span className="visually-hidden">изменено последним действием</span>}
    </li>
  );
}
