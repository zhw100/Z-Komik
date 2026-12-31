import "server-only";
import * as cheerio from "cheerio";
import { getText } from "../http";
import type { SeriesItem } from "@/lib/types";
import { Adapter, chapterNumber, clean, orderChapters, slugs, toStatus, toType } from "./common";

const BASE = process.env.KOMIKINDO_URL || "https://s1.komikindo.ceo";

const lastSegment = (href: string) => href.split("?")[0].replace(/\/+$/, "").split("/").pop() ?? "";
const bare = (title: string) => clean(title).replace(/^(komik|manga|manhwa|manhua)\s+/i, "");

export const komikindo: Adapter = {
  async list(q) {
    // Sumber ini tidak punya filter Hiatus.
    if (q.status === "hiatus") return { items: [], hasMore: false };
    const p = new URLSearchParams();
    p.set("title", q.q);
    p.set("status", q.status === "ongoing" ? "Ongoing" : q.status === "completed" ? "Completed" : "");
    p.set("type", q.type ? q.type[0].toUpperCase() + q.type.slice(1) : "");
    p.set("order", q.q ? "" : q.sort === "popular" ? "popular" : "update");
    for (const g of q.genres) p.append("genre[]", g);
    const path = q.page > 1 ? `/daftar-manga/page/${q.page}/` : "/daftar-manga/";
    const $ = cheerio.load(await getText(`${BASE}${path}?${p}`));
    const items: SeriesItem[] = $("article.k3-card")
      .toArray()
      .map((el) => {
        const card = $(el);
        const link = card.find('a[href*="/komik/"]').first();
        const latest = card.find(".k3-ch").first().text();
        const img = card.find("img").first();
        return {
          source: "komikindo" as const,
          id: lastSegment(link.attr("href") ?? ""),
          title: bare(img.attr("alt") || link.attr("title") || card.find("h3").text()),
          cover: img.attr("src") ?? "",
          type: toType(card.attr("data-kind")),
          status: q.status || toStatus(card.find(".k3-kind").text().split("·")[0]),
          latest: latest ? chapterNumber(latest) : undefined,
        };
      })
      .filter((i) => i.id && i.title);
    const hasMore = $(`a[href*="/daftar-manga/page/${q.page + 1}/"]`).length > 0 || items.length >= 30;
    return { items, hasMore };
  },

  async detail(id) {
    const $ = cheerio.load(await getText(`${BASE}/komik/${id}/`));
    const info = (label: string) =>
      $("span > b")
        .filter((_, b) => clean($(b).text()).startsWith(label))
        .first()
        .parent()
        .clone()
        .children("b")
        .remove()
        .end()
        .text();
    const chapters = $("#chapter_list .lchx a")
      .toArray()
      .map((el) => {
        const href = $(el).attr("href") ?? "";
        return { id: lastSegment(href), number: chapterNumber(clean($(el).text()) || href) };
      });
    const title = bare($("h1.entry-title").first().text());
    if (!title) throw new Error("Judul tidak ditemukan di KomikIndo");
    const synopsis =
      clean($('[itemprop="description"]').first().text()) ||
      clean($(".entry-content-single, .entry-content").first().text()) ||
      $('meta[name="description"]').attr("content") ||
      "";
    const ordered = orderChapters(chapters);
    return {
      source: "komikindo",
      id,
      title,
      cover: $('img[itemprop~="image"]').first().attr("src") || $('meta[property="og:image"]').attr("content") || "",
      type: toType(info("Jenis")),
      status: toStatus($(".ks-status").first().text() || info("Status")),
      author: clean(info("Pengarang")),
      genres: slugs(
        $(".ks-genres a")
          .toArray()
          .map((a) => clean($(a).text())),
      ),
      synopsis,
      chapters: ordered,
      latest: ordered.at(-1)?.number,
    };
  },

  async pages(_id, chapterId) {
    const $ = cheerio.load(await getText(`${BASE}/${chapterId}/`, `${BASE}/`));
    return $("#chimg-auh img")
      .toArray()
      .map((el) => $(el).attr("src") ?? "")
      .filter((src) => /^https?:/.test(src));
  },
};
