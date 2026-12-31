export const SOURCES = [
  { key: "shinigami", name: "Shinigami" },
  { key: "komiku", name: "Komiku" },
  { key: "kiryuu", name: "Kiryuu" },
  { key: "komikindo", name: "KomikIndo" },
  { key: "lumos", name: "LumosKomik" },
] as const;

export type SourceKey = (typeof SOURCES)[number]["key"];
export type ComicType = "manhwa" | "manga" | "manhua";
export type ComicStatus = "ongoing" | "hiatus" | "completed";
export type SortKey = "latest" | "popular";

export type SeriesItem = {
  source: SourceKey;
  id: string;
  title: string;
  cover: string;
  coverProxy?: string;
  type?: ComicType;
  status?: ComicStatus;
  latest?: number;
  rating?: number;
  genres?: string[];
};

export type Chapter = { id: string; number: number; date?: string };

export type SeriesDetail = SeriesItem & {
  synopsis: string;
  author?: string;
  chapters: Chapter[]; // urut dari chapter pertama
};

export type ReaderPage = { src: string; proxy: string };

export type ListQuery = {
  q: string;
  type: ComicType | "";
  status: ComicStatus | "";
  genres: string[];
  sort: SortKey;
  page: number;
};

export type ListResult = { items: SeriesItem[]; hasMore: boolean; failed: SourceKey[] };

export const TYPE_LABEL: Record<ComicType, string> = { manhwa: "Manhwa", manga: "Manga", manhua: "Manhua" };
export const STATUS_LABEL: Record<ComicStatus, string> = { ongoing: "Berlanjut", hiatus: "Hiatus", completed: "Selesai" };

export const CHAPTER_RANGES = [
  { key: "1", label: "1 - 50", min: 0, max: 50 },
  { key: "2", label: "51 - 100", min: 50.01, max: 100 },
  { key: "3", label: "101 - 200", min: 100.01, max: 200 },
  { key: "4", label: "201 - 500", min: 200.01, max: 500 },
  { key: "5", label: "500+", min: 500.01, max: Infinity },
] as const;

export const sourceName = (key: string) => SOURCES.find((s) => s.key === key)?.name ?? key;
export const isSource = (key: string): key is SourceKey => SOURCES.some((s) => s.key === key);

export const seriesHref = (s: { source: string; id: string }) => `/komik/${s.source}/${encodeURIComponent(s.id)}`;
export const chapterHref = (source: string, id: string, chapterId: string) =>
  `/baca/${source}/${encodeURIComponent(id)}/${encodeURIComponent(chapterId)}`;
