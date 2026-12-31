import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SeriesView } from "@/components/SeriesView";
import { SourceError } from "@/components/SourceError";
import { getSeries } from "@/lib/server/sources";
import { slugParam, validSlug } from "@/lib/server/validate";
import { isSource, sourceName } from "@/lib/types";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ source: string; id: string }> };

async function load(params: Props["params"]) {
  const { source, id: rawId } = await params;
  const id = slugParam(rawId);
  if (!isSource(source) || !validSlug(id)) notFound();
  return { source, id, series: await getSeries(source, id).catch((e) => void console.error("series", source, id, e)) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { series } = await load(params);
  return { title: series?.title ?? "Komik" };
}

export default async function Page({ params }: Props) {
  const { source, series } = await load(params);
  if (!series) {
    return (
      <SourceError
        message={`${sourceName(source)} belum merespons untuk judul ini. Coba lagi, atau cari judulnya di sumber lain lewat Jelajah.`}
        back={{ href: "/jelajah", label: "Cari di sumber lain" }}
      />
    );
  }
  return <SeriesView key={`${source}/${series.id}`} series={series} />;
}
