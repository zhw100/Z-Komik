import "server-only";
import { getJson } from "../http";
import type { ComicStatus, SeriesItem } from "@/lib/types";
import { Adapter, orderChapters, slugs, toType } from "./common";

const API = process.env.SHINIGAMI_API || "https://api.shinigami.io/v1";
const REF = "https://s1.shinigami.mx/";
const STATUS: Record<number, ComicStatus> = { 1: "ongoing", 2: "completed", 3: "hiatus" };

type Tax = { name: string }[];
type Manga = {
  manga_id: string;
  title: string;
  description?: string;
  status: number;
  country_id?: string;
  cover_portrait_url?: string;
  cover_image_url?: string;
  latest_chapter_number?: number;
  user_rate?: number;
  taxonomy?: { Genre?: Tax; Format?: Tax; Author?: Tax };
};

const api = async <T>(path: string) => {
  const res = await getJson<{ data: T; meta?: { has_next?: boolean; next_cursor?: string } }>(`${API}${path}`, REF);
  if (!res.data) throw new Error("Respons Shinigami kosong");
  return res;
};

const item = (m: Manga): SeriesItem => ({
  source: "shinigami",
  id: m.manga_id,
  title: m.title,
  cover: m.cover_portrait_url || m.cover_image_url || "",
  type: toType(m.taxonomy?.Format?.[0]?.name) ?? toType(m.country_id),
  status: STATUS[m.status],
  latest: m.latest_chapter_number,
  rating: m.user_rate || undefined,
  genres: slugs(m.taxonomy?.Genre?.map((g) => g.name) ?? []),
});

export const shinigami: Adapter = {
  async list(q) {
    const p = new URLSearchParams({
      limit: "24",
      offset: String((q.page - 1) * 24),
      page_size: "24",
      sort: q.sort === "popular" ? "bookmark" : "latest",
      sort_order: "desc",
    });
    if (q.q) p.set("q", q.q);
    if (q.type) p.set("format", q.type);
    if (q.status) p.set("status", q.status);
    if (q.genres.length) p.set("genre_include", q.genres.join(","));
    const res = await api<Manga[]>(`/manga/list?${p}`);
    return { items: res.data.map(item), hasMore: !!res.meta?.has_next };
  },

  async detail(id) {
    const loadChapters = async () => {
      const all: { chapter_id: string; chapter_number: number; release_date?: string }[] = [];
      let cursor = "";
      for (let i = 0; i < 10; i++) {
        const res = await api<typeof all>(
          `/chapter/${id}/list?limit=1000&sort_by=chapter_number&sort_order=asc${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`,
        );
        all.push(...res.data);
        cursor = res.meta?.next_cursor ?? "";
        if (!res.meta?.has_next || !cursor || !res.data.length) break;
      }
      return all;
    };
    const [detail, chapters] = await Promise.all([api<Manga>(`/manga/detail/${id}`), loadChapters()]);
    return {
      ...item(detail.data),
      id,
      synopsis: detail.data.description ?? "",
      author: detail.data.taxonomy?.Author?.map((a) => a.name).join(", "),
      chapters: orderChapters(
        chapters.map((c) => ({ id: c.chapter_id, number: c.chapter_number, date: c.release_date })),
      ),
    };
  },

  async pages(_id, chapterId) {
    const res = await api<{ base_url: string; chapter: { path: string; data: string[] } }>(`/chapter/detail/${chapterId}`);
    const { base_url, chapter } = res.data;
    return chapter.data.map((name) => `${base_url}${chapter.path}${name}`);
  },
};
