// Keyword extraction from news titles.

import { MIN_KEYWORD_LENGTH } from "./config";

/** Common RU/EN words that say nothing about the topic. "ё" is written as "е". */
const STOP_WORDS = new Set([
  // Russian
  "и", "в", "во", "на", "с", "со", "к", "ко", "о", "об", "обо", "от", "до", "из", "за",
  "по", "у", "а", "но", "да", "не", "ни", "нет", "ли", "же", "бы", "то", "или", "либо",
  "что", "это", "этот", "эта", "эти", "этого", "этой", "этом", "этих", "этим", "тот",
  "так", "как", "когда", "где", "куда", "почему", "зачем", "чем", "чего", "кто", "кого",
  "кому", "какой", "какая", "какие", "каких", "который", "которая", "которое", "которые",
  "которых", "котором", "которой", "также", "тоже", "только", "уже", "еще", "даже",
  "если", "чтобы", "для", "без", "под", "над", "при", "про", "через", "после", "перед",
  "между", "около", "кроме", "вместо", "среди", "против", "более", "менее", "очень",
  "может", "могут", "можно", "нужно", "надо", "будет", "будут", "был", "была", "было",
  "были", "быть", "есть", "стал", "стала", "стало", "стали", "станет", "свой", "своя",
  "свое", "свои", "своих", "своей", "своего", "свою", "весь", "вся", "все", "всех",
  "всего", "всем", "себя", "него", "нему", "них", "ним", "она", "они", "оно", "его",
  "ее", "их", "мы", "вы", "наш", "ваш", "один", "одна", "одно", "такой", "такая",
  "такие", "таких", "того", "тем", "том", "той", "пока", "потом", "теперь", "сейчас",
  "сегодня", "вчера", "завтра", "здесь", "там", "тут", "вот", "много", "мало", "почти",
  "новый", "новая", "новое", "новые", "новых", "заявил", "заявила", "заявили",
  "рассказал", "рассказали", "сообщил", "сообщили", "года", "году", "лет",
  // English
  "the", "a", "an", "and", "or", "but", "if", "then", "than", "that", "this", "these",
  "those", "with", "without", "from", "into", "onto", "over", "under", "about", "after",
  "before", "between", "for", "of", "on", "in", "at", "by", "to", "as", "is", "are",
  "was", "were", "be", "been", "being", "has", "have", "had", "having", "do", "does",
  "did", "will", "would", "can", "could", "should", "may", "might", "must", "not", "no",
  "it", "its", "he", "she", "they", "them", "their", "there", "here", "what", "which",
  "who", "whom", "whose", "when", "where", "why", "how", "all", "any", "some", "more",
  "most", "much", "many", "such", "just", "only", "also", "very", "new", "now", "out",
  "you", "your", "our", "we", "his", "her", "him", "says", "said", "year", "years",
  "amid", "via", "still", "even", "back", "like", "first", "last",
]);

/**
 * Tokenizes a title: lower case, letters and digits only (Cyrillic and Latin),
 * RU/EN stop words removed, words shorter than MIN_KEYWORD_LENGTH dropped,
 * duplicates removed, original order kept. Returns at most `limit` words.
 */
export function extractKeywords(title: string, limit?: number): string[] {
  const max = limit ?? Infinity;
  const tokens = title.toLowerCase().replace(/ё/g, "е").match(/[a-zа-я0-9]+/g) ?? [];
  const result: string[] = [];
  for (const token of tokens) {
    if (result.length >= max) break;
    if (token.length < MIN_KEYWORD_LENGTH) continue;
    if (STOP_WORDS.has(token)) continue;
    // Pure numbers ("2026", "1000") are not topics.
    if (/^\d+$/.test(token)) continue;
    if (result.includes(token)) continue;
    result.push(token);
  }
  return result;
}
