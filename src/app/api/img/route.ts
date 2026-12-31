import { NextRequest } from "next/server";
import { UA, verifySignature } from "@/lib/server/http";

export const dynamic = "force-dynamic";

const PRIVATE = /^(localhost|.*\.local|\d+\.\d+\.\d+\.\d+|\[.*\])$/i;

export async function GET(req: NextRequest) {
  const url = req.nextUrl.searchParams.get("u") ?? "";
  const signature = req.nextUrl.searchParams.get("s") ?? "";
  if (!url || !verifySignature(url, signature)) return new Response("Ditolak", { status: 403 });

  let target: URL;
  try {
    target = new URL(url);
  } catch {
    return new Response("URL tidak valid", { status: 400 });
  }
  if (!/^https?:$/.test(target.protocol) || PRIVATE.test(target.hostname)) return new Response("Ditolak", { status: 403 });

  // Sebagian CDN menuntut referer situsnya, sebagian lagi menolaknya.
  const host = target.hostname;
  const referer = host.includes("kiryuu")
    ? "https://v8.kiryuu.to/"
    : host.includes("mangaku") || host.includes("komiku")
      ? "https://komiku.to/"
      : host.includes("lumos") || host.includes("imgsvr")
        ? "https://01.lumosgg.top/"
        : undefined;

  for (const ref of [referer, referer ? undefined : `${target.origin}/`]) {
    try {
      const res = await fetch(target, {
        headers: { "user-agent": UA, accept: "image/avif,image/webp,image/*,*/*;q=0.8", ...(ref ? { referer: ref } : {}) },
        signal: AbortSignal.timeout(20000),
        cache: "no-store",
      });
      const type = res.headers.get("content-type") ?? "";
      if (!res.ok || !(type.startsWith("image/") || type === "application/octet-stream")) continue;
      return new Response(res.body, {
        headers: {
          "content-type": type,
          "cache-control": "public, max-age=604800, immutable",
          "x-content-type-options": "nosniff",
          "content-security-policy": "default-src 'none'; sandbox",
        },
      });
    } catch {
      // coba referer berikutnya
    }
  }
  return new Response("Gambar tidak tersedia", { status: 502 });
}

