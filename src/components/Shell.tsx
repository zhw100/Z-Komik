"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, IconName, Logo } from "./Icons";
import { useApp } from "./Providers";

const NAV: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "Beranda", icon: "home" },
  { href: "/jelajah", label: "Jelajah", icon: "compass" },
  { href: "/bookmark", label: "Bookmark", icon: "bookmark" },
  { href: "/riwayat", label: "Riwayat", icon: "history" },
  { href: "/unduh", label: "Unduh", icon: "download" },
];

const CATEGORIES = [
  { href: "/populer", label: "Populer" },
  { href: "/tipe/manhwa", label: "Manhwa" },
  { href: "/tipe/manga", label: "Manga" },
  { href: "/tipe/manhua", label: "Manhua" },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { jobs } = useApp();
  const busy = jobs.filter((j) => j.status === "running" || j.status === "queued").length;
  if (path.startsWith("/baca/")) return <>{children}</>;
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  const badge = (href: string) =>
    href === "/unduh" && busy > 0 ? (
      <span className="absolute -right-1.5 -top-1.5 min-w-4 rounded-full bg-sky-400 px-1 text-center text-[10px] font-bold text-void">{busy}</span>
    ) : null;

  return (
    <div className="pb-24 md:pb-8">
      <header className="sticky top-0 z-30 border-b border-sky-500/30 bg-void/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-3 py-2.5">
          <Link href="/" className="flex items-center gap-2">
            <Logo />
            <span className="leading-none">
              <span className="title glow block text-2xl text-white">Z-Komik</span>
              <span className="text-[11px] tracking-wide text-sky-300">By: Zahwa_renZ</span>
            </span>
          </Link>
          <nav className="ml-6 hidden gap-1 md:flex">
            {NAV.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className={`title relative flex items-center gap-1.5 border-b-2 px-3 py-2 ${active(n.href) ? "border-sky-300 text-white" : "border-transparent text-blue-300 hover:text-white"}`}
              >
                <Icon name={n.icon} className="size-4" />
                {n.label}
                {badge(n.href)}
              </Link>
            ))}
          </nav>
          <Link href="/jelajah" aria-label="Cari komik" className="ml-auto border border-sky-500/40 p-2 text-sky-200 hover:bg-blue-900">
            <Icon name="search" />
          </Link>
        </div>
        <div className="no-scrollbar mx-auto flex max-w-6xl gap-2 overflow-x-auto px-3 pb-2">
          {CATEGORIES.map((c) => (
            <Link key={c.href} href={c.href} className="chip title" aria-pressed={active(c.href)}>
              {c.label}
            </Link>
          ))}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-3 py-4">{children}</main>

      <footer className="mx-auto max-w-6xl px-3 py-4 text-center text-xs text-blue-300/60">
        Z-Komik · By: Zahwa_renZ · Konten berasal dari situs sumber; hak cipta milik kreator dan penerbit masing-masing.
      </footer>

      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-sky-500/40 bg-void/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        {NAV.map((n) => (
          <Link
            key={n.href}
            href={n.href}
            className={`title flex flex-col items-center gap-0.5 py-2 text-[11px] ${active(n.href) ? "glow bg-blue-900/50 text-sky-200" : "text-blue-400"}`}
          >
            <span className="relative">
              <Icon name={n.icon} />
              {badge(n.href)}
            </span>
            {n.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
