import type { Metadata } from "next";
import { DownloadView } from "@/components/LibraryViews";

export const metadata: Metadata = { title: "Unduh" };

export default function Page() {
  return <DownloadView />;
}
