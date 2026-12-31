import "server-only";
import type { ComicStatus, ComicType, ListQuery, SeriesDetail, SeriesItem } from "@/lib/types";
import { genreSlug } from "@/lib/genres";

export type Adapter = {
  list(query: ListQuery): Promise<{ items: SeriesItem[]; hasMore: boolean }>;
  detail(id: string): Promise<SeriesDetail>;
  pages(id: string, chapterId: string): Promise<string[]>;
};

export function toType(value?: string | null): ComicType | undefined {
  const v = (value ?? "").toLowerCase();
  if (v.includes("manhwa") || v === "kr") return "manhwa";
  if (v.includes("manhua") || v === "cn") return "manhua";
  if (v.includes("manga") || v === "jp") return "manga";
}

export function toStatus(value?: string | null): ComicStatus | undefined {
  const v = (value ?? "").toLowerCase();
  if (/hiatus/.test(v)) return "hiatus";
  if (/complete|tamat|selesai|end/.test(v)) return "completed";
  if (/ongoing|on.going|berjalan|berlanjut/.test(v)) return "ongoing";
}

export const slugs = (names: (string | undefined)[]) => names.filter(Boolean).map((n) => genreSlug(n!));

export const clean = (s?: string | null) => (s ?? "").replace(/\s+/g, " ").trim();

/** Urutkan dari chapter pertama dan buang duplikat. */
export function orderChapters<T extends { id: string; number: number }>(chapters: T[]): T[] {
  const seen = new Set<string>();
  return chapters
    .filter((c) => c.id && !seen.has(c.id) && seen.add(c.id))
    .sort((a, b) => a.number - b.number);
}

export const chapterNumber = (text: string) => {
  const m = text.match(/(?:chapter|ch\.?)[\s-]*(\d+(?:[.,]\d+)?)/i) ?? text.match(/(\d+(?:\.\d+)?)/);
  return m ? Number(m[1].replace(",", ".")) : 0;
};
