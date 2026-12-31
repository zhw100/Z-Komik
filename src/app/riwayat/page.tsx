import type { Metadata } from "next";
import { HistoryView } from "@/components/LibraryViews";

export const metadata: Metadata = { title: "Riwayat" };

export default function Page() {
  return <HistoryView />;
}
