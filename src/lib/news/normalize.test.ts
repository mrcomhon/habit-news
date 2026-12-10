import { describe, expect, it } from "vitest";
import {
  cleanText,
  decodeEntities,
  guessCategory,
  normalizeCategory,
  truncateText,
} from "./normalize";

describe("normalizeCategory", () => {
  it("prefers the raw RSS category over the title", () => {
    expect(normalizeCategory(["Футбол"], "Нейросеть предсказала исход", "tech")).toBe("sport");
    expect(normalizeCategory(["Политика"], "Рынок нефти вырос", "business")).toBe("world");
  });

  it("uses the title when raw categories give nothing", () => {
    expect(normalizeCategory(["Эксклюзив", "news"], "Учёные нашли новую планету", "world")).toBe(
      "science",
    );
    expect(normalizeCategory([], "Курс тенге укрепился", "world")).toBe("business");
  });

  it("falls back to the source default", () => {
    expect(normalizeCategory(["Общество"], "Что случилось вчера", "business")).toBe("business");
    expect(normalizeCategory([], "", "health")).toBe("health");
  });

  it("understands Lenta's rubric phrase", () => {
    expect(normalizeCategory(["Забота о себе"], "Как выбрать подушку", "culture")).toBe("health");
  });
});

describe("guessCategory", () => {
  it("matches word starts in any case, with ё written as е", () => {
    expect(guessCategory("ФУТБОЛИСТЫ сыграли вничью")).toBe("sport");
    expect(guessCategory("Учёные из Новосибирска")).toBe("science");
  });

  it("matches short keywords only as whole words", () => {
    expect(guessCategory("Владимир открыл кафе")).toBeNull(); // not "мир"
    expect(guessCategory("Мир ждёт решения")).toBe("world");
    expect(guessCategory("ИИ-система для юристов")).toBe("tech");
  });

  it("picks the category with more matched keywords", () => {
    expect(guessCategory("Нейросеть помогла врачам подобрать вакцину")).toBe("health");
  });

  it("does not take «искусственный интеллект» for art", () => {
    expect(guessCategory("Искусственный интеллект пишет картины")).toBe("tech");
  });
});

describe("text helpers", () => {
  it("decodes named, decimal and hex entities", () => {
    expect(decodeEntities("&laquo;Да&raquo; &#8212; &#x41;&amp;B&nbsp;!")).toBe("«Да» — A&B !");
  });

  it("leaves unknown or broken entities as they are", () => {
    expect(decodeEntities("&unknown; &constructor; &#0;")).toBe("&unknown; &constructor; &#0;");
  });

  it("cleanText removes tags and extra whitespace", () => {
    expect(cleanText("<p>Первый</p><p>второй\n\n  абзац</p>")).toBe("Первый второй абзац");
    expect(cleanText("a < b и c > d")).toBe("a < b и c > d");
  });

  it("truncateText keeps short text and cuts long text on a space", () => {
    expect(truncateText("Коротко", 20)).toBe("Коротко");
    expect(truncateText("Один два три четыре пять", 15)).toBe("Один два три…");
    expect(truncateText("Один, два, три", 11)).toBe("Один, два…");
  });
});
