import { listSeries } from "@/lib/server/sources";
import type { ComicType, SortKey } from "@/lib/types";
import { GRID, SeriesCard } from "./SeriesCard";

export async function SeriesSection({
  type = "",
  sort,
  limit = 6,
  ranked = false,
}: {
  type?: ComicType | "";
  sort: SortKey;
  limit?: number;
  ranked?: boolean;
}) {
  const { items } = await listSeries("all", { q: "", type, status: "", genres: [], sort, page: 1 }, [], 7000);
  if (!items.length) {
    return (
      <p className="panel p-4 text-sm">
        Sumber sedang lambat merespons. <a href="" className="text-sky-300 underline">Muat ulang</a>
      </p>
    );
  }
  return (
    <div className={GRID}>
      {items.slice(0, limit).map((item, i) => (
        <SeriesCard key={`${item.source}/${item.id}`} item={item} rank={ranked ? i + 1 : undefined} />
      ))}
    </div>
  );
}
