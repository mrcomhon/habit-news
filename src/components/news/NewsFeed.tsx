"use client";

import { useEffect, useMemo, useState } from "react";
import { FiAlertTriangle, FiBookmark, FiRefreshCw, FiRss } from "react-icons/fi";
import { Button, IconButton } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/EmptyState";
import { Panel } from "@/components/ui/Panel";
import { diversifyNews } from "@/lib/adaptation/diversity";
import { rankNews } from "@/lib/adaptation/news";
import { CATEGORY_LABELS, CATEGORY_ORDER } from "@/lib/labels";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchNews } from "@/store/newsSlice";
import { selectFeed, selectRankedNews, selectSaved, selectWeights } from "@/store/selectors";
import { newsFilterSet } from "@/store/uiSlice";
import { NewsCard } from "./NewsCard";
import styles from "./NewsFeed.module.scss";

const PAGE_SIZE = 15;

export function NewsFeed() {
  const dispatch = useAppDispatch();
  const feed = useAppSelector(selectFeed);
  const ranked = useAppSelector(selectRankedNews);
  const saved = useAppSelector(selectSaved);
  const weights = useAppSelector(selectWeights);
  const filter = useAppSelector((s) => s.ui.newsFilter);
  const [limit, setLimit] = useState(PAGE_SIZE);

  useEffect(() => {
    if (feed.status === "idle") dispatch(fetchNews());
  }, [dispatch, feed.status]);

  const savedIds = useMemo(() => new Set(saved.map((n) => n.id)), [saved]);

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const { item } of ranked) counts.set(item.category, (counts.get(item.category) ?? 0) + 1);
    return counts;
  }, [ranked]);

  // Score order first, then the diversity pass on exactly what is shown,
  // so the "#" places and the shift notes match the visible list.
  const visible = useMemo(() => {
    if (filter === "saved") return rankNews(saved, weights, new Date());
    if (filter === "all") return diversifyNews(ranked);
    return diversifyNews(ranked.filter(({ item }) => item.category === filter));
  }, [filter, ranked, saved, weights]);

  const shown = visible.slice(0, limit);

  const changeFilter = (next: typeof filter) => {
    dispatch(newsFilterSet(next));
    setLimit(PAGE_SIZE);
  };

  const modeText =
    feed.mode === "live" ? "живые RSS" : feed.mode === "sample" ? "примеры" : undefined;

  return (
    <Panel
      title="Новости"
      icon={<FiRss />}
      meta={modeText}
      testId="news-panel"
      actions={
        <IconButton
          label="Обновить ленту"
          icon={<FiRefreshCw />}
          onClick={() => dispatch(fetchNews())}
          disabled={feed.status === "loading"}
        />
      }
    >
      {feed.mode === "sample" && (
        <div className={styles.banner} role="status" data-testid="sample-banner">
          <FiAlertTriangle aria-hidden="true" />
          <p>
            Показаны примеры, живые ленты недоступны.
            {feed.failedSources.length > 0 && (
              <span className={styles.bannerMuted}>
                {" "}
                Не ответили: {feed.failedSources.join(", ")}.
              </span>
            )}
          </p>
        </div>
      )}

      <div className={styles.filters} role="toolbar" aria-label="Фильтр новостей">
        <Chip active={filter === "all"} onClick={() => changeFilter("all")}>
          Все <span className={styles.count}>{ranked.length}</span>
        </Chip>
        {CATEGORY_ORDER.filter((c) => categoryCounts.has(c)).map((category) => (
          <Chip
            key={category}
            active={filter === category}
            onClick={() => changeFilter(category)}
          >
            {CATEGORY_LABELS[category]}{" "}
            <span className={styles.count}>{categoryCounts.get(category)}</span>
          </Chip>
        ))}
        <Chip active={filter === "saved"} onClick={() => changeFilter("saved")}>
          <FiBookmark aria-hidden="true" /> Сохранённые{" "}
          <span className={styles.count}>{saved.length}</span>
        </Chip>
      </div>

      {feed.status === "loading" && feed.items.length === 0 && (
        <div className={styles.loading} aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className={styles.loadingCard} />
          ))}
        </div>
      )}

      {feed.status === "error" && (
        <EmptyState
          icon={<FiAlertTriangle />}
          title="Не удалось загрузить ленту"
          text="Сервер новостей не ответил. Проверьте, что приложение запущено, и попробуйте ещё раз."
          action={<Button onClick={() => dispatch(fetchNews())}>Повторить</Button>}
        />
      )}

      {feed.status === "ready" && shown.length === 0 && (
        <EmptyState
          icon={filter === "saved" ? <FiBookmark /> : <FiRss />}
          title={filter === "saved" ? "Сохранённых пока нет" : "Здесь пусто"}
          text={
            filter === "saved"
              ? "Нажмите «Сохранить» на карточке — новость попадёт сюда, а вес её категории вырастет."
              : "Все новости этой категории скрыты. Выберите другую категорию или сбросьте адаптацию."
          }
        />
      )}

      <div className={styles.list}>
        {shown.map(({ item, breakdown, shift }, index) => (
          <NewsCard
            key={item.id}
            item={item}
            breakdown={breakdown}
            shift={shift}
            rank={filter === "saved" ? undefined : index + 1}
            saved={savedIds.has(item.id)}
          />
        ))}
      </div>

      {visible.length > shown.length && (
        <div className={styles.more}>
          <Button onClick={() => setLimit(limit + PAGE_SIZE)}>
            Показать ещё ({visible.length - shown.length})
          </Button>
        </div>
      )}
    </Panel>
  );
}
