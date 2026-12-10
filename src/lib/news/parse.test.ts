import { describe, expect, it } from "vitest";
import { hashString, parseFeed, SUMMARY_MAX_LENGTH } from "./parse";
import type { NewsSource } from "./sources";

const source: NewsSource = {
  id: "test",
  name: "Тест",
  url: "https://example.com/rss",
  defaultCategory: "world",
};

const longText = "Очень длинное описание новости, ".repeat(20);

const RSS = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>Тестовая лента</title>
    <link>https://example.com/</link>
    <item>
      <title><![CDATA[Сборная &laquo;вышла&raquo; в финал]]></title>
      <link>https://example.com/news/1</link>
      <description><![CDATA[<p>Матч <b>закончился</b>&nbsp;со счётом 2:1 &#8212; гол на&#160;90-й минуте.</p><img src="x.jpg"/>]]></description>
      <category>Футбол</category>
      <pubDate>Thu, 10 Dec 2026 18:25:05 +0300</pubDate>
    </item>
    <item>
      <title>Новость без даты</title>
      <link>https://example.com/news/2</link>
      <description>Эта новость должна быть пропущена</description>
    </item>
    <item>
      <title>Учёные &amp; инженеры запустили &#x00AB;телескоп&#x00BB;</title>
      <link>https://example.com/news/3</link>
      <description>&lt;p&gt;${longText}&lt;/p&gt;</description>
      <dc:date>2026-12-10T12:00:00Z</dc:date>
    </item>
    <item>
      <title>Опасная ссылка</title>
      <link>javascript:alert(1)</link>
      <pubDate>Thu, 10 Dec 2026 10:00:00 GMT</pubDate>
    </item>
    <item>
      <link>https://example.com/news/no-title</link>
      <pubDate>Thu, 10 Dec 2026 10:00:00 GMT</pubDate>
    </item>
  </channel>
</rss>`;

const ATOM = `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>Atom лента</title>
  <entry>
    <title type="html">Новый &lt;em&gt;смартфон&lt;/em&gt; представлен</title>
    <link rel="self" href="https://example.com/atom/1.xml"/>
    <link rel="alternate" href="https://example.com/atom/1"/>
    <published>2026-12-09T08:00:00Z</published>
    <summary type="html">&lt;p&gt;Краткое описание&lt;/p&gt;</summary>
    <category term="tech"/>
  </entry>
  <entry>
    <title>Вторая запись</title>
    <link href="https://example.com/atom/2"/>
    <updated>2026-12-09T09:30:00+05:00</updated>
    <content type="html">Только content</content>
  </entry>
</feed>`;

const SINGLE_ITEM_RSS = `<rss version="2.0"><channel><title>Одна</title>
  <item>
    <title>Единственная новость</title>
    <link>https://example.com/only</link>
    <pubDate>Wed, 09 Dec 2026 11:53:48 +0500</pubDate>
  </item>
</channel></rss>`;

describe("parseFeed: RSS 2.0", () => {
  const items = parseFeed(RSS, source);

  it("skips items without date, title or a http(s) link", () => {
    expect(items.map((item) => item.link)).toEqual([
      "https://example.com/news/1",
      "https://example.com/news/3",
    ]);
  });

  it("reads CDATA, strips HTML and decodes entities", () => {
    const [first] = items;
    expect(first.title).toBe("Сборная «вышла» в финал");
    expect(first.summary).toBe("Матч закончился со счётом 2:1 — гол на 90-й минуте.");
  });

  it("decodes numeric hex entities and &amp; in the title", () => {
    expect(items[1].title).toBe("Учёные & инженеры запустили «телескоп»");
  });

  it("cuts a long summary on a word boundary with an ellipsis", () => {
    const { summary } = items[1];
    expect(summary.endsWith("…")).toBe(true);
    expect(summary.length).toBeLessThanOrEqual(SUMMARY_MAX_LENGTH + 1);
    expect(summary).not.toContain("<p>");
    expect(longText.startsWith(summary.slice(0, -1))).toBe(true);
  });

  it("converts pubDate and dc:date to ISO", () => {
    expect(items[0].publishedAt).toBe("2026-12-10T15:25:05.000Z");
    expect(items[1].publishedAt).toBe("2026-12-10T12:00:00.000Z");
  });

  it("fills source fields and a stable id from the link", () => {
    expect(items[0]).toMatchObject({
      id: `test-${hashString("https://example.com/news/1")}`,
      source: "test",
      sourceName: "Тест",
    });
    expect(parseFeed(RSS, source)[0].id).toBe(items[0].id);
  });

  it("uses the raw category first, then the title, then the default", () => {
    expect(items[0].category).toBe("sport"); // <category>Футбол</category>
    expect(items[1].category).toBe("science"); // "Учёные … телескоп" in the title
  });
});

describe("parseFeed: Atom", () => {
  const items = parseFeed(ATOM, source);

  it("reads entries with the alternate link href", () => {
    expect(items).toHaveLength(2);
    expect(items[0].link).toBe("https://example.com/atom/1");
    expect(items[1].link).toBe("https://example.com/atom/2");
  });

  it("reads title, summary, content, published and updated", () => {
    expect(items[0].title).toBe("Новый смартфон представлен");
    expect(items[0].summary).toBe("Краткое описание");
    expect(items[0].publishedAt).toBe("2026-12-09T08:00:00.000Z");
    expect(items[1].summary).toBe("Только content");
    expect(items[1].publishedAt).toBe("2026-12-09T04:30:00.000Z");
  });

  it("takes the category from the term attribute", () => {
    expect(items[0].category).toBe("tech");
    expect(items[1].category).toBe("world"); // nothing matched → source default
  });
});

describe("parseFeed: edge cases", () => {
  it("handles a feed with a single item", () => {
    const items = parseFeed(SINGLE_ITEM_RSS, source);
    expect(items).toHaveLength(1);
    expect(items[0].title).toBe("Единственная новость");
    expect(items[0].summary).toBe("");
  });

  it("returns an empty list for a document that is not a feed", () => {
    expect(parseFeed("<html><body>Not found</body></html>", source)).toEqual([]);
    expect(parseFeed("", source)).toEqual([]);
  });

  it("drops a summary that only repeats the title", () => {
    const xml = SINGLE_ITEM_RSS.replace(
      "Единственная новость</title>",
      "Единственная новость</title><description>Единственная новость</description>",
    );
    expect(parseFeed(xml, source)[0].summary).toBe("");
  });
});

describe("hashString", () => {
  it("is deterministic and differs for different input", () => {
    expect(hashString("https://a.ru/1")).toBe(hashString("https://a.ru/1"));
    expect(hashString("https://a.ru/1")).not.toBe(hashString("https://a.ru/2"));
    expect(hashString("abc")).toMatch(/^[0-9a-z]+$/);
  });
});
