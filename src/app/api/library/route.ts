
import { and, desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { bookmarks, readingHistory } from "@/db/schema";
import { isSource } from "@/lib/types";
import { validSlug } from "@/lib/server/validate";

export const dynamic = "force-dynamic";

const device = (req: NextRequest) => {
  const id = req.headers.get("x-device") ?? "";
  return /^[a-zA-Z0-9-]{16,64}$/.test(id) ? id : null;
};
const bad = () => NextResponse.json({ error: "Permintaan tidak valid" }, { status: 400 });
const text = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : null);

export async function GET(req: NextRequest) {
  const deviceId = device(req);
  if (!deviceId) return bad();
  const [marks, history] = await Promise.all([
    db.select().from(bookmarks).where(eq(bookmarks.deviceId, deviceId)).orderBy(desc(bookmarks.createdAt)),
    db
      .select()
      .from(readingHistory)
      .where(eq(readingHistory.deviceId, deviceId))
      .orderBy(desc(readingHistory.updatedAt))
      .limit(300),
  ]);
  return NextResponse.json({ bookmarks: marks, history });
}

export async function POST(req: NextRequest) {
  const deviceId = device(req);
  const body = await req.json().catch(() => null);
  if (!deviceId || !body || !isSource(body.source) || !validSlug(body.seriesId) || !text(body.title, 300)) return bad();
  const base = {
    deviceId,
    source: body.source as string,
    seriesId: body.seriesId as string,
    title: text(body.title, 300)!,
    cover: text(body.cover, 2000),
    coverProxy: typeof body.coverProxy === "string" && body.coverProxy.startsWith("/api/img?") ? text(body.coverProxy, 3000) : null,
    type: text(body.type, 10),
  };

  if (body.kind === "bookmark") {
    await db.insert(bookmarks).values(base).onConflictDoNothing();
  } else if (body.kind === "history" && validSlug(body.chapterId)) {
    const progress = {
      chapterId: body.chapterId as string,
      chapterNumber: Number.isFinite(body.chapterNumber) ? Number(body.chapterNumber) : null,
      page: Math.max(1, Math.min(2000, Math.floor(Number(body.page) || 1))),
      totalPages: Math.max(1, Math.min(2000, Math.floor(Number(body.totalPages) || 1))),
      updatedAt: new Date(),
    };
    await db
      .insert(readingHistory)
      .values({ ...base, ...progress })
      .onConflictDoUpdate({
        target: [readingHistory.deviceId, readingHistory.source, readingHistory.seriesId],
        set: { title: base.title, cover: base.cover, coverProxy: base.coverProxy, type: base.type, ...progress },
      });
  } else return bad();
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const deviceId = device(req);
  const p = req.nextUrl.searchParams;
  const kind = p.get("kind");
  if (!deviceId || (kind !== "bookmark" && kind !== "history")) return bad();
  const table = kind === "bookmark" ? bookmarks : readingHistory;
  const source = p.get("source");
  const seriesId = p.get("seriesId");
  await db
    .delete(table)
    .where(
      source && seriesId
        ? and(eq(table.deviceId, deviceId), eq(table.source, source), eq(table.seriesId, seriesId))
        : eq(table.deviceId, deviceId),
    );
  return NextResponse.json({ ok: true });
}
