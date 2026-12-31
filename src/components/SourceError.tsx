"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Icon } from "./Icons";

export function SourceError({ message, back }: { message: string; back: { href: string; label: string } }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  return (
    <div className="panel mx-auto my-8 max-w-md space-y-4 p-6 text-center">
      <Icon name="alert" className="mx-auto size-10 text-sky-300" />
      <h1 className="title glow text-2xl">Peringatan Sistem</h1>
      <p className="text-sm text-blue-200">{message}</p>
      <div className="flex flex-wrap justify-center gap-2">
        <button className="btn btn-primary" disabled={busy} onClick={() => start(() => router.refresh())}>
          <Icon name="refresh" className="size-4" /> {busy ? "Memuat..." : "Coba lagi"}
        </button>
        <Link className="btn" href={back.href}>{back.label}</Link>
      </div>
    </div>
  );
}
