import Link from "next/link";

export default function NotFound() {
  return (
    <div className="panel mx-auto my-10 max-w-md space-y-4 p-6 text-center">
      <h1 className="title glow text-3xl">404</h1>
      <p className="text-sm">Dungeon yang kamu cari tidak ditemukan.</p>
      <Link className="btn btn-primary" href="/">Kembali ke Beranda</Link>
    </div>
  );
}
