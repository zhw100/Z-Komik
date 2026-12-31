"use client";

import Link from "next/link";
import { chapterHref } from "@/lib/types";
import { Cover } from "./Cover";
import { useApp } from "./Providers";
import { SectionTitle } from "./SeriesCard";

export function ContinueReading() {
  const { history } = useApp();
  if (!history.length) return null;
  return (
    <section>
      <SectionTitle icon="history" href="/riwayat">Lanjutkan Membaca</SectionTitle>
      <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
        {history.slice(0, 8).map((h) => (
          <Link
            key={`${h.source}/${h.seriesId}`}
            href={`${chapterHref(h.source, h.seriesId, h.chapterId)}?hal=${h.page}`}
            className="panel flex w-64 shrink-0 gap-3 p-2 hover:border-sky-300"
          >
            <Cover src={h.cover} proxy={h.coverProxy} alt={h.title} className="h-20 w-14" />
            <div className="min-w-0 flex-1 self-center">
              <p className="line-clamp-2 text-sm font-semibold leading-snug">{h.title}</p>
              <p className="mt-1 text-xs text-sky-300">
                Chapter {h.chapterNumber ?? "-"} · Hal. {h.page}/{h.totalPages}
              </p>
              <div className="mt-1.5 h-1 bg-blue-950">
                <div className="h-full bg-sky-400" style={{ width: `${(h.page / h.totalPages) * 100}%` }} />
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
