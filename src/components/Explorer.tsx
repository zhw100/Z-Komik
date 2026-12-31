"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { GENRES } from "@/lib/genres";
import { CHAPTER_RANGES, ListResult, SeriesItem, sourceName, SOURCES, STATUS_LABEL, TYPE_LABEL } from "@/lib/types";
import { Icon } from "./Icons";
import { GRID, GridSkeleton, SeriesCard } from "./SeriesCard";

export type Filters = {
  q: string;
  source: string;
  type: string;
  status: string;
  sort: string;
  genres: string[];
  chapters: string[];
};

type Snapshot = { items: SeriesItem[]; page: number; hasMore: boolean; failed: ListResult["failed"] };
const remembered = new Map<string, Snapshot>();

function toParams(f: Filters) {
  const p = new URLSearchParams();
  if (f.q) p.set("q", f.q);
  if (f.source !== "all") p.set("source", f.source);
  if (f.type) p.set("type", f.type);
  if (f.status) p.set("status", f.status);
  if (f.sort !== "latest") p.set("sort", f.sort);
  if (f.genres.length) p.set("genres", f.genres.join(","));
  if (f.chapters.length) p.set("chapters", f.chapters.join(","));
  return p.toString();
}

const toggle = (list: string[], value: string) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="title mb-1.5 text-sm text-sky-300">{label}</p>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}

export function Explorer({ initial, fixedType = false }: { initial: Filters; fixedType?: boolean }) {
  const [filters, setFilters] = useState(initial);
  const [text, setText] = useState(initial.q);
  const [open, setOpen] = useState(!fixedType && (initial.genres.length > 0 || initial.chapters.length > 0));
  const query = toParams(filters);
  const [data, setData] = useState<Snapshot | null>(() => remembered.get(query) ?? null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const controller = useRef<AbortController | null>(null);

  const set = (change: Partial<Filters>) => setFilters((f) => ({ ...f, ...change }));

  const load = useCallback(
    async (page: number, previous: Snapshot | null) => {
      controller.current?.abort();
      const current = new AbortController();
      controller.current = current;
      setLoading(true);
      setError(false);
      try {
        const p = new URLSearchParams(query);
        p.set("page", String(page));
        const res = await fetch(`/api/list?${p}`, { signal: current.signal });
        if (!res.ok) throw new Error();
        const result: ListResult = await res.json();
        const seen = new Set(previous?.items.map((i) => `${i.source}/${i.id}`));
        const items = [...(previous?.items ?? []), ...result.items.filter((i) => !seen.has(`${i.source}/${i.id}`))];
        const next = { items, page, hasMore: result.hasMore, failed: result.failed };
        if (!result.failed.length) remembered.set(query, next);
        setData(next);
        setLoading(false);
      } catch {
        if (current.signal.aborted) return;
        setError(true);
        setLoading(false);
      }
    },
    [query],
  );

  useEffect(() => {
    if (!fixedType) window.history.replaceState(null, "", `/jelajah${query ? `?${query}` : ""}`);
    const saved = remembered.get(query);
    if (saved) {
      controller.current?.abort();
      setData(saved);
      setLoading(false);
      setError(false);
    } else {
      setData(null);
      void load(1, null);
    }
  }, [query, load, fixedType]);

  const advanced = filters.genres.length + filters.chapters.length;

  return (
    <div className="space-y-4">
      <div className="panel space-y-3 p-3 sm:p-4">
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            set({ q: text.trim() });
          }}
        >
          <input
            className="input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Cari judul Manhwa, Manga, Manhua..."
            aria-label="Cari judul"
            enterKeyHint="search"
          />
          <button className="btn btn-primary" aria-label="Cari">
            <Icon name="search" />
          </button>
        </form>

        <Group label="Sumber">
          {[{ key: "all", name: "Semua Sumber" }, ...SOURCES].map((s) => (
            <button key={s.key} className="chip" aria-pressed={filters.source === s.key} onClick={() => set({ source: s.key })}>
              {s.name}
            </button>
          ))}
        </Group>

        <div className="grid grid-cols-3 gap-2">
          {!fixedType && (
            <select className="input text-sm" value={filters.type} onChange={(e) => set({ type: e.target.value })} aria-label="Tipe">
              <option value="">Semua Tipe</option>
              {Object.entries(TYPE_LABEL).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          )}
          <select className="input text-sm" value={filters.status} onChange={(e) => set({ status: e.target.value })} aria-label="Status">
            <option value="">Semua Status</option>
            {Object.entries(STATUS_LABEL).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
          <select className="input text-sm" value={filters.sort} onChange={(e) => set({ sort: e.target.value })} aria-label="Urutan">
            <option value="latest">Terbaru</option>
            <option value="popular">Terpopuler</option>
          </select>
        </div>

        <button className="btn w-full" onClick={() => setOpen(!open)} aria-expanded={open}>
          <Icon name="filter" className="size-4" />
          Genre &amp; Jumlah Chapter {advanced > 0 && `(${advanced} dipilih)`}
        </button>

        {open && (
          <div className="space-y-3">
            <Group label="Jumlah Chapter (boleh lebih dari satu)">
              {CHAPTER_RANGES.map((r) => (
                <button
                  key={r.key}
                  className="chip"
                  aria-pressed={filters.chapters.includes(r.key)}
                  onClick={() => set({ chapters: toggle(filters.chapters, r.key) })}
                >
                  {r.label}
                </button>
              ))}
            </Group>
            <Group label="Genre (boleh lebih dari satu, maksimal 8)">
              {GENRES.map((g) => (
                <button
                  key={g.slug}
                  className="chip"
                  aria-pressed={filters.genres.includes(g.slug)}
                  onClick={() => filters.genres.length < 8 || filters.genres.includes(g.slug) ? set({ genres: toggle(filters.genres, g.slug).sort() }) : undefined}
                >
                  {g.name}
                </button>
              ))}
            </Group>
            {advanced > 0 && (
              <button className="btn" onClick={() => set({ genres: [], chapters: [] })}>
                <Icon name="close" className="size-4" /> Reset pilihan
              </button>
            )}
          </div>
        )}
      </div>

      {!!data?.failed.length && (
        <p className="border border-amber-500/40 bg-amber-950/40 px-3 py-2 text-xs text-amber-200">
          Sedang tidak merespons: {data.failed.map(sourceName).join(", ")}. Hasil dari sumber lain tetap ditampilkan.
        </p>
      )}

      {data && data.items.length > 0 && (
        <div className={GRID}>
          {data.items.map((item) => (
            <SeriesCard key={`${item.source}/${item.id}`} item={item} />
          ))}
        </div>
      )}
      {loading && <GridSkeleton />}
      {data && !data.items.length && !loading && !error && (
        <p className="panel p-6 text-center text-sm">
          {data.hasMore ? "Belum ada yang cocok di halaman ini. Tekan Muat lebih banyak." : "Tidak ada judul yang cocok. Coba kurangi filter atau ganti sumber."}
        </p>
      )}
      {error && (
        <p className="panel p-4 text-center text-sm">Gagal memuat daftar. Periksa koneksi lalu coba lagi.</p>
      )}
      {!loading && (error || data?.hasMore) && (
        <button className="btn btn-primary mx-auto flex" onClick={() => load(error && !data ? 1 : (data?.page ?? 0) + 1, data)}>
          {error ? "Coba lagi" : "Muat lebih banyak"}
        </button>
      )}
    </div>
  );
}
