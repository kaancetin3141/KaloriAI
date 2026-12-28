/**
 * KaloriAI — Yerli Görü Motoru: tarayıcıda çalışan yiyecek tanıma.
 *
 * Model ve çalıştırıcı (ONNX Runtime Web, public/ort) kendi sunucumuzdan bir
 * kez indirilir, service worker önbelleğinde kalır. Fotoğraf cihazdan çıkmaz.
 */
import { EMBEDDING_SIZE, INPUT_SIZE, interpret, type Prediction } from "./predict";

const ORT_URL = "/ort/ort-1.31.1.mjs";
const WASM_URL = "/ort/ort-1.31.1.wasm.gz";
const MODEL_URL = "/models/food-v1.onnx";

/** ONNX Runtime Web'in burada kullanılan kısmı (paket yerine public/ort'tan yüklenir) */
interface OrtTensor {
  data: Float32Array;
}
interface OrtSession {
  run(feeds: Record<string, OrtTensor>): Promise<Record<string, OrtTensor>>;
}
interface Ort {
  env: { wasm: { numThreads: number; wasmBinary: ArrayBuffer } };
  Tensor: new (type: "float32", data: Float32Array, dims: number[]) => OrtTensor;
  InferenceSession: { create(model: ArrayBuffer): Promise<OrtSession> };
}

async function fetchBytes(url: string): Promise<ArrayBuffer> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.arrayBuffer();
}

async function gunzip(gz: ArrayBuffer): Promise<ArrayBuffer> {
  const bytes = new Uint8Array(gz);
  // Aradaki bir sunucu dosyayı "Content-Encoding: gzip" ile sunarsa tarayıcı zaten açmıştır
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return gz;
  if (typeof DecompressionStream !== "undefined") {
    return new Response(new Blob([gz]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  }
  const { gunzipSync } = await import("fflate");
  return gunzipSync(bytes).slice().buffer;
}

let loading: Promise<{ ort: Ort; session: OrtSession }> | null = null;

/** Modeli hazırlar; ekran açılırken çağrılırsa kullanıcı fotoğrafı seçene dek iner. */
export function loadEngine() {
  loading ??= (async () => {
    const [ort, wasm, model] = await Promise.all([
      import(/* webpackIgnore: true */ /* turbopackIgnore: true */ ORT_URL) as Promise<Ort>,
      fetchBytes(WASM_URL).then(gunzip),
      fetchBytes(MODEL_URL),
    ]);
    ort.env.wasm.numThreads = 1; // çoklu iş parçacığı COOP/COEP başlıkları ister
    ort.env.wasm.wasmBinary = wasm;
    return { ort, session: await ort.InferenceSession.create(model) };
  })().catch((e) => {
    loading = null; // bağlantı koptuysa sonraki denemede yeniden indir
    throw e;
  });
  return loading;
}

/** Fotoğrafın ortasındaki kareyi model girdisine (RGB, 0-255) çevirir. */
async function toInput(blob: Blob): Promise<Float32Array> {
  const bmp = await createImageBitmap(blob, { imageOrientation: "from-image" });
  try {
    const side = Math.min(bmp.width, bmp.height);
    const canvas = document.createElement("canvas");
    canvas.width = INPUT_SIZE;
    canvas.height = INPUT_SIZE;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("canvas");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(
      bmp,
      (bmp.width - side) / 2,
      (bmp.height - side) / 2,
      side,
      side,
      0,
      0,
      INPUT_SIZE,
      INPUT_SIZE
    );
    const { data } = ctx.getImageData(0, 0, INPUT_SIZE, INPUT_SIZE);
    const out = new Float32Array(INPUT_SIZE * INPUT_SIZE * 3);
    for (let i = 0, j = 0; i < data.length; i += 4) {
      out[j++] = data[i];
      out[j++] = data[i + 1];
      out[j++] = data[i + 2];
    }
    return out;
  } finally {
    bmp.close();
  }
}

export async function recognize(blob: Blob): Promise<Prediction> {
  const [{ ort, session }, input] = await Promise.all([loadEngine(), toInput(blob)]);
  const out = await session.run({
    image: new ort.Tensor("float32", input, [1, INPUT_SIZE, INPUT_SIZE, 3]),
  });
  if (out.embedding.data.length !== EMBEDDING_SIZE) throw new Error("model sürümü uyumsuz");
  return interpret(out.logits.data, out.embedding.data);
}
