import Link from "next/link";
import { Suspense } from "react";
import { ContinueReading } from "@/components/ContinueReading";
import { Icon } from "@/components/Icons";
import { GridSkeleton, SectionTitle } from "@/components/SeriesCard";
import { SeriesSection } from "@/components/SeriesSection";
import { SOURCES, TYPE_LABEL } from "@/lib/types";

export const dynamic = "force-dynamic";

export default function Home() {
  return (
    <div className="space-y-8">
      <section className="panel px-4 py-5 sm:px-8 sm:py-8">
        <p className="title flex items-center gap-2 text-sm text-sky-300">
          <Icon name="alert" className="size-4" /> Notifikasi Sistem
        </p>
        <h1 className="title glow mt-2 text-3xl leading-tight text-white sm:text-5xl">Selamat datang, Player</h1>
        <p className="mt-2 max-w-xl text-sm text-blue-200">
          Quest harian tersedia: lanjutkan petualanganmu. Manhwa, Manga, dan Manhua berbahasa Indonesia, full chapter dari chapter 1.
        </p>
        <form action="/jelajah" className="mt-4 flex max-w-xl gap-2">
          <input name="q" className="input" placeholder="Cari judul komik..." aria-label="Cari judul" />
          <button className="btn btn-primary" aria-label="Cari">
            <Icon name="search" />
          </button>
        </form>
        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
          <span className="title text-blue-300">{SOURCES.length} sumber:</span>
          {SOURCES.map((s) => (
            <Link key={s.key} href={`/jelajah?source=${s.key}`} className="chip">
              {s.name}
            </Link>
          ))}
        </div>
      </section>

      <ContinueReading />

      {(["manhwa", "manga", "manhua"] as const).map((type) => (
        <section key={type}>
          <SectionTitle icon="trophy" href={`/tipe/${type}`}>{`${TYPE_LABEL[type]} Populer`}</SectionTitle>
          <Suspense fallback={<GridSkeleton count={6} />}>
            <SeriesSection type={type} sort="popular" ranked />
          </Suspense>
        </section>
      ))}

      <section>
        <SectionTitle icon="refresh" href="/jelajah">Update Terbaru</SectionTitle>
        <Suspense fallback={<GridSkeleton />}>
          <SeriesSection sort="latest" limit={24} />
        </Suspense>
      </section>
    </div>
  );
}
