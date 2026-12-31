import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Explorer } from "@/components/Explorer";
import { GridSkeleton, SectionTitle } from "@/components/SeriesCard";
import { SeriesSection } from "@/components/SeriesSection";
import { ComicType, TYPE_LABEL } from "@/lib/types";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ type: string }> };
const isType = (t: string): t is ComicType => Object.hasOwn(TYPE_LABEL, t);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { type } = await params;
  return { title: isType(type) ? TYPE_LABEL[type] : "Kategori" };
}

export default async function Page({ params }: Props) {
  const { type } = await params;
  if (!isType(type)) notFound();
  return (
    <div className="space-y-8">
      <section>
        <SectionTitle icon="trophy" href="/populer">{`${TYPE_LABEL[type]} Paling Populer`}</SectionTitle>
        <Suspense key={type} fallback={<GridSkeleton count={6} />}>
          <SeriesSection type={type} sort="popular" ranked />
        </Suspense>
      </section>
      <section>
        <SectionTitle icon="book">{`Semua ${TYPE_LABEL[type]}`}</SectionTitle>
        <Explorer key={type} fixedType initial={{ q: "", source: "all", type, status: "", sort: "latest", genres: [], chapters: [] }} />
      </section>
    </div>
  );
}
