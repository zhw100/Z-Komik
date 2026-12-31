"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { buildPdf } from "@/lib/client/pdf";
import { saveFile, savePdf } from "@/lib/client/store";
import type { Chapter, ReaderPage } from "@/lib/types";

export type SeriesRef = { source: string; seriesId: string; title: string; cover?: string | null; coverProxy?: string | null; type?: string | null };
export type Bookmark = SeriesRef & { createdAt: string };
export type HistoryEntry = SeriesRef & { chapterId: string; chapterNumber: number | null; page: number; totalPages: number; updatedAt: string };

export type Job = {
  key: string;
  source: string;
  seriesId: string;
  title: string;
  label: string;
  chapters: Chapter[];
  progress: number;
  status: "queued" | "running" | "done" | "error";
  note?: string;
};

type Value = {
  ready: boolean;
  error: boolean;
  bookmarks: Bookmark[];
  history: HistoryEntry[];
  isBookmarked: (source: string, id: string) => boolean;
  toggleBookmark: (ref: SeriesRef) => void;
  saveHistory: (entry: Omit<HistoryEntry, "updatedAt">) => void;
  remove: (kind: "bookmark" | "history", ref?: SeriesRef) => void;
  jobs: Job[];
  download: (series: SeriesRef, chapters: Chapter[], combined: boolean) => void;
  retryJob: (key: string) => void;
  dropJob: (key: string) => void;
  savedVersion: number;
};

const Context = createContext<Value | null>(null);
export const useApp = () => useContext(Context)!;

function deviceId() {
  let id = localStorage.getItem("zk-device");
  if (!id) {
    id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
    localStorage.setItem("zk-device", id);
  }
  return id;
}

const same = (a: SeriesRef, source: string, id: string) => a.source === source && a.seriesId === id;
const safeName = (s: string) => s.replace(/[^\p{L}\p{N} ._-]+/gu, "").trim().slice(0, 80) || "komik";

async function fetchPages(source: string, id: string, chapter: string): Promise<ReaderPage[]> {
  const res = await fetch(`/api/chapter?${new URLSearchParams({ source, id, chapter })}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data.pages;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [savedVersion, setSavedVersion] = useState(0);
  const running = useRef(false);

  const request = useCallback(
    (url: string, init: RequestInit = {}) =>
      fetch(url, { ...init, headers: { "content-type": "application/json", "x-device": deviceId() }, keepalive: true }),
    [],
  );

  useEffect(() => {
    request("/api/library", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((data) => {
        // Gabungkan dengan perubahan yang terjadi selagi memuat.
        setBookmarks((now) => [...now, ...data.bookmarks.filter((b: Bookmark) => !now.some((n) => same(n, b.source, b.seriesId)))]);
        setHistory((now) => [...now, ...data.history.filter((h: HistoryEntry) => !now.some((n) => same(n, h.source, h.seriesId)))]);
      })
      .catch(() => setError(true))
      .finally(() => setReady(true));
  }, [request]);

  const isBookmarked = useCallback((source: string, id: string) => bookmarks.some((b) => same(b, source, id)), [bookmarks]);

  const remove = useCallback(
    (kind: "bookmark" | "history", ref?: SeriesRef) => {
      const keep = <T extends SeriesRef>(list: T[]) => (ref ? list.filter((x) => !same(x, ref.source, ref.seriesId)) : []);
      if (kind === "bookmark") setBookmarks(keep);
      else setHistory(keep);
      const p = new URLSearchParams({ kind, ...(ref ? { source: ref.source, seriesId: ref.seriesId } : {}) });
      void request(`/api/library?${p}`, { method: "DELETE" });
    },
    [request],
  );

  const toggleBookmark = useCallback(
    (ref: SeriesRef) => {
      if (isBookmarked(ref.source, ref.seriesId)) return remove("bookmark", ref);
      setBookmarks((list) => [{ ...ref, createdAt: new Date().toISOString() }, ...list]);
      void request("/api/library", { method: "POST", body: JSON.stringify({ kind: "bookmark", ...ref }) });
    },
    [isBookmarked, remove, request],
  );

  const saveHistory = useCallback(
    (entry: Omit<HistoryEntry, "updatedAt">) => {
      setHistory((list) => [
        { ...entry, updatedAt: new Date().toISOString() },
        ...list.filter((h) => !same(h, entry.source, entry.seriesId)),
      ]);
      void request("/api/library", { method: "POST", body: JSON.stringify({ kind: "history", ...entry }) });
    },
    [request],
  );

  const patch = (key: string, change: Partial<Job>) => setJobs((list) => list.map((j) => (j.key === key ? { ...j, ...change } : j)));

  // Antrean unduhan: satu PDF dalam satu waktu, tetap berjalan saat pindah halaman.
  useEffect(() => {
    const job = jobs.find((j) => j.status === "queued");
    if (!job || running.current) return;
    running.current = true;
    patch(job.key, { status: "running", progress: 0 });
    (async () => {
      const result = await buildPdf(
        job.chapters.map((c) => ({ pages: () => fetchPages(job.source, job.seriesId, c.id) })),
        (progress) => patch(job.key, { progress }),
      );
      const fileName = `${safeName(job.title)} - ${safeName(job.label)}.pdf`;
      saveFile(result.blob, fileName);
      let note = result.failed ? `${result.failed} halaman gagal dimuat` : undefined;
      try {
        await savePdf({
          key: job.key,
          source: job.source,
          seriesId: job.seriesId,
          title: job.title,
          label: job.label,
          fileName,
          pages: result.pages,
          size: result.blob.size,
          createdAt: Date.now(),
          blob: result.blob,
        });
        setSavedVersion((v) => v + 1);
      } catch {
        note = "PDF terunduh, tetapi penyimpanan browser penuh";
      }
      patch(job.key, { status: "done", progress: 1, note });
    })()
      .catch((e: Error) => patch(job.key, { status: "error", note: e.message }))
      .finally(() => {
        running.current = false;
        setJobs((list) => [...list]);
      });
  }, [jobs]);

  useEffect(() => {
    if (!jobs.some((j) => j.status === "running" || j.status === "queued")) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [jobs]);

  const download = useCallback((series: SeriesRef, chapters: Chapter[], combined: boolean) => {
    const sorted = [...chapters].sort((a, b) => a.number - b.number);
    const groups = combined ? [sorted] : sorted.map((c) => [c]);
    const added: Job[] = groups.map((group) => {
      const label =
        group.length === 1 ? `Chapter ${group[0].number}` : `Chapter ${group[0].number}-${group.at(-1)!.number} (${group.length})`;
      return {
        key: `${series.source}/${series.seriesId}/${group.map((c) => c.id).join("+")}`,
        source: series.source,
        seriesId: series.seriesId,
        title: series.title,
        label,
        chapters: group,
        progress: 0,
        status: "queued",
      };
    });
    setJobs((list) => [
      ...list.filter((j) => j.status === "running" || !added.some((a) => a.key === j.key)),
      ...added.filter((a) => !list.some((j) => j.key === a.key && j.status === "running")),
    ]);
  }, []);

  const retryJob = useCallback((key: string) => patch(key, { status: "queued", progress: 0, note: undefined }), []);
  const dropJob = useCallback((key: string) => setJobs((list) => list.filter((j) => j.key !== key || j.status === "running")), []);

  return (
    <Context.Provider
      value={{ ready, error, bookmarks, history, isBookmarked, toggleBookmark, saveHistory, remove, jobs, download, retryJob, dropJob, savedVersion }}
    >
      {children}
    </Context.Provider>
  );
}
