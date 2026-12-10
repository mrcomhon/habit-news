"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { FiDownload, FiRotateCcw, FiTrash2, FiUpload } from "react-icons/fi";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { toDateKey } from "@/lib/date";
import { formatWeight } from "@/lib/format";
import { DEFAULT_WEIGHTS } from "@/lib/adaptation/config";
import { parseImport, serializeState, STORAGE_KEY, THEME_KEY } from "@/lib/storage";
import { importState, resetAll } from "@/store/actions";
import { adaptationReset } from "@/store/adaptationSlice";
import { useAppDispatch, useAppSelector, useAppStore } from "@/store/hooks";
import { selectPersisted } from "@/store/selectors";
import { highlightsSet, toastShown } from "@/store/uiSlice";
import { describeData, downloadJson } from "./helpers";
import shared from "./shared.module.scss";
import styles from "./DataControls.module.scss";

/** «Данные»: both resets, JSON export and import, where the data lives. */
export function DataControls() {
  const dispatch = useAppDispatch();
  const store = useAppStore();
  const fileInput = useRef<HTMLInputElement>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const habits = useAppSelector((s) => s.habits.habits.length);
  const checkins = useAppSelector((s) => s.habits.checkins.length);
  const events = useAppSelector((s) => s.events.items.length);
  const saved = useAppSelector((s) => s.news.saved.length);
  const entries = useAppSelector((s) => s.adaptation.log.length);

  function handleResetAdaptation() {
    dispatch(adaptationReset());
    dispatch(highlightsSet([]));
    dispatch(
      toastShown(
        `Адаптация сброшена: веса снова ${formatWeight(DEFAULT_WEIGHTS.category)}, журнал очищен. Привычки, события и сохранённые новости на месте.`,
        "info",
      ),
    );
  }

  function handleResetAll() {
    dispatch(resetAll());
    dispatch(highlightsSet([]));
    setConfirmOpen(false);
    dispatch(
      toastShown("Все данные удалены: привычки, отметки, события, новости и адаптация.", "info"),
    );
  }

  function handleExport() {
    // Read the state at the moment of the click: no need to re-render on every change.
    const state = selectPersisted(store.getState());
    const fileName = `habit-news-${toDateKey(new Date())}.json`;
    downloadJson(fileName, serializeState(state));
    dispatch(toastShown(`Выгружено в ${fileName}: ${describeData(state)}`, "success"));
  }

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    // Clear the input so choosing the same file again fires "change" again.
    input.value = "";
    if (!file) return;

    let text: string;
    try {
      text = await file.text();
    } catch {
      dispatch(toastShown("Не удалось прочитать файл", "down"));
      return;
    }

    const result = parseImport(text);
    if (!result.ok) {
      dispatch(toastShown(`Импорт не выполнен: ${result.error}`, "down"));
      return;
    }
    dispatch(importState(result.state));
    dispatch(highlightsSet([]));
    dispatch(toastShown(`Загружено: ${describeData(result.state)}`, "success"));
  }

  return (
    <div className={shared.section}>
      <p className={shared.intro} data-testid="data-summary">
        Сейчас сохранено: привычек {habits}, отметок {checkins}, событий {events}, сохранённых
        новостей {saved}, записей журнала {entries}.
      </p>

      <div className={shared.group}>
        <h3 className={shared.subhead}>Сброс</h3>
        <div className={styles.buttons}>
          <Button icon={<FiRotateCcw />} onClick={handleResetAdaptation}>
            Сбросить адаптацию
          </Button>
          <Button variant="danger" icon={<FiTrash2 />} onClick={() => setConfirmOpen(true)}>
            Сбросить всё
          </Button>
        </div>
        <p className={shared.hint}>
          «Сбросить адаптацию» очищает веса, счётчики сигналов, журнал и отклонённые подсказки —
          лента снова сортируется только по свежести. Привычки, отметки, события и сохранённые
          новости остаются.
        </p>
        <p className={shared.hint}>«Сбросить всё» удаляет все данные, как при первом запуске.</p>
      </div>

      <div className={shared.group}>
        <h3 className={shared.subhead}>Перенос</h3>
        <div className={styles.buttons}>
          <Button icon={<FiDownload />} onClick={handleExport}>
            Экспорт JSON
          </Button>
          <Button icon={<FiUpload />} onClick={() => fileInput.current?.click()}>
            Импорт JSON
          </Button>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            className="visually-hidden"
            tabIndex={-1}
            aria-label="Файл выгрузки JSON для импорта"
            data-testid="import-input"
            onChange={handleFile}
          />
        </div>
        <p className={shared.hint}>
          Экспорт сохраняет привычки, отметки, события, новости и адаптацию в один файл. Импорт
          заменяет текущие данные содержимым файла.
        </p>
      </div>

      <div className={styles.info}>
        <h3 className={shared.subhead}>Где хранятся данные</h3>
        <p>
          Только в этом браузере: <code className={shared.code}>localStorage</code>, ключ{" "}
          <code className={shared.code}>{STORAGE_KEY}</code> (тема —{" "}
          <code className={shared.code}>{THEME_KEY}</code>). На сервер они не отправляются.
        </p>
        <p>
          Удалить вручную: DevTools → Application → Local Storage → адрес сайта → ключ{" "}
          <code className={shared.code}>{STORAGE_KEY}</code> → Delete.
        </p>
      </div>

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Удалить все данные?"
        subtitle="Отменить это нельзя"
        footer={
          <>
            <Button onClick={() => setConfirmOpen(false)}>Отмена</Button>
            <Button variant="danger" icon={<FiTrash2 />} onClick={handleResetAll}>
              Да, удалить всё
            </Button>
          </>
        }
      >
        <p className={styles.modalText}>
          Будут удалены привычки ({habits}), отметки ({checkins}), события ({events}), сохранённые
          и скрытые новости, веса и журнал адаптации ({entries}).
        </p>
        <p className={styles.modalText}>Чтобы сохранить копию, сначала сделайте «Экспорт JSON».</p>
      </Modal>
    </div>
  );
}
