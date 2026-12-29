"use client";

import { fillGaps, parseLabel, type LabelReading } from "./label-parse";

/**
 * Besin etiketini fotoğraftan okur. Metin tanıma (Tesseract, public/ocr) telefonda
 * çalışır; fotoğraf cihazdan çıkmaz. Dosyalar ilk kullanımda bir kez iner.
 */
interface OcrWorker {
  setParameters(p: Record<string, string>): Promise<unknown>;
  recognize(image: HTMLCanvasElement, opts?: { rotateAuto?: boolean }): Promise<{ data: { text: string } }>;
  terminate(): Promise<unknown>;
}
interface Tesseract {
  default: {
    createWorker(
      lang: string,
      oem: number,
      opts: { workerPath: string; corePath: string; langPath: string; workerBlobURL: boolean; logger?: (m: { status: string; progress: number }) => void }
    ): Promise<OcrWorker>;
  };
}

const MODULE_URL = "/ocr/tesseract-7.0.0.mjs";
const MAX_SIDE = 2000;

/** Gri tonlama ve yerel kontrast: gölgeli, renkli zeminli etiketlerde yazı belirginleşir. */
async function prepare(blob: Blob): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(blob, { imageOrientation: "from-image" });
  const side = Math.max(bmp.width, bmp.height);
  const scale = Math.min(MAX_SIDE / side, side < 1000 ? 2 : 1);
  const w = Math.round(bmp.width * scale);
  const h = Math.round(bmp.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const img = ctx.getImageData(0, 0, w, h);
  const px = img.data;
  const gray = new Float32Array(w * h);
  for (let k = 0; k < gray.length; k++) gray[k] = 0.299 * px[k * 4] + 0.587 * px[k * 4 + 1] + 0.114 * px[k * 4 + 2];

  // Bütünleşik görüntü ile çevre ortalaması
  const sum = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      row += gray[y * w + x];
      sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1] + row;
    }
  }
  const rad = Math.max(12, Math.round(Math.min(w, h) / 24));
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - rad);
    const y1 = Math.min(h, y + rad + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - rad);
      const x1 = Math.min(w, x + rad + 1);
      const mean = (sum[y1 * (w + 1) + x1] - sum[y0 * (w + 1) + x1] - sum[y1 * (w + 1) + x0] + sum[y0 * (w + 1) + x0]) / ((y1 - y0) * (x1 - x0));
      const v = Math.max(0, Math.min(255, 215 + (gray[y * w + x] - mean) * 2.2));
      const o = (y * w + x) * 4;
      px[o] = px[o + 1] = px[o + 2] = v;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

const score = (r: LabelReading) => Object.keys(r.values).length + (r.consistent ? 3 : 0) + (r.basisKnown ? 1 : 0);

export async function readLabel(blob: Blob, onProgress?: (percent: number) => void): Promise<LabelReading> {
  const canvas = await prepare(blob);
  const mod = (await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ MODULE_URL)) as Tesseract;
  const worker = await mod.default.createWorker("tur", 1, {
    workerPath: "/ocr/worker-7.0.0.js",
    corePath: "/ocr/core-7.0.0.wasm.js",
    langPath: "/ocr",
    workerBlobURL: false,
    logger: (m) => m.status === "recognizing text" && onProgress?.(Math.round(m.progress * 100)),
  });
  try {
    let best: LabelReading | undefined;
    // 6: tek blok tablo; 4: sütunlu metin; 11: dağınık yazı. İlk tutarlı okumada durulur.
    for (const mode of ["6", "4", "11"]) {
      await worker.setParameters({ tessedit_pageseg_mode: mode, preserve_interword_spaces: "1" });
      const { data } = await worker.recognize(canvas, { rotateAuto: mode !== "11" });
      const reading = parseLabel(data.text);
      if (!best) best = reading;
      else {
        const [first, second] = score(reading) > score(best) ? [reading, best] : [best, reading];
        best = first.consistent ? first : fillGaps(first, second);
      }
      if (best?.consistent && best.basisKnown) break;
    }
    return best!;
  } finally {
    await worker.terminate();
  }
}
