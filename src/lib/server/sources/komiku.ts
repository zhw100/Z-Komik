import "server-only";
import { getJson, getText } from "../http";
import type { SeriesItem } from "@/lib/types";
import { Adapter, orderChapters, slugs, toStatus, toType } from "./common";

const BASE = process.env.KOMIKU_URL || "https://komiku.to";

type Term = { name: string; slug: string };
type Comic = {
  slug: string;
  title: string;
  is_premium?: boolean;
  thumbnail?: { variants?: Record<string, string> };
  status?: Term;
  type?: Term;
  genres?: Term[];
  terms?: { genre?: Term[] };
  latest_chapter?: { number: number };
  stats?: { rating_avg?: number };
  synopsis?: string;
  age_rating?: number;
};

/** Komiku memakai SvelteKit; __data.json berisi array bereferensi (format devalue). */
function unflatten(values: unknown[]): Record<string, unknown> {
  const memo = new Map<number, unknown>();
  const hydrate = (i: number): unknown => {
    if (i < 0) return undefined;
    if (memo.has(i)) return memo.get(i);
    const v = values[i];
    if (Array.isArray(v)) {
      if (typeof v[0] === "string") return v[1];
      const out: unknown[] = [];
      memo.set(i, out);
      for (const x of v) out.push(hydrate(x as number));
      return out;
    }
    if (v && typeof v === "object") {
      const out: Record<string, unknown> = {};
      memo.set(i, out);
      for (const [k, x] of Object.entries(v)) out[k] = hydrate(x as number);
      return out;
    }
    memo.set(i, v);
    return v;
  };
  return hydrate(0) as Record<string, unknown>;
}

async function pageData<T>(path: string, params: URLSearchParams | null, key: string, depth = 0): Promise<T> {
  const query = params && params.size ? `?${params}` : "";
  const text = await getText(`${BASE}${path}/__data.json${query}`);
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    const json = JSON.parse(line);
    if (json.type === "redirect" && depth < 2) {
      const next = new URL(json.location, BASE);
      return pageData<T>(next.pathname, next.searchParams, key, depth + 1);
    }
    for (const node of json.nodes ?? []) {
      if (!Array.isArray(node?.data)) continue;
      const data = unflatten(node.data);
      if (data[key] !== undefined) return data as T;
    }
  }
  throw new Error("Format Komiku tidak dikenali");
}

const item = (c: Comic): SeriesItem => ({
  source: "komiku",
  id: c.slug,
  title: c.title,
  cover: Object.values(c.thumbnail?.variants ?? {}).pop() ?? "",
  type: toType(c.type?.slug),
  status: toStatus(c.status?.slug),
  latest: c.latest_chapter?.number,
  rating: c.stats?.rating_avg ? c.stats.rating_avg * 2 : undefined,
  genres: slugs((c.genres ?? c.terms?.genre ?? []).map((g) => g.name)),
});

export const komiku: Adapter = {
  async list(q) {
    const usable = (items: Comic[]) => items.filter((c) => !c.is_premium && c.type?.slug !== "novel").map(item);
    if (q.q) {
      const p = new URLSearchParams({ q: q.q });
      if (q.page > 1) p.set("page", String(q.page));
      const data = await pageData<{ result: { items: Comic[]; total?: number } }>("/search", p, "result");
      return { items: usable(data.result.items), hasMore: q.page * 24 < (data.result.total ?? 0) };
    }
    const p = new URLSearchParams();
    if (q.type) p.set("type", q.type);
    if (q.status) p.set("status", q.status);
    // Komiku menggabungkan genre sebagai "salah satu"; penyaringan "semua genre" dilakukan setelahnya.
    if (q.genres.length) p.set("genre", q.genres.join(","));
    let path = q.sort === "popular" ? "/pustaka/popular" : "/pustaka";
    if (q.page > 1) path += `/page/${q.page}`;
    const data = await pageData<{ listing: { items: Comic[]; page: number; per_page: number; total: number } }>(
      path,
      p,
      "listing",
    );
    const l = data.listing;
    return { items: usable(l.items), hasMore: l.page * l.per_page < l.total };
  },

  async detail(id) {
    const [data, list] = await Promise.all([
      pageData<{ comic: Comic }>(`/manga/${id}`, null, "comic"),
      getJson<{ chapters: { number: number; slug: string; published_at?: string; is_premium?: boolean }[] }>(
        `${BASE}/api/comics/${id}/chapters`,
      ),
    ]);
    return {
      ...item(data.comic),
      synopsis: data.comic.synopsis ?? "",
      chapters: orderChapters(
        list.chapters
          .filter((c) => !c.is_premium)
          .map((c) => ({ id: c.slug, number: Number(c.number), date: c.published_at })),
      ),
    };
  },

  async pages(id, chapterId) {
    const data = await pageData<{ pages: { pages: { src: string }[] } }>(`/${id}-${chapterId}`, null, "pages");
    return data.pages.pages.map((p) => new URL(p.src, BASE).href);
  },
};
