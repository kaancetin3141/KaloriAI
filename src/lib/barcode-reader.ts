"use client";

/**
 * Kameradan barkod okuma. iPhone'un tarayıcısında BarcodeDetector yoktur; orada
 * ZXing (public/barcode) kullanılır. Görüntü cihazdan çıkmaz.
 */
export type BarcodeReader = (video: HTMLVideoElement) => Promise<string | null>;

interface NativeDetector {
  detect(source: CanvasImageSource): Promise<{ rawValue: string }[]>;
}
interface ZXing {
  prepareZXingModule(o: { overrides: { locateFile: (path: string) => string }; fireImmediately: boolean }): unknown;
  readBarcodes(img: ImageData, o: { formats: string[]; maxNumberOfSymbols: number; tryHarder: boolean }): Promise<{ text: string; isValid: boolean }[]>;
}
type BarcodeWindow = Window & {
  BarcodeDetector?: { new (o: { formats: string[] }): NativeDetector; getSupportedFormats?: () => Promise<string[]> };
  ZXingWASM?: ZXing;
};

const digits = (s: string | undefined) => {
  const d = (s ?? "").replace(/\D/g, "");
  return d.length >= 6 && d.length <= 14 ? d : null;
};

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const el = document.createElement("script");
    el.src = src;
    el.onload = () => resolve();
    el.onerror = () => {
      el.remove();
      reject(new Error("BARCODE_ENGINE"));
    };
    document.head.append(el);
  });
}

export async function createBarcodeReader(): Promise<BarcodeReader> {
  const w = window as BarcodeWindow;
  const formats = (await w.BarcodeDetector?.getSupportedFormats?.().catch(() => [])) ?? [];
  if (w.BarcodeDetector && formats.includes("ean_13")) {
    const native = new w.BarcodeDetector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e"].filter((f) => formats.includes(f)) });
    return async (video) => digits((await native.detect(video))[0]?.rawValue);
  }

  if (!w.ZXingWASM) await loadScript("/barcode/zxing-3.1.9.js");
  const zxing = w.ZXingWASM!;
  await zxing.prepareZXingModule({ overrides: { locateFile: () => "/barcode/zxing-3.1.9.wasm" }, fireImmediately: true });
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  return async (video) => {
    const scale = Math.min(1, 1280 / video.videoWidth);
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const found = await zxing.readBarcodes(ctx.getImageData(0, 0, canvas.width, canvas.height), {
      formats: ["EAN13", "EAN8", "UPCA", "UPCE"],
      maxNumberOfSymbols: 1,
      tryHarder: true,
    });
    return digits(found.find((f) => f.isValid)?.text);
  };
}
