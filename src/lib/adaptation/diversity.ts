// Feed diversity: without it one «Сохранить» can paint the whole top of the feed
// in one category. After sorting by score, a greedy pass re-orders the list so that
// no more than MAX_SAME_IN_ROW news of one category or one source go in a row.

import { MAX_SAME_IN_ROW } from "./config";
import type { DiversityShift, RankedNews } from "./news";

type Rule = DiversityShift["rule"];

const KEY: Record<Rule, (r: RankedNews) => string> = {
  category: (r) => r.item.category,
  source: (r) => r.item.source,
};

/**
 * Rules to try, strictest first. When nothing fits both (e.g. the feed is filtered
 * to one category), the category rule is relaxed first, then the source rule.
 */
const LEVELS: Rule[][] = [["category", "source"], ["source"], ["category"], []];

/**
 * Greedy re-ordering: at every step take the highest-scored remaining item that
 * does not make a run longer than `maxInRow`. Items that had to wait get `shift`
 * with their place by score and their final place, so «Почему здесь» can say why.
 * Pure: the input array is not changed.
 */
export function diversifyNews(ranked: RankedNews[], maxInRow = MAX_SAME_IN_ROW): RankedNews[] {
  const remaining = ranked.map((entry, index) => ({ entry, scoreRank: index + 1 }));
  const skippedBy = new Map<string, Rule>();
  const result: { entry: RankedNews; scoreRank: number }[] = [];

  /** True when the last `maxInRow` placed items all share this item's category/source. */
  const runIsFull = (rule: Rule, candidate: RankedNews) => {
    if (result.length < maxInRow) return false;
    const key = KEY[rule](candidate);
    return result.slice(-maxInRow).every((placed) => KEY[rule](placed.entry) === key);
  };

  while (remaining.length > 0) {
    let pick = 0;
    for (const rules of LEVELS) {
      const index = remaining.findIndex(({ entry }) => rules.every((r) => !runIsFull(r, entry)));
      if (index === -1) continue;
      // Everything above the pick waited because of a full run: remember which one.
      for (const { entry } of remaining.slice(0, index)) {
        const rule = rules.find((r) => runIsFull(r, entry));
        if (rule && !skippedBy.has(entry.item.id)) skippedBy.set(entry.item.id, rule);
      }
      pick = index;
      break;
    }
    result.push(remaining.splice(pick, 1)[0]);
  }

  return result.map(({ entry, scoreRank }, index) => {
    const toRank = index + 1;
    const rule = skippedBy.get(entry.item.id);
    const { item, breakdown } = entry;
    return rule && toRank > scoreRank
      ? { item, breakdown, shift: { rule, fromRank: scoreRank, toRank } }
      : { item, breakdown };
  });
}
