import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { eq, lt } from "drizzle-orm";
import { db } from "@/db";
import { sourceCache } from "@/db/schema";

export const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";

/** Ambil teks dari sumber dengan batas waktu dan satu kali percobaan ulang. */
export async function getText(url: string, referer?: string, timeout = 10000): Promise<string> {
  let last: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { "user-agent": UA, "accept-language": "id,en;q=0.8", ...(referer ? { referer } : {}) },
        signal: AbortSignal.timeout(timeout),
        cache: "no-store",
      });
      if (res.ok) return await res.text();
      last = new Error(`HTTP ${res.status} dari ${new URL(url).host}`);
      if (res.status < 500 && res.status !== 429) break;
    } catch (e) {
      last = e;
    }
  }
  throw last;
}

export const getJson = async <T>(url: string, referer?: string) => JSON.parse(await getText(url, referer)) as T;

type Entry = { at: number; value: unknown };
const memory = new Map<string, Entry>();
const inflight = new Map<string, Promise<unknown>>();

function remember(key: string, entry: Entry) {
  memory.delete(key);
  memory.set(key, entry);
  if (memory.size > 800) memory.delete(memory.keys().next().value!);
}

async function readDb(key: string): Promise<Entry | undefined> {
  try {
    const [row] = await db.select().from(sourceCache).where(eq(sourceCache.key, key)).limit(1);
    return row ? { at: row.updatedAt.getTime(), value: row.value } : undefined;
  } catch {
    return undefined;
  }
}

async function writeDb(key: string, value: unknown) {
  try {
    const updatedAt = new Date();
    await db
      .insert(sourceCache)
      .values({ key, value, updatedAt })
      .onConflictDoUpdate({ target: sourceCache.key, set: { value, updatedAt } });
    // sesekali buang cache lama agar database tidak terus membesar
    if (Math.random() < 0.01) await db.delete(sourceCache).where(lt(sourceCache.updatedAt, new Date(Date.now() - 14 * 86400_000)));
  } catch {
    // cache bersifat opsional
  }
}

/**
 * Stale-while-revalidate: data segar langsung dipakai, data lama disajikan seketika
 * sambil diperbarui di belakang, dan dipakai sebagai cadangan bila sumber gagal.
 */
export async function cached<T>(
  key: string,
  ttlSeconds: number,
  load: () => Promise<T>,
  maxStaleSeconds = 7 * 86400,
): Promise<T> {
  let entry = memory.get(key);
  if (!entry) {
    entry = await readDb(key);
    if (entry) remember(key, entry);
  }

  const refresh = () => {
    let p = inflight.get(key) as Promise<T> | undefined;
    if (!p) {
      p = load()
        .then((value) => {
          remember(key, { at: Date.now(), value });
          void writeDb(key, value);
          return value;
        })
        .finally(() => inflight.delete(key));
      inflight.set(key, p);
    }
    return p;
  };

  if (entry) {
    const age = (Date.now() - entry.at) / 1000;
    if (age < ttlSeconds) return entry.value as T;
    if (age < maxStaleSeconds) {
      refresh().catch(() => {});
      return entry.value as T;
    }
  }
  return refresh();
}

const SECRET = process.env.IMG_SECRET || process.env.DATABASE_URL || "z-komik";

const sign = (url: string) => createHmac("sha256", SECRET).update(url).digest("base64url").slice(0, 24);

/** URL proxy bertanda tangan: hanya gambar yang diberikan server ini yang bisa di-proxy. */
export const proxied = (url: string) => `/api/img?u=${encodeURIComponent(url)}&s=${sign(url)}`;

export function verifySignature(url: string, signature: string) {
  const a = Buffer.from(sign(url));
  const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}
