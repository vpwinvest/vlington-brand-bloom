import type { ExtractedDoc } from "../../../supabase/functions/_shared/erp/invoice.ts";
import { parseAtQr } from "../../../supabase/functions/_shared/erp/invoice.ts";

/** Procura o QR fiscal num PDF ou fotografia. Tudo no dispositivo, sem enviar nada. */
export async function readQr(file: File): Promise<Partial<ExtractedDoc> | null> {
  const jsQR = (await import("jsqr")).default;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const scan = () => {
    const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const hit = jsQR(data, width, height);
    return hit ? parseAtQr(hit.data) : null;
  };
  if (file.type !== "application/pdf") {
    const bmp = await createImageBitmap(file);
    for (const max of [1600, 2600, 1000]) {
      const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
      canvas.width = Math.round(bmp.width * k); canvas.height = Math.round(bmp.height * k);
      ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
      const r = scan(); if (r) return r;
    }
    return null;
  }
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
  const task = pdfjs.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false });
  const pdf = await task.promise;
  try {
    const n = pdf.numPages, pages = [...new Set([1, n, 2, n - 1])].filter((p) => p >= 1 && p <= n);
    for (const p of pages) {
      const page = await pdf.getPage(p);
      for (const scale of [2, 3.5]) {
        const viewport = page.getViewport({ scale });
        canvas.width = viewport.width; canvas.height = viewport.height;
        await page.render({ canvasContext: ctx, viewport }).promise;
        const r = scan(); if (r) return r;
      }
    }
    return null;
  } finally { await task.destroy(); }
}
