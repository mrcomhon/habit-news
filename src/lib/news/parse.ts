// RSS 2.0 and Atom → NewsItem[]. fast-xml-parser turns XML into plain objects;
// everything below only picks fields from those objects.

import { XMLParser } from "fast-xml-parser";
import type { NewsItem } from "@/types";
import { cleanText, normalizeCategory, truncateText } from "./normalize";
import type { NewsSource } from "./sources";

export const SUMMARY_MAX_LENGTH = 220;

type XmlNode = Record<string, unknown>;

// Tags that can repeat. Listing them makes a feed with one <item> still give an array.
const ARRAY_TAGS = new Set(["item", "entry", "link", "category"]);

const parser = new XMLParser({
  ignoreAttributes: false, // Atom keeps the URL in <link href="...">
  parseTagValue: false, // keep "2026" as a string, never turn text into numbers
  isArray: (tagName) => ARRAY_TAGS.has(tagName),
});

function isNode(value: unknown): value is XmlNode {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asArray(value: unknown): unknown[] {
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value : [value];
}

/** Text of a tag: a plain string, or "#text" of a tag that also has attributes. */
function textOf(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  if (Array.isArray(value)) return textOf(value[0]);
  if (isNode(value)) return textOf(value["#text"]);
  return "";
}

/** FNV-1a hash in base36: short, deterministic, good enough for ids. */
export function hashString(value: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

function findEntries(doc: unknown): XmlNode[] {
  if (!isNode(doc)) return [];
  const rss = doc.rss;
  if (isNode(rss) && isNode(rss.channel)) return asArray(rss.channel.item).filter(isNode);
  const feed = doc.feed;
  if (isNode(feed)) return asArray(feed.entry).filter(isNode);
  return [];
}

function linkOf(entry: XmlNode): string {
  const links = asArray(entry.link);
  // RSS: <link>https://…</link>
  const plain = links.find((link) => typeof link === "string" && link.trim());
  if (typeof plain === "string") return plain.trim();
  // Atom: <link rel="alternate" href="https://…"/>; a missing rel means "alternate".
  const atomLinks = links.filter(isNode).map((link) => ({
    rel: textOf(link["@_rel"]) || "alternate",
    href: textOf(link["@_href"]).trim(),
  }));
  const withHref = atomLinks.filter((link) => link.href);
  const alternate = withHref.find((link) => link.rel === "alternate") ?? withHref[0];
  if (alternate) return alternate.href;
  // Some RSS feeds put the article URL only into <guid>.
  return textOf(entry.guid).trim();
}

function dateOf(entry: XmlNode): string | null {
  const raw =
    textOf(entry.pubDate) ||
    textOf(entry.published) ||
    textOf(entry.updated) ||
    textOf(entry["dc:date"]);
  const time = Date.parse(raw.trim());
  return Number.isNaN(time) ? null : new Date(time).toISOString();
}

function categoriesOf(entry: XmlNode): string[] {
  return asArray(entry.category)
    .map((category) =>
      // Atom: <category term="sport"/>
      isNode(category) && !category["#text"] ? textOf(category["@_term"]) : textOf(category),
    )
    .map(cleanText)
    .filter(Boolean);
}

function toNewsItem(entry: XmlNode, source: NewsSource): NewsItem | null {
  const title = cleanText(textOf(entry.title));
  const link = linkOf(entry);
  const publishedAt = dateOf(entry);
  // The link becomes an href on the page, so only http(s) is allowed.
  if (!title || !/^https?:\/\//i.test(link) || !publishedAt) return null;

  const fullSummary =
    [entry.description, entry["content:encoded"], entry.summary, entry.content]
      .map((value) => cleanText(textOf(value)))
      .find(Boolean) ?? "";
  // Some feeds repeat the title as the description; showing it twice is noise.
  const summary = fullSummary === title ? "" : truncateText(fullSummary, SUMMARY_MAX_LENGTH);

  return {
    id: `${source.id}-${hashString(link)}`,
    title,
    link,
    summary,
    source: source.id,
    sourceName: source.name,
    category: normalizeCategory(categoriesOf(entry), title, source.defaultCategory),
    publishedAt,
  };
}

/** Parses an RSS 2.0 or Atom document. Items without title, link or date are skipped. */
export function parseFeed(xml: string, source: NewsSource): NewsItem[] {
  const entries = findEntries(parser.parse(xml));
  const items: NewsItem[] = [];
  for (const entry of entries) {
    const item = toNewsItem(entry, source);
    if (item) items.push(item);
  }
  return items;
}
