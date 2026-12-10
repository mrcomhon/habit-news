import {
  DECAY_DIVISOR,
  DEFAULT_WEIGHTS,
  FRESHNESS_HALF_LIFE_HOURS,
  MAX_KEYWORDS_PER_SIGNAL,
  MAX_SAME_IN_ROW,
  MIN_KEYWORD_LENGTH,
  NEWS_STEPS,
  WEIGHT_LIMITS,
} from "@/lib/adaptation/config";
import { plural } from "@/lib/format";
import type { NewsSignal, WeightKind } from "@/types";
import { formatNumber, formatSigned, SIGNAL_TAGS } from "./helpers";
import shared from "./shared.module.scss";
import styles from "./HowItWorks.module.scss";

const SIGNALS: NewsSignal[] = ["open", "save", "dismiss"];

const KINDS: { kind: WeightKind; label: string }[] = [
  { kind: "category", label: "Категория" },
  { kind: "source", label: "Источник" },
  { kind: "keyword", label: "Слово" },
];

/** «Как считается»: the formula and every parameter, read from config.ts. */
export function HowItWorks() {
  return (
    <details className={shared.details}>
      <summary>Как считается</summary>
      <div className={shared.detailsBody}>
        <p>
          <code className={shared.code}>
            score = вес категории × вес источника × свежесть + сумма весов слов
          </code>
        </p>
        <p>
          <code className={shared.code}>свежесть = 0.5^(часы / {FRESHNESS_HALF_LIFE_HOURS})</code>{" "}
          — за {FRESHNESS_HALF_LIFE_HOURS} ч новость теряет половину. Лента сортируется по score.
        </p>
        <p>
          Потом разнообразие: подряд идут не больше {MAX_SAME_IN_ROW} новостей одной категории и
          одного источника. Если следующая по score нарушает правило, выше встаёт лучшая из
          подходящих, а сдвинутая новость пишет в «Почему здесь», откуда и почему её опустили.
        </p>

        <table className={styles.table}>
          <caption className={styles.caption}>Шаг веса за одно действие</caption>
          <thead>
            <tr>
              <th scope="col">Действие</th>
              {KINDS.map((k) => (
                <th key={k.kind} scope="col">
                  {k.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {SIGNALS.map((signal) => (
              <tr key={signal}>
                <th scope="row">{SIGNAL_TAGS[signal]}</th>
                {KINDS.map((k) => (
                  <td key={k.kind}>{formatSigned(NEWS_STEPS[signal][k.kind])}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>

        <p>
          Шаг убывает:{" "}
          <code className={shared.code}>шаг × 1 / (1 + n / {DECAY_DIVISOR})</code>, n — сколько
          сигналов этот вес уже получил. После {DECAY_DIVISOR} сигналов шаг вдвое меньше, после{" "}
          {DECAY_DIVISOR * 2} — втрое.
        </p>
        <ul>
          {KINDS.map(({ kind, label }) => {
            // Keyword weights are added to the score, so they are shown with a sign.
            const format = kind === "keyword" ? formatSigned : formatNumber;
            return (
              <li key={kind}>
                {label}: от {format(WEIGHT_LIMITS[kind][0])} до {format(WEIGHT_LIMITS[kind][1])},
                по умолчанию {format(DEFAULT_WEIGHTS[kind])}
              </li>
            );
          })}
        </ul>
        <p>
          Одно действие меняет категорию, источник и до {MAX_KEYWORDS_PER_SIGNAL}{" "}
          {plural(MAX_KEYWORDS_PER_SIGNAL, ["слова", "слов", "слов"])} заголовка (от{" "}
          {MIN_KEYWORD_LENGTH} {plural(MIN_KEYWORD_LENGTH, ["буквы", "букв", "букв"])}, без
          служебных). В score идут все слова заголовка, у которых есть вес.
        </p>
      </div>
    </details>
  );
}
