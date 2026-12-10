"use client";

import { FiBookmark, FiExternalLink, FiEyeOff, FiInfo } from "react-icons/fi";
import { Button } from "@/components/ui/Button";
import {
  explainScore,
  formatScoreFormula,
  type DiversityShift,
  type ScoreBreakdown,
} from "@/lib/adaptation/news";
import { formatAge, hoursBetween } from "@/lib/date";
import { categoryLabel } from "@/lib/labels";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { newsUnsaved } from "@/store/newsSlice";
import { selectCounts } from "@/store/selectors";
import { sendNewsSignal } from "@/store/thunks";
import { toastShown } from "@/store/uiSlice";
import type { NewsItem } from "@/types";
import styles from "./NewsCard.module.scss";

interface NewsCardProps {
  item: NewsItem;
  breakdown: ScoreBreakdown;
  /** Set when the diversity rule moved this card down. */
  shift?: DiversityShift;
  rank?: number;
  saved: boolean;
}

export function NewsCard({ item, breakdown, shift, rank, saved }: NewsCardProps) {
  const dispatch = useAppDispatch();
  const counts = useAppSelector(selectCounts);
  const age = formatAge(hoursBetween(item.publishedAt, new Date()));

  const open = () => dispatch(sendNewsSignal(item, "open"));

  const toggleSave = () => {
    if (saved) {
      dispatch(newsUnsaved(item.id));
      dispatch(toastShown("Убрано из сохранённых. Веса не меняются.", "info"));
    } else {
      dispatch(sendNewsSignal(item, "save"));
    }
  };

  return (
    <article
      className={styles.card}
      data-testid="news-card"
      data-news-id={item.id}
      data-category={item.category}
      data-source={item.source}
    >
      <div className={styles.meta}>
        {rank !== undefined && (
          <span className={styles.rank} title="Место в ленте: по score, с правилом разнообразия">
            #{rank}
          </span>
        )}
        <span className={styles.category}>{categoryLabel(item.category)}</span>
        <span>{item.sourceName}</span>
        <span aria-hidden="true">·</span>
        <time dateTime={item.publishedAt}>{age}</time>
      </div>

      <h3 className={styles.title}>
        <a href={item.link} target="_blank" rel="noopener noreferrer" onClick={open}>
          {item.title}
        </a>
      </h3>
      {item.summary && <p className={styles.summary}>{item.summary}</p>}

      <details className={styles.why} data-testid="why-here">
        <summary>
          <FiInfo aria-hidden="true" className={styles.whyIcon} />
          <span>
            <b>Почему здесь:</b> {explainScore(item, breakdown, counts, shift)}
          </span>
        </summary>
        <p className={styles.formula}>
          score = категория × источник × свежесть + слова = {formatScoreFormula(breakdown)}
        </p>
      </details>

      <div className={styles.actions}>
        <a
          className={styles.openLink}
          href={item.link}
          target="_blank"
          rel="noopener noreferrer"
          onClick={open}
        >
          <FiExternalLink aria-hidden="true" />
          Открыть
        </a>
        <Button
          size="sm"
          variant={saved ? "primary" : "secondary"}
          icon={<FiBookmark />}
          aria-pressed={saved}
          onClick={toggleSave}
        >
          {saved ? "Сохранено" : "Сохранить"}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          icon={<FiEyeOff />}
          onClick={() => dispatch(sendNewsSignal(item, "dismiss"))}
        >
          Не интересно
        </Button>
      </div>
    </article>
  );
}
