// Category heuristic and text cleanup for RSS items.

import type { NewsCategory } from "@/types";

// Lower case, "ё" written as "е". A keyword matches when some word of the text
// starts with it ("футбол" matches "футболист"). Short keywords (3 letters or
// fewer, like "ии" or "мир") must be a whole word, otherwise "мир" would match
// "мировой" and "Владимир". Keywords with a space are phrases.
// The order matters only for ties: the first category wins.
const CATEGORY_KEYWORDS: [NewsCategory, string[]][] = [
  [
    "sport",
    ["спорт", "футбол", "хоккей", "баскетбол", "волейбол", "теннис", "бокс",
      "биатлон", "шахмат", "марафон", "матч", "чемпион", "олимп", "турнир",
      "тренер", "фифа", "уефа", "кхл", "нхл", "нба", "ufc", "sport", "football"],
  ],
  [
    "health",
    ["здоров", "медицин", "врач", "болезн", "вакцин", "грипп", "ковид", "covid",
      "лечени", "пациент", "больниц", "поликлиник", "диет", "забота о себе", "health"],
  ],
  [
    "science",
    ["наук", "науч", "учены", "исследовател", "исследован", "космо", "планет",
      "астроном", "телескоп", "физик", "биолог", "генетик", "археолог", "палеонтолог",
      "science", "наса", "nasa"],
  ],
  [
    "tech",
    ["технолог", "гаджет", "смартфон", "искусственный интеллект", "ии", "ai", "it",
      "айти", "нейросет", "программ", "разработк", "компьютер", "процессор", "софт",
      "приложени", "интернет", "кибер", "робот", "iphone", "android", "chatgpt", "tech"],
  ],
  [
    "culture",
    ["культур", "кино", "фильм", "сериал", "музык", "музе", "театр", "книг",
      "литератур", "писател", "выставк", "концерт", "певец", "певиц", "актер",
      "актрис", "режиссер", "искусство", "искусства", "художник", "culture"],
  ],
  [
    "business",
    ["эконом", "бизнес", "рынок", "рынк", "финанс", "инвест", "банк", "нефт", "газ",
      "курс", "рубл", "доллар", "тенге", "инфляц", "налог", "кредит", "ипотек",
      "бирж", "стартап", "ввп", "business", "market"],
  ],
  [
    "world",
    ["мир", "полити", "международ", "президент", "правительств", "министр", "мид",
      "оон", "нато", "сша", "евросоюз", "санкци", "выборы", "переговор", "дипломат",
      "посол", "саммит", "войн", "world"],
  ],
];

function prepare(text: string): { text: string; words: string[] } {
  const lower = text.toLowerCase().replace(/ё/g, "е");
  const words = lower.split(/[^a-zа-я0-9]+/).filter(Boolean);
  return { text: words.join(" "), words };
}

function keywordMatches(keyword: string, prepared: { text: string; words: string[] }): boolean {
  if (keyword.includes(" ")) return prepared.text.includes(keyword);
  if (keyword.length <= 3) return prepared.words.includes(keyword);
  return prepared.words.some((word) => word.startsWith(keyword));
}

/** Category with the most matched keywords, or null when nothing matched. */
export function guessCategory(text: string): NewsCategory | null {
  const prepared = prepare(text);
  let best: NewsCategory | null = null;
  let bestScore = 0;
  for (const [category, keywords] of CATEGORY_KEYWORDS) {
    const score = keywords.filter((keyword) => keywordMatches(keyword, prepared)).length;
    if (score > bestScore) {
      best = category;
      bestScore = score;
    }
  }
  return best;
}

/**
 * Maps a feed item to one of our 7 categories: raw RSS <category> values are
 * checked first (the editor chose them), then the title, then the source default.
 */
export function normalizeCategory(
  rawCategories: string[],
  title: string,
  fallback: NewsCategory,
): NewsCategory {
  return guessCategory(rawCategories.join(" ")) ?? guessCategory(title) ?? fallback;
}

// ---------- Text cleanup ----------

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  thinsp: " ",
  ensp: " ",
  emsp: " ",
  shy: "",
  laquo: "«",
  raquo: "»",
  bdquo: "„",
  ldquo: "“",
  rdquo: "”",
  lsquo: "‘",
  rsquo: "’",
  mdash: "—",
  ndash: "–",
  minus: "−",
  hellip: "…",
  middot: "·",
  bull: "•",
  deg: "°",
  times: "×",
  copy: "©",
  reg: "®",
  trade: "™",
  euro: "€",
  numero: "№",
};

/** Decodes common named entities and numeric ones (&#171; and &#xAB;). */
export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi, (match, code: string) => {
    if (code.startsWith("#")) {
      const isHex = code[1] === "x" || code[1] === "X";
      const point = isHex ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : match;
    }
    return Object.hasOwn(NAMED_ENTITIES, code) ? NAMED_ENTITIES[code] : match;
  });
}

/** Replaces HTML tags with spaces, so "<p>a</p><p>b</p>" does not become "ab". */
export function stripTags(html: string): string {
  return html.replace(/<\/?[a-z!][^>]*>/gi, " ");
}

/** Feed text → plain text: no tags, no entities, single spaces. */
export function cleanText(raw: string): string {
  return decodeEntities(stripTags(raw)).replace(/\s+/g, " ").trim();
}

/** Cuts text to about maxLength characters on a word boundary and adds "…". */
export function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  const cut = text.slice(0, maxLength);
  const lastSpace = cut.lastIndexOf(" ");
  // A very long first word is cut as is instead of leaving almost nothing.
  const base = lastSpace > maxLength / 2 ? cut.slice(0, lastSpace) : cut;
  return base.replace(/[\s.,;:!?—–-]+$/, "") + "…";
}
