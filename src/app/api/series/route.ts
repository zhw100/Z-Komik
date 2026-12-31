import { NextRequest, NextResponse } from "next/server";
import { getSeries } from "@/lib/server/sources";
import { slugParam, validSlug } from "@/lib/server/validate";
import { isSource } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const source = req.nextUrl.searchParams.get("source") ?? "";
  const id = slugParam(req.nextUrl.searchParams.get("id") ?? "");
  if (!isSource(source) || !validSlug(id)) return NextResponse.json({ error: "Permintaan tidak valid" }, { status: 400 });
  try {
    return NextResponse.json(await getSeries(source, id));
  } catch (e) {
    console.error("series", source, id, e);
    return NextResponse.json({ error: "Sumber sedang tidak bisa dihubungi" }, { status: 502 });
  }
}
