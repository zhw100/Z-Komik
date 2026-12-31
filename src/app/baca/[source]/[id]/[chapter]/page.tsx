import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Reader } from "@/components/Reader";
import { SourceError } from "@/components/SourceError";
import { getPages, getSeries } from "@/lib/server/sources";
import { slugParam, validSlug } from "@/lib/server/validate";
import { isSource, seriesHref, sourceName } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Baca" };

type Props = {
  params: Promise<{ source: string; id: string; chapter: string }>;
  searchParams: Promise<{ hal?: string }>;
};

export default async function Page({ params, searchParams }: Props) {
  const { source, id: rawId, chapter: rawChapter } = await params;
  const id = slugParam(rawId);
  const chapter = slugParam(rawChapter);
  if (!isSource(source) || !validSlug(id) || !validSlug(chapter)) notFound();

  const [series, pages] = await Promise.all([
    getSeries(source, id).catch((e) => void console.error("series", source, id, e)),
    getPages(source, id, chapter).catch((e) => void console.error("pages", source, id, chapter, e)),
  ]);

  if (!pages) {
    return (
      <div className="px-3">
        <SourceError
          message={`Halaman chapter belum bisa diambil dari ${sourceName(source)}. Coba lagi, atau pilih sumber lain di halaman detail.`}
          back={{ href: seriesHref({ source, id }), label: "Ke detail komik" }}
        />
      </div>
    );
  }

  const info = series
    ? {
        source: series.source,
        id: series.id,
        title: series.title,
        cover: series.cover,
        coverProxy: series.coverProxy,
        type: series.type,
        chapters: series.chapters,
      }
    : { source, id, title: id.replace(/-/g, " "), cover: "", chapters: [] };

  return (
    <Reader
      key={`${source}/${id}/${chapter}`}
      series={info}
      chapterId={chapter}
      pages={pages}
      startPage={Number((await searchParams).hal) || 1}
    />
  );
}
