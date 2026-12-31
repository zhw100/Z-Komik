import type { ReaderPage } from "@/lib/types";

async function fetchImage(page: ReaderPage): Promise<ImageBitmap | null> {
  for (const url of [page.proxy, page.proxy, page.src]) {
    try {
      const res = await fetch(url, url === page.src ? { referrerPolicy: "no-referrer" } : undefined);
      if (res.ok) return await createImageBitmap(await res.blob());
    } catch {
      // coba cara berikutnya
    }
  }
  return null;
}

const MAX_WIDTH = 1000;
const MAX_SLICE = 3000;

/** Membuat PDF di perangkat: satu gambar komik menjadi satu (atau beberapa) halaman PDF. */
export async function buildPdf(
  chapters: { pages: () => Promise<ReaderPage[]> }[],
  onProgress: (fraction: number) => void,
) {
  const { jsPDF } = await import("jspdf");
  let doc: InstanceType<typeof jsPDF> | null = null;
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d")!;
  let total = 0;
  let failed = 0;

  const addPage = (width: number, height: number) => {
    const orientation = width > height ? "l" : "p";
    if (!doc) doc = new jsPDF({ unit: "px", format: [width, height], orientation, compress: true, hotfixes: ["px_scaling"] });
    else doc.addPage([width, height], orientation);
  };

  for (let c = 0; c < chapters.length; c++) {
    const pages = await chapters[c].pages();
    for (let i = 0; i < pages.length; i += 4) {
      const images = await Promise.all(pages.slice(i, i + 4).map(fetchImage));
      for (const image of images) {
        total++;
        if (!image) {
          failed++;
          addPage(800, 400);
          doc!.text(`Halaman ${total} gagal dimuat dari sumber`, 40, 200);
          continue;
        }
        const scale = Math.min(1, MAX_WIDTH / image.width);
        const width = Math.round(image.width * scale);
        const fullHeight = Math.round(image.height * scale);
        for (let top = 0; top < fullHeight; top += MAX_SLICE) {
          const height = Math.min(MAX_SLICE, fullHeight - top);
          canvas.width = width;
          canvas.height = height;
          context.fillStyle = "#fff";
          context.fillRect(0, 0, width, height);
          context.drawImage(image, 0, -top, width, fullHeight);
          const blob = await new Promise<Blob>((resolve, reject) =>
            canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Gagal memproses gambar"))), "image/jpeg", 0.86),
          );
          addPage(width, height);
          doc!.addImage(new Uint8Array(await blob.arrayBuffer()), "JPEG", 0, 0, width, height, undefined, "FAST");
        }
        image.close();
      }
      onProgress((c + Math.min(1, (i + 4) / pages.length)) / chapters.length);
    }
  }
  if (!doc || failed === total) throw new Error("Tidak ada halaman yang berhasil diunduh");
  return { blob: (doc as InstanceType<typeof jsPDF>).output("blob"), pages: total, failed };
}
