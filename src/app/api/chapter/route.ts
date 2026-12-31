import { NextRequest, NextResponse } from "next/server";
import { getPages } from "@/lib/server/sources";
import { slugParam, validSlug } from "@/lib/server/validate";
import { isSource } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const source = p.get("source") ?? "";
  const id = slugParam(p.get("id") ?? "");
  const chapter = slugParam(p.get("chapter") ?? "");
  if (!isSource(source) || !validSlug(id) || !validSlug(chapter)) {
    return NextResponse.json({ error: "Permintaan tidak valid" }, { status: 400 });
  }
  try {
    return NextResponse.json({ pages: await getPages(source, id, chapter) });
  } catch (e) {
    console.error("chapter", source, id, chapter, e);
    return NextResponse.json({ error: "Halaman chapter gagal dimuat dari sumber" }, { status: 502 });
  }
}
