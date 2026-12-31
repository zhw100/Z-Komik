import "server-only";

export const validSlug = (s: string | null | undefined): s is string =>
  !!s && s.length <= 200 && /^[A-Za-z0-9_%.~!'()-]+$/.test(s) && !/^\.+$/.test(s) && !/%2f|%5c/i.test(s);

export function safeDecode(s: string) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

/** Slug dari URL; karakter non-ASCII dikembalikan ke bentuk ter-encode. */
export const slugParam = (s: string) => encodeURIComponent(safeDecode(s));
