"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="panel mx-auto my-10 max-w-md space-y-4 p-6 text-center">
      <h1 className="title glow text-2xl">Terjadi Gangguan</h1>
      <p className="text-sm">Halaman ini gagal dimuat.</p>
      <button className="btn btn-primary" onClick={reset}>Coba lagi</button>
    </div>
  );
}
