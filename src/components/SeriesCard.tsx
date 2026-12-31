import Link from "next/link";
import { SeriesItem, seriesHref, sourceName, STATUS_LABEL, TYPE_LABEL } from "@/lib/types";
import { Cover } from "./Cover";
import { Icon } from "./Icons";

export const GRID = "grid grid-cols-3 gap-2.5 sm:grid-cols-4 sm:gap-4 lg:grid-cols-6";

export function SeriesCard({ item, rank }: { item: SeriesItem; rank?: number }) {
  return (
    <Link href={seriesHref(item)} className="group min-w-0">
      <div className="relative border border-sky-500/30 p-0.5 transition group-hover:border-sky-300 group-hover:shadow-[0_0_18px_rgba(56,189,248,0.45)]">
        <Cover src={item.cover} proxy={item.coverProxy} alt={item.title} className="aspect-[2/3]" />
        {item.type && (
          <span className="title absolute left-0.5 top-0.5 bg-blue-700/90 px-1.5 text-[11px] text-white">{TYPE_LABEL[item.type]}</span>
        )}
        {rank && <span className="title glow absolute right-0.5 top-0.5 bg-void/90 px-2 text-lg leading-6 text-sky-200">{rank}</span>}
        <div className="absolute inset-x-0.5 bottom-0.5 flex items-end justify-between bg-gradient-to-t from-void via-void/80 to-transparent px-1.5 pb-1 pt-6 text-[11px] font-semibold">
          <span>{item.latest !== undefined ? `Ch. ${item.latest}` : "Baca"}</span>
          {!!item.rating && (
            <span className="flex items-center gap-0.5 text-sky-300">
              <Icon name="star" filled className="size-3" />
              {item.rating.toFixed(1)}
            </span>
          )}
        </div>
      </div>
      <h3 className="mt-1.5 line-clamp-2 text-[13px] font-semibold leading-snug text-blue-50 group-hover:text-sky-300">{item.title}</h3>
      <p className="mt-0.5 truncate text-[11px] text-blue-300/70">
        {sourceName(item.source)}
        {item.status ? ` · ${STATUS_LABEL[item.status]}` : ""}
      </p>
    </Link>
  );
}

export function GridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <div className={GRID}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="skeleton aspect-[2/3]" />
      ))}
    </div>
  );
}

export function SectionTitle({ children, href, icon }: { children: React.ReactNode; href?: string; icon: Parameters<typeof Icon>[0]["name"] }) {
  return (
    <div className="mb-3 flex items-center gap-2 border-b border-sky-500/30 pb-1.5">
      <Icon name={icon} className="size-5 text-sky-300" />
      <h2 className="title glow text-xl text-white">{children}</h2>
      {href && (
        <Link href={href} className="title ml-auto flex items-center text-sm text-sky-300 hover:text-white">
          Semua <Icon name="right" className="size-4" />
        </Link>
      )}
    </div>
  );
}
