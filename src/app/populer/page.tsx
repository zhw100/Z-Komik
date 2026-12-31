import type { Metadata } from "next";
import { Suspense } from "react";
import { GridSkeleton, SectionTitle } from "@/components/SeriesCard";
import { SeriesSection } from "@/components/SeriesSection";
import { TYPE_LABEL } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Paling Populer" };

export default function Popular() {
  return (
    <div className="space-y-8">
      <div className="panel p-4">
        <h1 className="title glow text-3xl text-white">Papan Peringkat</h1>
        <p className="text-sm text-blue-200">Judul paling populer di kalangan pembaca Manhwa, Manga, dan Manhua.</p>
      </div>
      {(["manhwa", "manga", "manhua"] as const).map((type) => (
        <section key={type}>
          <SectionTitle icon="trophy" href={`/tipe/${type}`}>{`${TYPE_LABEL[type]} Paling Populer`}</SectionTitle>
          <Suspense fallback={<GridSkeleton />}>
            <SeriesSection type={type} sort="popular" limit={18} ranked />
          </Suspense>
        </section>
      ))}
    </div>
  );
}
