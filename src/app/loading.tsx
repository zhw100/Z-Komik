import { GridSkeleton } from "@/components/SeriesCard";

export default function Loading() {
  return (
    <div className="mx-auto max-w-6xl space-y-4 p-1">
      <p className="title glow text-center text-sky-200">Memuat data...</p>
      <GridSkeleton />
    </div>
  );
}
