import type { Metadata } from "next";
import { Explorer } from "@/components/Explorer";
import { parseQuery } from "@/lib/server/sources";

export const metadata: Metadata = { title: "Jelajah" };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const entries = Object.entries(await searchParams).flatMap(([k, v]) => (typeof v === "string" ? [[k, v]] : []));
  const { source, chapters, query } = parseQuery(new URLSearchParams(entries));
  const { q, type, status, sort, genres } = query;
  return <Explorer key={entries.join()} initial={{ q, source, type, status, sort, genres, chapters }} />;
}
