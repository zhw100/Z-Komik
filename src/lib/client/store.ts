export type SavedPdf = {
  key: string;
  source: string;
  seriesId: string;
  title: string;
  label: string;
  fileName: string;
  pages: number;
  size: number;
  createdAt: number;
  blob: Blob;
};

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("z-komik", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("pdf", { keyPath: "key" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("pdf", mode);
    const req = work(tx.objectStore("pdf"));
    tx.oncomplete = () => {
      db.close();
      resolve(req.result as T);
    };
    tx.onerror = tx.onabort = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export const savePdf = (pdf: SavedPdf) => run<IDBValidKey>("readwrite", (s) => s.put(pdf));
export const allPdfs = () => run<SavedPdf[]>("readonly", (s) => s.getAll());
export const deletePdf = (key: string) => run<undefined>("readwrite", (s) => s.delete(key));

export function saveFile(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
