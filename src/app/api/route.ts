
import { NextRequest, NextResponse } from "next/server";
import { listSeries, parseQuery } from "@/lib/server/sources";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { source, chapters, query } = parseQuery(req.nextUrl.searchParams);
  return NextResponse.json(await listSeries(source, query, chapters));
}
