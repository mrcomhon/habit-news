import { describe, expect, it } from "vitest";
import { extractKeywords } from "./keywords";

describe("extractKeywords", () => {
  it("lower-cases Cyrillic words and keeps their order", () => {
    expect(extractKeywords("Нейросеть научилась писать стихи")).toEqual([
      "нейросеть",
      "научилась",
      "писать",
      "стихи",
    ]);
  });

  it("drops RU and EN stop words", () => {
    expect(extractKeywords("Почему рынок падает после праздников")).toEqual([
      "рынок",
      "падает",
      "праздников",
    ]);
    expect(extractKeywords("What happened with Apple after this event")).toEqual([
      "happened",
      "apple",
      "event",
    ]);
  });

  it("drops words shorter than four letters", () => {
    expect(extractKeywords("ИИ и код: как ЦБ видит рубль")).toEqual(["видит", "рубль"]);
  });

  it("strips punctuation and splits hyphenated words", () => {
    expect(extractKeywords("«Яндекс», Google и OpenAI: новые ИИ-модели!")).toEqual([
      "яндекс",
      "google",
      "openai",
      "модели",
    ]);
  });

  it("removes duplicates in any case", () => {
    expect(extractKeywords("Рынок, рынок и ещё раз РЫНОК")).toEqual(["рынок"]);
  });

  it("treats ё as е", () => {
    expect(extractKeywords("Ёлка и елка")).toEqual(["елка"]);
  });

  it("keeps words with digits but drops pure numbers", () => {
    expect(extractKeywords("iPhone 17 и Galaxy S26 в 2026 году")).toEqual(["iphone", "galaxy"]);
    expect(extractKeywords("Процессор m5pro вышел")).toEqual(["процессор", "m5pro", "вышел"]);
  });

  it("respects the limit", () => {
    const title = "Нейросеть научилась писать стихи лучше поэтов";
    expect(extractKeywords(title, 3)).toEqual(["нейросеть", "научилась", "писать"]);
    expect(extractKeywords(title, 0)).toEqual([]);
  });

  it("drops news verbs and filler words", () => {
    expect(extractKeywords("Минфин подготовил законопроект о налогах")).toEqual([
      "минфин",
      "законопроект",
      "налогах",
    ]);
    expect(extractKeywords("Тренер высказался о матче и пожаловался на судейство")).toEqual([
      "тренер",
      "матче",
      "судейство",
    ]);
    expect(extractKeywords("Цены будут равно расти, заявил аналитик")).toEqual([
      "цены",
      "расти",
      "аналитик",
    ]);
    const filler = [
      "заявил", "рассказал", "ответил", "подготовил", "высказался", "пожаловался",
      "назвали", "равно", "также", "может", "будет", "однако", "несколько", "лучших",
    ];
    expect(extractKeywords(filler.join(" "))).toEqual([]);
  });

  it("returns an empty list for a title without keywords", () => {
    expect(extractKeywords("")).toEqual([]);
    expect(extractKeywords("И вот что это?")).toEqual([]);
  });
});
