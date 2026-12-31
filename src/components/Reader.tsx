"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Chapter, chapterHref, ReaderPage, seriesHref, SeriesDetail, sourceName } from "@/lib/types";
import { Icon } from "./Icons";
import { SeriesRef, useApp } from "./Providers";

function PageImage({ page, number, eager, onReady }: { page: ReaderPage; number: number; eager: boolean; onReady: () => void }) {
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const failed = attempt >= 3 && attempt % 2 === 1;
  const url = attempt === 0 ? page.src : attempt === 1 ? page.proxy : `${page.proxy}&r=${attempt}`;
  const done = () => {
    setLoaded(true);
    onReady();
  };
  const fail = () => {
    setAttempt((a) => a + 1);
    onReady();
  };

  return (
    <div className={`relative ${loaded ? "" : "min-h-[70vh] skeleton"}`}>
      {failed ? (
        <div className="flex min-h-[70vh] flex-col items-center justify-center gap-3 bg-deep text-sm">
          <p>Halaman {number} belum bisa dimuat.</p>
          <button className="btn" onClick={() => setAttempt((a) => a + 1)}>
            <Icon name="refresh" className="size-4" /> Muat ulang
          </button>
        </div>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={url}
          ref={(img) => {
            // gambar bisa selesai sebelum React aktif
            if (img?.complete && !loaded) {
              if (img.naturalWidth) done();
              else if (img.getAttribute("loading") === "eager") fail();
            }
          }}
          src={url}
          alt={`Halaman ${number}`}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={done}
          onError={fail}
          className="mx-auto block h-auto w-full"
        />
      )}
    </div>
  );
}

type Props = {
  series: Pick<SeriesDetail, "source" | "id" | "title" | "cover" | "coverProxy" | "type" | "chapters">;
  chapterId: string;
  pages: ReaderPage[];
  startPage: number;
};

export function Reader({ series, chapterId, pages, startPage }: Props) {
  const router = useRouter();
  const { saveHistory, download, jobs } = useApp();
  const total = pages.length;
  const start = Math.min(Math.max(startPage, 1), total);
  const [current, setCurrent] = useState(start);
  const [bars, setBars] = useState(true);
  const [narrow, setNarrow] = useState(true);
  const refs = useRef<(HTMLDivElement | null)[]>([]);
  const resuming = useRef(start > 1);

  const index = series.chapters.findIndex((c) => c.id === chapterId);
  const chapter: Chapter = series.chapters[index] ?? { id: chapterId, number: Number(chapterId.match(/\d+(\.\d+)?/)?.[0] ?? 0) };
  const previous = index > 0 ? series.chapters[index - 1] : undefined;
  const next = index >= 0 ? series.chapters[index + 1] : undefined;
  const href = (c: Chapter) => chapterHref(series.source, series.id, c.id);

  const ref: SeriesRef = {
    source: series.source,
    seriesId: series.id,
    title: series.title,
    cover: series.cover,
    coverProxy: series.coverProxy,
    type: series.type,
  };

  // Kembali ke halaman terakhir: posisi dikoreksi selagi gambar di atasnya dimuat.
  const restore = useCallback(() => {
    if (resuming.current) requestAnimationFrame(() => refs.current[start - 1]?.scrollIntoView({ block: "start" }));
  }, [start]);

  useEffect(() => {
    if (start === 1) window.scrollTo(0, 0);
    restore();
    const stop = () => (resuming.current = false);
    const events = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
    events.forEach((e) => window.addEventListener(e, stop, { passive: true }));
    return () => events.forEach((e) => window.removeEventListener(e, stop));
  }, [restore, start]);

  useEffect(() => {
    let frame = 0;
    let lastY = window.scrollY;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (resuming.current) return;
        let page = 1;
        for (let i = 0; i < total; i++) {
          const el = refs.current[i];
          if (el && el.getBoundingClientRect().top <= window.innerHeight * 0.5) page = i + 1;
        }
        const end = refs.current[total - 1]?.getBoundingClientRect().bottom ?? Infinity;
        if (end <= window.innerHeight + 40) page = total;
        setCurrent(page);
        const y = window.scrollY;
        if (y > lastY + 30) setBars(false);
        else if (y < lastY - 30 || end <= window.innerHeight) setBars(true);
        if (Math.abs(y - lastY) > 30) lastY = y;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [total]);

  // Simpan riwayat: chapter dan halaman terakhir.
  const latest = useRef(current);
  latest.current = current;
  const save = useRef(() => {});
  save.current = () =>
    saveHistory({ ...ref, chapterId, chapterNumber: chapter.number, page: latest.current, totalPages: total });

  useEffect(() => {
    const timer = setTimeout(() => save.current(), 600);
    return () => clearTimeout(timer);
  }, [current]);

  useEffect(() => {
    const flush = () => {
      if (document.visibilityState === "hidden") save.current();
    };
    document.addEventListener("visibilitychange", flush);
    return () => document.removeEventListener("visibilitychange", flush);
  }, []);

  // Siapkan chapter berikutnya agar pindah tanpa menunggu.
  const nearEnd = current >= total - 4;
  useEffect(() => {
    if (!nearEnd || !next) return;
    router.prefetch(chapterHref(series.source, series.id, next.id));
    void fetch(`/api/chapter?${new URLSearchParams({ source: series.source, id: series.id, chapter: next.id })}`);
  }, [nearEnd, next, router, series.source, series.id]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLSelectElement) return;
      if (e.key === "ArrowRight" && next) router.push(chapterHref(series.source, series.id, next.id));
      if (e.key === "ArrowLeft" && previous) router.push(chapterHref(series.source, series.id, previous.id));
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [next, previous, router, series.source, series.id]);

  const job = jobs.find((j) => j.seriesId === series.id && j.chapters.length === 1 && j.chapters[0].id === chapterId);

  const select = (
    <select
      className="input min-w-0 flex-1 text-sm"
      value={chapterId}
      onChange={(e) => router.push(chapterHref(series.source, series.id, e.target.value))}
      aria-label="Pilih chapter"
    >
      {index < 0 && <option value={chapterId}>Chapter {chapter.number}</option>}
      {series.chapters.map((c) => (
        <option key={c.id} value={c.id}>Chapter {c.number}</option>
      ))}
    </select>
  );

  const nav = (
    <div className="flex items-center gap-2">
      {previous ? (
        <Link className="btn" href={href(previous)} aria-label="Chapter sebelumnya"><Icon name="left" /></Link>
      ) : (
        <button className="btn" disabled aria-label="Chapter sebelumnya"><Icon name="left" /></button>
      )}
      {select}
      {next ? (
        <Link className="btn btn-primary" href={href(next)} aria-label="Chapter berikutnya">
          <span className="hidden sm:inline">Berikutnya</span> <Icon name="right" />
        </Link>
      ) : (
        <button className="btn" disabled aria-label="Chapter berikutnya"><Icon name="right" /></button>
      )}
    </div>
  );

  return (
    <div className="min-h-dvh bg-black">
      <header className={`fixed inset-x-0 top-0 z-30 border-b border-sky-500/40 bg-void/95 transition-transform ${bars ? "" : "-translate-y-full"}`}>
        <div className="mx-auto flex max-w-3xl items-center gap-2 px-2 py-2">
          <Link href={seriesHref(series)} className="btn !px-2.5" aria-label="Kembali ke detail komik"><Icon name="left" /></Link>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-sm font-semibold">{series.title}</h1>
            <p className="title text-xs text-sky-300">Chapter {chapter.number} · {sourceName(series.source)}</p>
          </div>
          <button className="btn !px-2.5 max-sm:!hidden" onClick={() => setNarrow(!narrow)} aria-label="Ubah lebar halaman"><Icon name="width" /></button>
          <button
            className="btn !px-2.5"
            disabled={job?.status === "running" || job?.status === "queued"}
            onClick={() => download(ref, [chapter], false)}
            aria-label="Unduh chapter sebagai PDF"
          >
            <Icon name={job?.status === "done" ? "check" : "download"} />
            {job?.status === "running" && <span className="text-xs">{Math.round(job.progress * 100)}%</span>}
          </button>
        </div>
      </header>

      <div className={`mx-auto pt-16 ${narrow ? "max-w-3xl" : "max-w-6xl"}`} onClick={() => setBars((b) => !b)}>
        {pages.map((p, i) => (
          <div key={p.src} ref={(el) => void (refs.current[i] = el)}>
            <PageImage page={p} number={i + 1} eager={i < Math.max(start, 1) + 2} onReady={restore} />
          </div>
        ))}
      </div>

      <div className="mx-auto max-w-3xl px-3 pb-28 pt-6">
        <div className="panel space-y-3 p-4 text-center">
          <p className="title glow text-xl">{next ? `Chapter ${chapter.number} selesai` : "Kamu sudah di chapter terbaru"}</p>
          {nav}
          <Link href={seriesHref(series)} className="btn"><Icon name="book" className="size-4" /> Daftar chapter</Link>
        </div>
      </div>

      <footer className={`fixed inset-x-0 bottom-0 z-30 border-t border-sky-500/40 bg-void/95 pb-[env(safe-area-inset-bottom)] transition-transform ${bars ? "" : "translate-y-full"}`}>
        <div className="h-1 bg-blue-950">
          <div className="h-full bg-sky-400 shadow-[0_0_8px_#38bdf8]" style={{ width: `${(current / total) * 100}%` }} />
        </div>
        <div className="mx-auto max-w-3xl space-y-1 px-2 py-2">
          {nav}
          <p className="text-center text-xs text-blue-300">Halaman {current} / {total}</p>
        </div>
      </footer>
    </div>
  );
}
