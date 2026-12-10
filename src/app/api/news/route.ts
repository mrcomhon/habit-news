import { getNews } from "@/lib/news/getNews";

// Feeds are read on every request (through our own 15-minute cache), never at build time.
export const dynamic = "force-dynamic";

export async function GET() {
  const mode = process.env.NEWS_SOURCE === "sample" ? "sample" : "live";
  const news = await getNews({ mode });
  return Response.json(news, {
    headers: { "Cache-Control": "public, max-age=60" },
  });
}
