import type { Metadata } from "next";
import { BookmarkView } from "@/components/LibraryViews";

export const metadata: Metadata = { title: "Bookmark" };

export default function Page() {
  return <BookmarkView />;
}
