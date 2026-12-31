"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { chapterHref, ListResult, SeriesDetail, seriesHref, SeriesItem, sourceName, SOURCES, STATUS_LABEL, TYPE_LABEL } from "@/lib/types";
import { GENRES } from "@/lib/genres";
import { Cover } from "./Cover";
import { Icon } from "./Icons";
import { SeriesRef, useApp } from "./Providers";

const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Cari judul yang sama di sumber lain, sebagai cadangan bila satu sumber bermasalah. */
export function Alternatives({ title, source }: { title: string; source: string }) {
  const [matches, setMatches] = useState<SeriesItem[]>([]);
  const [busy, setBusy] = useState(true);
  useEffect(() => {
    let alive = true;
    const others = SOURCES.filter((s) => s.key !== source);
    let pending = others.length;
    setMatches([]);
    setBusy(true);
    for (const s of others) {
      fetch(`/api/list?${new URLSearchParams({ source: s.key, q: title.slice(0, 80) })}`)
        .then((r) => r.json())
        .then((data: ListResult) => {
          const hit = data.items.find((i) => normalize(i.title) === normalize(title));
          if (alive && hit) setMatches((m) => [...m.filter((x) => x.source !== hit.source), hit]);
        })
        .catch(() => {})
        .finally(() => {
          if (--pending === 0 && alive) setBusy(false);
        });
    }
    return () => {
      alive = false;
    };
  }, [title, source]);

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="title text-sky-300">Sumber lain:</span>
      {matches.map((m) => (
        <Link key={m.source} href={seriesHref(m)} className="chip">
          {sourceName(m.source)}
          {m.latest !== undefined ? ` · Ch. ${m.latest}` : ""}
        </Link>
      ))}
      {busy ? <span className="text-xs text-blue-300/70">mencari...</span> : !matches.length && <span className="text-xs text-blue-300/70">tidak ditemukan</span>}
    </div>
  );
}

export function SeriesView({ series }: { series: SeriesDetail }) {
  const { history, isBookmarked, toggleBookmark, download } = useApp();
  const [descending, setDescending] = useState(false);
  const [search, setSearch] = useState("");
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [queued, setQueued] = useState(0);

  const ref: SeriesRef = {
    source: series.source,
    seriesId: series.id,
    title: series.title,
    cover: series.cover,
    coverProxy: series.coverProxy,
    type: series.type,
  };
  const marked = isBookmarked(series.source, series.id);
  const last = history.find((h) => h.source === series.source && h.seriesId === series.id);
  const first = series.chapters[0];

  const list = useMemo(() => {
    const found = search ? series.chapters.filter((c) => String(c.number).startsWith(search.trim())) : series.chapters;
    return descending ? [...found].reverse() : found;
  }, [series.chapters, search, descending]);

  const flip = (id: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const selectRange = () => {
    const a = from === "" ? -Infinity : Number(from);
    const b = to === "" ? Infinity : Number(to);
    setSelected(new Set(series.chapters.filter((c) => c.number >= Math.min(a, b) && c.number <= Math.max(a, b)).map((c) => c.id)));
  };

  const start = (combined: boolean) => {
    const chosen = series.chapters.filter((c) => selected.has(c.id));
    download(ref, chosen, combined);
    setQueued(chosen.length);
    setSelected(new Set());
    setSelecting(false);
  };

  return (
    <div className="space-y-4">
      <div className="panel flex flex-col gap-4 p-4 sm:flex-row">
        <Cover src={series.cover} proxy={series.coverProxy} alt={series.title} className="mx-auto aspect-[2/3] w-40 shrink-0 border border-sky-400/50 sm:mx-0 sm:w-48 sm:self-start" />
        <div className="min-w-0 flex-1 space-y-3">
          <h1 className="title glow text-2xl leading-tight text-white sm:text-3xl">{series.title}</h1>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1 border-y border-sky-500/30 py-2 text-sm sm:grid-cols-3">
            {[
              ["Tipe", series.type ? TYPE_LABEL[series.type] : "-"],
              ["Status", series.status ? STATUS_LABEL[series.status] : "-"],
              ["Chapter", String(series.chapters.length)],
              ["Sumber", sourceName(series.source)],
              ["Rating", series.rating ? series.rating.toFixed(1) : "-"],
              ["Kreator", series.author || "-"],
            ].map(([k, v]) => (
              <div key={k} className="flex min-w-0 gap-1.5">
                <dt className="title text-sky-400">{k}</dt>
                <dd className="truncate">{v}</dd>
              </div>
            ))}
          </dl>
          {!!series.genres?.length && (
            <div className="flex flex-wrap gap-1.5">
              {series.genres.map((g) => (
                <Link key={g} href={`/jelajah?genres=${g}`} className="chip capitalize">
                  {GENRES.find((x) => x.slug === g)?.name ?? g.replace(/-/g, " ")}
                </Link>
              ))}
            </div>
          )}
          {series.synopsis && (
            <div>
              <p className={`text-sm leading-relaxed text-blue-200 ${expanded ? "" : "line-clamp-4"}`}>{series.synopsis}</p>
              <button className="title mt-1 text-xs text-sky-300" onClick={() => setExpanded(!expanded)}>
                {expanded ? "Tutup" : "Selengkapnya"}
              </button>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {last && (
              <Link className="btn btn-primary" href={`${chapterHref(series.source, series.id, last.chapterId)}?hal=${last.page}`}>
                <Icon name="history" className="size-4" /> Lanjut Ch. {last.chapterNumber} Hal. {last.page}
              </Link>
            )}
            <Link className={`btn ${last ? "" : "btn-primary"}`} href={chapterHref(series.source, series.id, first.id)}>
              <Icon name="book" className="size-4" /> Baca dari Ch. {first.number}
            </Link>
            <button className="btn" onClick={() => toggleBookmark(ref)} aria-pressed={marked}>
              <Icon name="bookmark" filled={marked} className="size-4" /> {marked ? "Tersimpan" : "Bookmark"}
            </button>
          </div>
          <Alternatives title={series.title} source={series.source} />
        </div>
      </div>

      <div className="panel p-3 sm:p-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="title glow mr-auto text-xl">Daftar Chapter</h2>
          <button className="btn" onClick={() => setDescending(!descending)}>{descending ? "Terbaru dulu" : "Dari awal"}</button>
          <button
            className={`btn ${selecting ? "btn-primary" : ""}`}
            onClick={() => {
              setSelecting(!selecting);
              setSelected(new Set());
            }}
          >
            <Icon name="download" className="size-4" /> {selecting ? "Batal" : "Unduh PDF"}
          </button>
        </div>
        <input className="input mt-3" inputMode="decimal" placeholder="Cari nomor chapter..." value={search} onChange={(e) => setSearch(e.target.value)} />

        {queued > 0 && !selecting && (
          <p className="mt-3 border border-sky-500/40 bg-blue-950/60 px-3 py-2 text-sm">
            {queued} chapter masuk antrean unduhan. <Link href="/unduh" className="text-sky-300 underline">Lihat progres di menu Unduh</Link>
          </p>
        )}

        {selecting && (
          <div className="sticky top-28 z-20 mt-3 space-y-2 border border-sky-400/60 bg-void p-3">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span>Dari</span>
              <input className="input !w-20" inputMode="decimal" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="Dari chapter" />
              <span>sampai</span>
              <input className="input !w-20" inputMode="decimal" value={to} onChange={(e) => setTo(e.target.value)} aria-label="Sampai chapter" />
              <button className="chip" onClick={selectRange}>Pilih rentang</button>
              <button className="chip" onClick={() => setSelected(new Set(series.chapters.map((c) => c.id)))}>Pilih semua</button>
              <button className="chip" onClick={() => setSelected(new Set())}>Kosongkan</button>
            </div>
            <div className="flex flex-wrap gap-2">
              <button className="btn btn-primary" disabled={!selected.size} onClick={() => start(false)}>
                PDF per chapter ({selected.size})
              </button>
              <button className="btn" disabled={selected.size < 2 || selected.size > 30} onClick={() => start(true)}>
                Gabung 1 PDF (maks. 30)
              </button>
            </div>
          </div>
        )}

        <ul className="mt-3 grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((c) => {
            const read = last?.chapterId === c.id;
            const row = `flex w-full items-center gap-2 border px-3 py-2.5 text-left text-sm [content-visibility:auto] [contain-intrinsic-size:auto_44px] ${
              read ? "border-sky-300 bg-blue-900/60" : "border-sky-500/20 bg-void/60 hover:border-sky-400"
            }`;
            const body = (
              <>
                <span className="font-semibold">Chapter {c.number}</span>
                {read && <span className="title text-[11px] text-sky-300">Terakhir dibaca</span>}
                <span className="ml-auto text-[11px] text-blue-300/60">
                  {c.date && !Number.isNaN(Date.parse(c.date)) ? new Date(c.date).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "2-digit", timeZone: "Asia/Jakarta" }) : ""}
                </span>
              </>
            );
            return (
              <li key={c.id}>
                {selecting ? (
                  <button className={row} onClick={() => flip(c.id)} aria-pressed={selected.has(c.id)}>
                    <span className={`flex size-5 items-center justify-center border ${selected.has(c.id) ? "border-sky-300 bg-sky-500" : "border-sky-500/50"}`}>
                      {selected.has(c.id) && <Icon name="check" className="size-4 text-white" />}
                    </span>
                    {body}
                  </button>
                ) : (
                  <Link prefetch={false} className={row} href={`${chapterHref(series.source, series.id, c.id)}${read ? `?hal=${last.page}` : ""}`}>
                    {body}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
        {!list.length && <p className="py-4 text-center text-sm">Chapter tidak ditemukan.</p>}
      </div>
    </div>
  );
}
