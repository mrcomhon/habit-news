"use client";

import { useMemo } from "react";
import { DEFAULT_WEIGHTS, WEIGHT_LIMITS } from "@/lib/adaptation/config";
import { getWeight } from "@/lib/adaptation/news";
import { formatWeight } from "@/lib/format";
import { CATEGORY_LABELS, CATEGORY_ORDER } from "@/lib/labels";
import { useAppSelector } from "@/store/hooks";
import { selectCounts, selectFeed, selectSaved, selectWeights } from "@/store/selectors";
import type { NewsItem } from "@/types";
import { formatSigned, isHighlighted } from "./helpers";
import { HowItWorks } from "./HowItWorks";
import { WeightRow, type BarScale } from "./WeightRow";
import shared from "./shared.module.scss";

/** How many keywords the list shows. */
const KEYWORD_LIMIT = 12;

// Multipliers are drawn from 0 to the upper limit, keywords around zero.
const CATEGORY_SCALE: BarScale = {
  min: 0,
  max: WEIGHT_LIMITS.category[1],
  neutral: DEFAULT_WEIGHTS.category,
  origin: 0,
};
const SOURCE_SCALE: BarScale = {
  min: 0,
  max: WEIGHT_LIMITS.source[1],
  neutral: DEFAULT_WEIGHTS.source,
  origin: 0,
};
const KEYWORD_SCALE: BarScale = {
  min: WEIGHT_LIMITS.keyword[0],
  max: WEIGHT_LIMITS.keyword[1],
  neutral: DEFAULT_WEIGHTS.keyword,
  origin: DEFAULT_WEIGHTS.keyword,
};

/**
 * Sources of the current feed plus every source with a stored weight.
 * Names come from the feed and saved news; an unknown source shows its id.
 */
function listSources(
  feed: NewsItem[],
  saved: NewsItem[],
  weighted: string[],
): { key: string; label: string }[] {
  const names = new Map<string, string>();
  for (const item of [...saved, ...feed]) names.set(item.source, item.sourceName);
  const keys = new Set([...feed.map((item) => item.source), ...weighted]);
  return [...keys].map((key) => ({ key, label: names.get(key) ?? key }));
}

/** «Веса»: every weight the feed is sorted by, with what changed last. */
export function WeightsSection() {
  const weights = useAppSelector(selectWeights);
  const counts = useAppSelector(selectCounts);
  const feed = useAppSelector(selectFeed);
  const saved = useAppSelector(selectSaved);
  const highlights = useAppSelector((s) => s.ui.highlights);
  // A new log entry means a new action: the flash of changed rows starts again.
  const flashKey = useAppSelector((s) => s.adaptation.log[0]?.time ?? "");

  const sources = useMemo(() => {
    const list = listSources(feed.items, saved, Object.keys(weights.source));
    return list
      .map((s) => ({ ...s, value: getWeight(weights, "source", s.key) }))
      .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label, "ru"));
  }, [feed.items, saved, weights]);

  const keywords = Object.entries(weights.keyword)
    .filter(([, value]) => value !== 0)
    .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  // The strongest words, plus the ones the last action changed, even if they are weak.
  const shownKeywords = keywords.filter(
    ([word], index) => index < KEYWORD_LIMIT || isHighlighted(highlights, `keyword:${word}`),
  );

  return (
    <div className={shared.section}>
      <p className={shared.intro}>
        Лента сортируется по этим весам. «Открыть», «Сохранить» и «Не интересно» сдвигают их —
        последнее изменение подсвечено.
      </p>

      <div className={shared.group}>
        <h3 className={shared.subhead}>Категории</h3>
        <p className={shared.hint}>
          Черта — {formatWeight(DEFAULT_WEIGHTS.category)}, нейтрально. Выше — тема поднимается в ленте, ниже — опускается. ↑ открыли
          или сохранили, ↓ скрыли.
        </p>
        <ul className={shared.list} aria-label="Веса категорий">
          {CATEGORY_ORDER.map((key) => {
            const value = getWeight(weights, "category", key);
            return (
              <WeightRow
                key={key}
                testId={`weight-category-${key}`}
                label={CATEGORY_LABELS[key]}
                value={value}
                valueText={formatWeight(value)}
                prefix="×"
                scale={CATEGORY_SCALE}
                counts={counts.category[key]}
                highlighted={isHighlighted(highlights, `category:${key}`)}
                flashKey={flashKey}
              />
            );
          })}
        </ul>
      </div>

      <div className={shared.group}>
        <h3 className={shared.subhead}>Источники</h3>
        {sources.length === 0 ? (
          <p className={shared.hint}>Источники появятся, когда загрузится лента.</p>
        ) : (
          <ul className={shared.list} aria-label="Веса источников">
            {sources.map((s) => (
              <WeightRow
                key={s.key}
                testId={`weight-source-${s.key}`}
                label={s.label}
                value={s.value}
                valueText={formatWeight(s.value)}
                prefix="×"
                scale={SOURCE_SCALE}
                counts={counts.source[s.key]}
                highlighted={isHighlighted(highlights, `source:${s.key}`)}
                flashKey={flashKey}
              />
            ))}
          </ul>
        )}
      </div>

      <div className={shared.group}>
        <h3 className={shared.subhead}>Слова из заголовков</h3>
        {shownKeywords.length === 0 ? (
          <p className={shared.hint}>Слова появятся после первых действий с новостями</p>
        ) : (
          <>
            <p className={shared.hint}>
              Прибавляются к score новости, в заголовке которой есть слово.
            </p>
            <ul className={shared.list} aria-label="Веса слов">
              {shownKeywords.map(([word, value]) => (
                <WeightRow
                  key={word}
                  testId={`weight-keyword-${word}`}
                  label={`«${word}»`}
                  value={value}
                  valueText={formatSigned(value)}
                  scale={KEYWORD_SCALE}
                  counts={counts.keyword[word]}
                  highlighted={isHighlighted(highlights, `keyword:${word}`)}
                  flashKey={flashKey}
                />
              ))}
            </ul>
            {keywords.length > shownKeywords.length && (
              <p className={shared.hint}>
                Показано {shownKeywords.length} из {keywords.length}: самые сильные и только что
                изменённые.
              </p>
            )}
          </>
        )}
      </div>

      <HowItWorks />
    </div>
  );
}
