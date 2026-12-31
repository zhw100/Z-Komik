import "server-only";
import * as cheerio from "cheerio";
import { getText } from "../http";
import type { SeriesItem } from "@/lib/types";
import { Adapter, chapterNumber, clean, orderChapters, slugs, toStatus, toType } from "./common";

const BASE = process.env.LUMOS_URL || "https://01.lumosgg.top";

const abs = (src?: string) => (src ? new URL(src, BASE).href : "");

export const lumos: Adapter = {
  async list(q) {
    const p = new URLSearchParams();
    if (q.q) p.set("q", q.q);
    if (q.type) p.set("type", q.type);
    if (q.status) p.set("status", q.status);
    if (q.genres.length) p.set("genre", q.genres.join(","));
    if (q.sort === "popular") p.set("sort", "popular");
    if (q.page > 1) p.set("page", String(q.page));
    const $ = cheerio.load(await getText(`${BASE}/browse${p.size ? `?${p}` : ""}`));
    const items: SeriesItem[] = $('a[href^="/comic/"] h3')
      .toArray()
      .map((h3) => {
        const link = $(h3).parent("a");
        const info = link.parent();
        const card = info.parent();
        const meta = clean(info.text());
        const count = meta.match(/(\d+)\s*chapter/i);
        return {
          source: "lumos" as const,
          id: (link.attr("href") ?? "").split("?")[0].split("/")[2] ?? "",
          title: clean($(h3).text()),
          cover: abs(card.find("img").first().attr("src")),
          type: q.type || undefined,
          status: q.status || toStatus(meta.match(/ongoing|completed|hiatus/i)?.[0]),
          latest: count ? Number(count[1]) : undefined,
        };
      })
      .filter((i) => i.id && !i.id.startsWith("honeypot"));
    return { items, hasMore: $(`a[href*="page=${q.page + 1}"]`).length > 0 };
  },

  async detail(id) {
    const $ = cheerio.load(await getText(`${BASE}/comic/${id}`));
    let ld: { name?: string; description?: string; image?: string; genre?: string[] } = {};
    $('script[type="application/ld+json"]').each((_, el) => {
      try {
        const found = [JSON.parse($(el).text())].flat().find((o) => o["@type"] === "ComicSeries");
        if (found) ld = found;
      } catch {
        // abaikan blok JSON-LD rusak
      }
    });
    const full = $("[data-sr]").first().attr("data-sr");
    const decoded = full ? clean(Buffer.from(full, "base64").toString("utf8")) : "";
    const meta = clean($("aside").first().text());
    const chapters = $(`a[href^="/read/${id}/"]`)
      .toArray()
      .map((el) => {
        const slug = ($(el).attr("href") ?? "").split("?")[0].split("/")[3] ?? "";
        return { id: slug, number: chapterNumber(slug) };
      });
    const title = ld.name || clean($("h1").first().text());
    if (!title || !chapters.length) throw new Error("Judul tidak ditemukan di LumosKomik");
    const ordered = orderChapters(chapters);
    return {
      source: "lumos",
      id,
      title,
      cover: ld.image || abs($('meta[property="og:image"]').attr("content")),
      type: toType(meta.match(/manhwa|manhua|manga/i)?.[0]),
      status: toStatus(meta.match(/ongoing|completed|hiatus/i)?.[0]),
      genres: slugs(ld.genre ?? []),
      synopsis: decoded || ld.description || "",
      chapters: ordered,
      latest: ordered.at(-1)?.number,
    };
  },

  async pages(id, chapterId) {
    const $ = cheerio.load(await getText(`${BASE}/read/${id}/${chapterId}`, `${BASE}/comic/${id}`));
    const images = $('img[alt^="Page "]')
      .toArray()
      .map((el) => abs($(el).attr("src") || $(el).attr("data-src")))
      .filter(Boolean);
    return [...new Set(images)];
  },
};
