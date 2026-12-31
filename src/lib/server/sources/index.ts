import "server-only";
import { cached, proxied } from "../http";
import { CHAPTER_RANGES, ListQuery, ListResult, ReaderPage, SeriesDetail, SeriesItem, SourceKey, SOURCES } from "@/lib/types";
import { isBlocked } from "@/lib/genres";
import type { Adapter } from "./common";
import { shinigami } from "./shinigami";
import { komiku } from "./komiku";
import { kiryuu } from "./kiryuu";
import { komikindo } from "./komikindo";
import { lumos } from "./lumos";

const adapters: Record<SourceKey, Adapter> = { shinigami, komiku, kiryuu, komikindo, lumos };

const withTimeout = <T>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<never>((_, reject) => setTimeout(() => reject(new Error("Sumber terlalu lambat")), ms))]);

const decorate = (i: SeriesItem): SeriesItem => ({ ...i, coverProxy: i.cover ? proxied(i.cover) : undefined });

function listOne(source: SourceKey, q: ListQuery) {
  const key = `list:v2:${source}:${JSON.stringify([q.q.toLowerCase(), q.type, q.status, q.genres, q.sort, q.page])}`;
  return cached(key, 600, async () => {
    const result = await adapters[source].list(q);
    if (!result.items.length && !q.q && !q.genres.length && !q.status && q.page === 1) {
      throw new Error("Daftar kosong"); // jangan simpan hasil yang tampak rusak
    }
    return result;
  });
}

const normalize = (title: string) => title.toLowerCase().replace(/[^a-z0-9]/g, "");

export function parseQuery(p: URLSearchParams) {
  const type = p.get("type") ?? "";
  const status = p.get("status") ?? "";
  const source = p.get("source") ?? "all";
  return {
    source: (SOURCES.some((s) => s.key === source) ? source : "all") as SourceKey | "all",
    chapters: (p.get("chapters") ?? "").split(",").filter((k) => CHAPTER_RANGES.some((r) => r.key === k)),
    query: {
      q: (p.get("q") ?? "").trim().slice(0, 80),
      type: (["manhwa", "manga", "manhua"].includes(type) ? type : "") as ListQuery["type"],
      status: (["ongoing", "hiatus", "completed"].includes(status) ? status : "") as ListQuery["status"],
      genres: (p.get("genres") ?? "").split(",").filter((g) => /^[a-z0-9-]{2,30}$/.test(g)).slice(0, 8).sort(),
      sort: p.get("sort") === "popular" ? "popular" : "latest",
      page: Math.min(Math.max(Number(p.get("page")) || 1, 1), 500),
    } satisfies ListQuery,
  };
}

/** Gabungkan hasil banyak sumber. Sumber yang gagal tidak membuat halaman ikut gagal. */
export async function listSeries(
  source: SourceKey | "all",
  query: ListQuery,
  chapterRanges: string[] = [],
  timeout = 9000,
): Promise<ListResult> {
  let keys: SourceKey[] = source === "all" ? SOURCES.map((s) => s.key) : [source];
  // Kiryuu tidak menyediakan urutan populer maupun jumlah chapter di daftar.
  if (source === "all" && (query.sort === "popular" || chapterRanges.length)) keys = keys.filter((k) => k !== "kiryuu");

  const ranges = CHAPTER_RANGES.filter((r) => chapterRanges.includes(r.key));
  const span = ranges.length ? 3 : 1; // ambil lebih banyak halaman saat menyaring jumlah chapter
  const failed: SourceKey[] = [];
  let hasMore = false;

  const lists = await Promise.all(
    keys.map(async (key) => {
      const pages = Array.from({ length: span }, (_, i) => (query.page - 1) * span + i + 1);
      const results = await Promise.allSettled(
        pages.map((page) => withTimeout(listOne(key, { ...query, page }), timeout)),
      );
      const ok = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
      if (!ok.length) failed.push(key);
      if (ok.at(-1)?.hasMore) hasMore = true;
      return ok
        .flatMap((r) => r.items)
        .filter(
          (i) =>
            !isBlocked(i.genres) &&
            (!query.type || !i.type || i.type === query.type) &&
            (!query.status || !i.status || i.status === query.status) &&
            (!query.genres.length || !i.genres || query.genres.every((g) => i.genres!.includes(g))) &&
            (!ranges.length || (i.latest !== undefined && ranges.some((r) => i.latest! >= r.min && i.latest! <= r.max))),
        );
    }),
  );

  const seen = new Set<string>();
  const items: SeriesItem[] = [];
  for (let i = 0; lists.some((l) => i < l.length); i++) {
    for (const list of lists) {
      const entry = list[i];
      if (!entry) continue;
      const id = source === "all" ? normalize(entry.title) || `${entry.source}:${entry.id}` : `${entry.source}:${entry.id}`;
      if (seen.has(id)) continue;
      seen.add(id);
      items.push(decorate(entry));
    }
  }
  if (query.q) {
    const needle = normalize(query.q);
    items.sort((a, b) => Number(normalize(b.title).includes(needle)) - Number(normalize(a.title).includes(needle)));
  }
  return { items, hasMore, failed };
}

export async function getSeries(source: SourceKey, id: string): Promise<SeriesDetail> {
  const detail = await cached(`series:v2:${source}:${id}`, 900, async () => {
    const d = await adapters[source].detail(id);
    if (!d.chapters.length) throw new Error("Daftar chapter kosong");
    return d;
  });
  return { ...decorate(detail), synopsis: detail.synopsis, author: detail.author, chapters: detail.chapters };
}

export async function getPages(source: SourceKey, id: string, chapterId: string): Promise<ReaderPage[]> {
  const urls = await cached(
    `pages:v1:${source}:${id}:${chapterId}`,
    1800,
    async () => {
      const pages = await adapters[source].pages(id, chapterId);
      if (!pages.length) throw new Error("Halaman chapter tidak ditemukan");
      return pages;
    },
    source === "komikindo" ? 3600 : 3 * 86400, // tautan bertanda tangan cepat kedaluwarsa
  );
  return urls.map((src) => ({ src, proxy: proxied(src) }));
}
