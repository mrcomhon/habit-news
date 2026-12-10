// Keyword extraction from news titles.

import { MIN_KEYWORD_LENGTH } from "./config";

/**
 * Words that say nothing about the topic of a news item. "ё" is written as "е".
 * Only words of MIN_KEYWORD_LENGTH letters and longer matter: shorter ones are
 * dropped anyway, so they are not listed.
 */
const STOP_WORDS = new Set([
  // Russian function words: pronouns, conjunctions, particles, adverbs.
  "этот", "этого", "этой", "этом", "этих", "этим", "этому", "того", "тому", "чему",
  "кого", "кому", "чего", "либо", "какой", "какая", "какое", "какие", "каких",
  "который", "которая",
  "которое", "которые", "которых", "котором", "которой", "которым", "также", "тоже",
  "только", "лишь", "даже", "если", "чтобы", "через", "после", "перед", "между",
  "около", "кроме", "вместо", "среди", "против", "более", "менее", "очень", "можно",
  "нужно", "надо", "равно", "однако", "поэтому", "именно", "почему", "зачем", "когда",
  "куда", "пока", "потом", "теперь", "сейчас", "сегодня", "вчера", "завтра", "здесь",
  "много", "мало", "почти", "вновь", "снова", "сразу", "впервые", "свой",
  "своя", "свое", "свои", "своих", "своей", "своего", "свою", "своим", "весь", "всех",
  "всего", "всем", "всеми", "себя", "него", "нему", "ними", "наши", "ваши", "такой",
  "такая", "такое", "такие", "таких", "каждый", "каждая", "каждое", "каждые",
  "другой", "другая", "другое", "другие", "других", "самый", "самая", "самое",
  "самые", "несколько", "года", "году", "годы", "время", "раза",
  // Russian verbs that only say "someone said or did something".
  "может", "могут", "будет", "будут", "были", "была", "было", "быть", "есть", "стал",
  "стала", "стало", "стали", "станет", "станут", "заявил", "заявила", "заявили",
  "заявляет", "рассказал", "рассказала", "рассказали", "сообщил", "сообщила",
  "сообщили", "сообщает", "ответил", "ответила", "ответили", "подготовил",
  "подготовила", "подготовили", "высказался", "высказалась", "высказались",
  "пожаловался", "пожаловалась", "пожаловались", "назвал", "назвала", "назвали",
  "назван", "названа", "названы", "объяснил", "объяснила", "объяснили", "отметил",
  "отметила", "отметили", "призвал", "призвала", "призвали", "признался",
  "призналась", "признались", "оценил", "оценила", "оценили", "раскрыл", "раскрыла",
  "раскрыли", "предупредил", "предупредила", "предупредили", "прокомментировал",
  "прокомментировала", "прокомментировали", "допустил", "допустила", "допустили",
  "считает", "считают", "решил", "решила", "решили", "получил", "получила",
  "получили", "начал", "начала", "начали", "помог", "помогла", "помогли", "помогает",
  "появился", "появилась", "появилось", "появились", "показал", "показала",
  "показали", "узнали", "выяснили", "объявил", "объявила", "объявили",
  // Russian numerals and generic adjectives.
  "один", "одна", "одно", "одного", "одной", "двух", "трех", "четырех", "пяти",
  "шести", "семи", "восьми", "десяти", "первый", "первая", "первое", "первые",
  "второй", "вторая", "третий", "третья", "новый", "новая", "новое", "новые", "новых",
  "лучший", "лучшая", "лучшие", "лучших", "главный", "главная", "главные", "большой",
  "большая", "большие",
  // English.
  "that", "this", "these", "those", "with", "without", "from", "into", "onto", "over",
  "under", "about", "after", "before", "between", "then", "than", "they", "them",
  "their", "there", "here", "what", "which", "whom", "whose", "when", "where", "were",
  "been", "being", "have", "having", "does", "will", "would", "could", "should",
  "might", "must", "some", "more", "most", "much", "many", "such", "just", "only",
  "also", "very", "your", "says", "said", "year", "years", "amid", "still", "even",
  "back", "like", "first", "last", "make", "made", "gets", "goes", "take", "takes",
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
