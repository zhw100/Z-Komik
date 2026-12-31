import "server-only";
import * as cheerio from "cheerio";
import { cached, getJson, getText } from "../http";
import type { SeriesItem } from "@/lib/types";
import { Adapter, chapterNumber, clean, orderChapters, slugs, toStatus, toType } from "./common";

const BASE = process.env.KIRYUU_URL || "https://v8.kiryuu.to";
const API = `${BASE}/wp-json/wp/v2`;

type Term = { id: number; name: string; slug: string; taxonomy: string };
type Post = {
  slug: string;
  title: { rendered: string };
  content: { rendered: string };
  meta?: { thumbnail?: string; score?: string };
  _embedded?: { "wp:featuredmedia"?: { source_url?: string }[]; "wp:term"?: Term[][] };
};

const decode = (html: string) => clean(cheerio.load(`<div>${html}</div>`)("div").text());

function item(p: Post): SeriesItem {
  const terms = p._embedded?.["wp:term"]?.flat() ?? [];
  const of = (tax: string) => terms.filter((t) => t.taxonomy === tax);
  return {
    source: "kiryuu",
    id: p.slug,
    title: decode(p.title.rendered),
    cover: p.meta?.thumbnail || p._embedded?.["wp:featuredmedia"]?.[0]?.source_url || "",
    type: toType(of("type")[0]?.slug),
    status: toStatus(of("status")[0]?.slug),
    rating: Number(p.meta?.score) || undefined,
    genres: slugs(of("genre").map((g) => g.name)),
  };
}

const termMap = (taxonomy: string) =>
  cached(`kiryuu:tax:${taxonomy}`, 86400, async () => {
    const terms = await getJson<{ id: number; slug: string }[]>(`${API}/${taxonomy}?per_page=100&_fields=id,slug`);
    return Object.fromEntries(terms.map((t) => [t.slug, t.id])) as Record<string, number>;
  });

export const kiryuu: Adapter = {
  async list(q) {
    const p = new URLSearchParams({ per_page: "24", page: String(q.page), _embed: "wp:featuredmedia,wp:term" });
    if (q.q) {
      p.set("search", q.q);
      p.set("orderby", "relevance");
    } else p.set("orderby", "modified");
    if (q.type) {
      const id = (await termMap("manga-type"))[q.type];
      if (id) p.set("manga-type", String(id));
    } else {
      const novel = (await termMap("manga-type"))["novel"];
      if (novel) p.set("manga-type_exclude", String(novel));
    }
    if (q.status) {
      const id = (await termMap("manga-status"))[q.status === "hiatus" ? "on-hiatus" : q.status];
      if (id) p.set("manga-status", String(id));
    }
    if (q.genres.length) {
      const map = await termMap("genre");
      const ids = q.genres.map((g) => map[g]).filter(Boolean);
      if (!ids.length) return { items: [], hasMore: false };
      p.set("genre", ids.join(","));
    }
    const posts = await getJson<Post[]>(`${API}/manga?${p}`);
    return { items: posts.map(item), hasMore: posts.length === 24 };
  },

  async detail(id) {
    const [posts, html] = await Promise.all([
      getJson<Post[]>(`${API}/manga?slug=${encodeURIComponent(id)}&_embed=wp:featuredmedia,wp:term`),
      getText(`${BASE}/manga/${id}/`),
    ]);
    const $ = cheerio.load(html);
    const chapters = $("#chapter-list div[data-chapter-number]")
      .toArray()
      .map((el) => {
        const href = $(el).find("a[href]").first().attr("href") ?? "";
        return {
          id: href.replace(/\/+$/, "").split("/").pop() ?? "",
          number: Number($(el).attr("data-chapter-number")) || chapterNumber(href),
          date: $(el).find("time").attr("datetime"),
        };
      })
      .filter((c) => c.id.startsWith("chapter"));
    if (!posts[0]) throw new Error("Judul tidak ditemukan di Kiryuu");
    const base = item(posts[0]);
    return {
      ...base,
      cover: base.cover || $("img.wp-post-image").first().attr("src") || "",
      synopsis: decode(posts[0].content.rendered),
      chapters: orderChapters(chapters),
      latest: chapters.length ? Math.max(...chapters.map((c) => c.number)) : undefined,
    };
  },

  async pages(id, chapterId) {
    const $ = cheerio.load(await getText(`${BASE}/manga/${id}/${chapterId}/`, `${BASE}/manga/${id}/`));
    return $("section[data-image-data] img")
      .toArray()
      .map((el) => $(el).attr("src") ?? $(el).attr("data-src") ?? "")
      .filter((src) => /^https?:/.test(src));
  },
};
