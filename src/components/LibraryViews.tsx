"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { allPdfs, deletePdf, SavedPdf, saveFile } from "@/lib/client/store";
import { chapterHref, seriesHref, sourceName, TYPE_LABEL, ComicType } from "@/lib/types";
import { Cover } from "./Cover";
import { Icon, IconName } from "./Icons";
import { useApp } from "./Providers";
import { GRID, GridSkeleton } from "./SeriesCard";

function Header({ icon, title, note, children }: { icon: IconName; title: string; note: string; children?: React.ReactNode }) {
  return (
    <div className="panel mb-4 flex flex-wrap items-center gap-3 p-4">
      <Icon name={icon} className="size-8 text-sky-300" />
      <div className="mr-auto">
        <h1 className="title glow text-2xl text-white">{title}</h1>
        <p className="text-xs text-blue-200">{note}</p>
      </div>
      {children}
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="panel space-y-3 p-8 text-center">
      <p className="text-sm">{text}</p>
      <Link href="/jelajah" className="btn btn-primary"><Icon name="compass" className="size-4" /> Jelajahi komik</Link>
    </div>
  );
}

export function BookmarkView() {
  const { ready, error, bookmarks, history, remove } = useApp();
  return (
    <>
      <Header icon="bookmark" title="Bookmark" note={`${bookmarks.length} judul tersimpan`} />
      {error && <p className="mb-3 text-sm text-amber-300">Data tersimpan gagal dimuat. Muat ulang halaman.</p>}
      {!ready ? (
        <GridSkeleton count={6} />
      ) : !bookmarks.length ? (
        <Empty text="Belum ada bookmark. Tekan tombol Bookmark di halaman komik." />
      ) : (
        <div className={GRID}>
          {bookmarks.map((b) => {
            const read = history.find((h) => h.source === b.source && h.seriesId === b.seriesId);
            return (
              <div key={`${b.source}/${b.seriesId}`} className="min-w-0">
                <Link href={seriesHref({ source: b.source, id: b.seriesId })} className="block border border-sky-500/30 p-0.5 hover:border-sky-300">
                  <Cover src={b.cover} proxy={b.coverProxy} alt={b.title} className="aspect-[2/3]" />
                </Link>
                <h3 className="mt-1.5 line-clamp-2 text-[13px] font-semibold leading-snug">{b.title}</h3>
                <p className="truncate text-[11px] text-blue-300/70">
                  {sourceName(b.source)}
                  {b.type ? ` · ${TYPE_LABEL[b.type as ComicType] ?? b.type}` : ""}
                </p>
                <div className="mt-1 flex gap-1">
                  {read && (
                    <Link href={`${chapterHref(b.source, b.seriesId, read.chapterId)}?hal=${read.page}`} className="chip flex-1 text-center">
                      Ch. {read.chapterNumber}
                    </Link>
                  )}
                  <button className="chip" onClick={() => remove("bookmark", b)} aria-label={`Hapus bookmark ${b.title}`}>
                    <Icon name="trash" className="size-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}

export function HistoryView() {
  const { ready, error, history, remove } = useApp();
  return (
    <>
      <Header icon="history" title="Riwayat Baca" note="Ketuk untuk langsung kembali ke halaman terakhir">
        {history.length > 0 && (
          <button className="btn" onClick={() => confirm("Hapus semua riwayat?") && remove("history")}>
            <Icon name="trash" className="size-4" /> Hapus semua
          </button>
        )}
      </Header>
      {error && <p className="mb-3 text-sm text-amber-300">Data tersimpan gagal dimuat. Muat ulang halaman.</p>}
      {!ready ? (
        <GridSkeleton count={6} />
      ) : !history.length ? (
        <Empty text="Belum ada riwayat baca." />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {history.map((h) => (
            <li key={`${h.source}/${h.seriesId}`} className="panel flex gap-3 p-2.5">
              <Link href={`${chapterHref(h.source, h.seriesId, h.chapterId)}?hal=${h.page}`} className="flex min-w-0 flex-1 gap-3">
                <Cover src={h.cover} proxy={h.coverProxy} alt={h.title} className="h-28 w-20 shrink-0" />
                <div className="min-w-0 flex-1 self-center">
                  <p className="line-clamp-2 font-semibold leading-snug">{h.title}</p>
                  <p className="title mt-1 text-sky-300">Chapter {h.chapterNumber ?? "-"} · Halaman {h.page} dari {h.totalPages}</p>
                  <div className="mt-1 h-1.5 bg-blue-950">
                    <div className="h-full bg-sky-400" style={{ width: `${(h.page / h.totalPages) * 100}%` }} />
                  </div>
                  <p className="mt-1 text-[11px] text-blue-300/70">
                    {sourceName(h.source)} · {new Date(h.updatedAt).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}
                  </p>
                </div>
              </Link>
              <div className="flex flex-col justify-between">
                <button className="chip" onClick={() => remove("history", h)} aria-label={`Hapus riwayat ${h.title}`}>
                  <Icon name="trash" className="size-4" />
                </button>
                <Link href={seriesHref({ source: h.source, id: h.seriesId })} className="chip" aria-label={`Detail ${h.title}`}>
                  <Icon name="book" className="size-4" />
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

const size = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

export function DownloadView() {
  const { jobs, retryJob, dropJob, savedVersion } = useApp();
  const [files, setFiles] = useState<SavedPdf[] | null>(null);
  const [unsupported, setUnsupported] = useState(false);

  useEffect(() => {
    allPdfs()
      .then((list) => setFiles(list.sort((a, b) => b.createdAt - a.createdAt)))
      .catch(() => {
        setFiles([]);
        setUnsupported(true);
      });
  }, [savedVersion]);

  const erase = async (key: string) => {
    await deletePdf(key);
    setFiles((list) => list?.filter((f) => f.key !== key) ?? null);
    dropJob(key);
  };
  const active = jobs.filter((j) => j.status !== "done");

  return (
    <>
      <Header icon="download" title="Unduhan" note="Chapter disimpan sebagai file PDF di perangkatmu" />
      {active.length > 0 && (
        <ul className="mb-5 space-y-2">
          {active.map((j) => (
            <li key={j.key} className="panel p-3">
              <div className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{j.title}</p>
                  <p className="text-xs text-sky-300">
                    {j.label} ·{" "}
                    {j.status === "running" ? `Membuat PDF ${Math.round(j.progress * 100)}%` : j.status === "queued" ? "Menunggu antrean" : `Gagal: ${j.note}`}
                  </p>
                </div>
                {j.status === "error" && (
                  <button className="chip" onClick={() => retryJob(j.key)} aria-label="Coba lagi"><Icon name="refresh" className="size-4" /></button>
                )}
                {j.status !== "running" && (
                  <button className="chip" onClick={() => dropJob(j.key)} aria-label="Batalkan"><Icon name="close" className="size-4" /></button>
                )}
              </div>
              <div className="mt-2 h-1.5 bg-blue-950">
                <div className="h-full bg-sky-400 transition-all" style={{ width: `${j.progress * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
      {unsupported && <p className="mb-3 text-sm text-amber-300">Browser ini tidak mengizinkan penyimpanan lokal (mode privat?). PDF tetap terunduh ke perangkat.</p>}
      {!files ? (
        <GridSkeleton count={3} />
      ) : !files.length ? (
        !active.length && <Empty text="Belum ada unduhan. Buka halaman komik lalu tekan Unduh PDF." />
      ) : (
        <ul className="grid gap-2 md:grid-cols-2">
          {files.map((f) => (
            <li key={f.key} className="panel flex items-center gap-3 p-3">
              <Icon name="file" className="size-8 text-sky-300" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{f.title}</p>
                <p className="text-xs text-blue-300">{f.label} · {f.pages} halaman · {size(f.size)}</p>
                {jobs.find((j) => j.key === f.key)?.note && <p className="text-xs text-amber-300">{jobs.find((j) => j.key === f.key)!.note}</p>}
              </div>
              <button className="chip" onClick={() => saveFile(f.blob, f.fileName)} aria-label="Simpan PDF"><Icon name="download" className="size-4" /></button>
              <button className="chip" onClick={() => erase(f.key)} aria-label="Hapus unduhan"><Icon name="trash" className="size-4" /></button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
