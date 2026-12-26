/**
 * KaloriAI — Yerli Görü Motoru: Özellik Çıkarma (API'siz, offline).
 *
 * Bulut AI'sı olmadan fotoğraftan kalori hesaplamanın 1. aşaması:
 * klasik computer vision ile yemek bölgesi segmentasyonu + renk/doku
 * "parmak izi" çıkarımı. Tamamen saf TypeScript matematiktir — DOM da
 * Node API'si de kullanmaz; tarayıcı (canvas ImageData) ve sunucu
 * (çözülen piksel buffer) için birebir aynı sonuçları üretir.
 *
 * Boru hattı:
 *   1) RGB→HSV dönüşümü + gri tonlama + Sobel yerel kenar haritası
 *   2) Nötr/doygun/koyu piksel sınıflandırması
 *   3) Kenardan BFS taşma dolgusu ile arka plan (masa + tabak yüzeyi) bulma
 *      — beyaz yemekler (pilav, yoğurt) dokuları (kenar yoğunluğu) sayesinde
 *      "baraj" görevi görür ve arka plana karışmaz
 *   4) Tabak algılama (çerçeveye değen geniş nötr halka) + doluluk oranı
 *   5) Global istatistikler: hue histogramı (12 kutu), nötr oranı, parlaklık,
 *      kenar yoğunluğu
 *   6) k-means (k=3) ile baskın renk kümeleri + küme bazlı histogramlar
 *      (tek tabakta birden çok yemek ayrıştırılabilir)
 *
 * Deterministiktir: aynı görsel → aynı parmak izi.
 */

/** Girdi: ham RGBA pikselleri (tarayıcı canvas'ı veya sunucu çözücüsünden). */
export interface RawPixels {
  width: number;
  height: number;
  /** RGBA, uzunluk = width*height*4 */
  data: Uint8ClampedArray | Uint8Array | number[];
}

/** Bir baskın renk kümesinin kompakt tanımı. */
export interface ClusterDesc {
  /** Yemek pikselleri içindeki payı (0-1) */
  weight: number;
  /** Küme içi 12 kutulu hue histogramı (L1-normalize; doygun piksel yoksa sıfırlar) */
  hueHist: number[];
  satMean: number;
  valMean: number;
  /** Dairesel ortalama hue (derece, 0-360) */
  hueMean: number;
  /** Düşük doygunluklu beyaz/krem küme mi (pilav, yoğurt, peynir…) */
  neutral: boolean;
  /** Küme içi ortalama kenar yoğunluğu (pilav tanesi=dokulu, krema=düz) */
  edgeMean: number;
}

/** Fotoğraftan çıkarılan sayısal parmak izi (~1.5 KB JSON). */
export interface FoodFeatures {
  v: number;
  /** 12 kutulu hue histogramı — doygun pikseller, L1-normalize */
  hueHist: number[];
  /** Yemek pikselleri içinde nötr (beyaz/krem) oranı */
  neutralRatio: number;
  satMean: number;
  valMean: number;
  valStd: number;
  /** Sobel kenar yoğunluğu: dokulu yemekler (pilav, salata) yüksek */
  edgeDensity: number;
  /** Geniş nötr tabak/kase çerçevesi algılandı mı */
  plateFound: boolean;
  /** Tabaksa: yemek pikseli / (yemek + tabak yüzeyi); değilse kare doluluğu */
  plateFillRatio: number;
  /** Yemek pikselleri / toplam piksel */
  foodCoverage: number;
  /** k-means baskın renk kümeleri (≤3) */
  clusters: ClusterDesc[];
  /** Segmentasyonun yemek bulduğuna dair güven (0-1) */
  foodLikeness: number;
}

export const HUE_BINS = 12;

// ─── Temel matematik ────────────────────────────────────────────────────────

export function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

/** Hue kutu indeksi (0-11); her kutu 30°. */
export function hueBin(hDeg: number): number {
  return Math.min(HUE_BINS - 1, Math.max(0, Math.floor(hDeg / 30)));
}

/** Dairesel hue farkı (0-180). */
export function hueDist(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

function l1Norm(hist: number[]): number[] {
  const s = hist.reduce((a, b) => a + b, 0);
  return s > 0 ? hist.map((x) => x / s) : hist.map(() => 0);
}

/** Histogram kesişimi (0-1 benzerlik). */
export function histIntersection(a: number[], b: number[]): number {
  let s = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) s += Math.min(a[i], b[i]);
  return s;
}

/** Bant skorlaması: [lo,hi] içinde 1.0, dışarıda kenar genişliği kadar lineer düşer. */
export function bandScore(x: number, lo: number, hi: number, spread = 0.15): number {
  if (x >= lo && x <= hi) return 1;
  const d = x < lo ? lo - x : x - hi;
  return clamp01(1 - d / Math.max(spread, 0.02));
}

// ─── RGB→HSV ────────────────────────────────────────────────────────────────

function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255,
    gn = g / 255,
    bn = b / 255;
  const max = Math.max(rn, gn, bn),
    min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d > 0.0001) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max <= 0 ? 0 : d / max;
  return [h, s, max];
}

// ─── Piksel sınıflandırma eşikleri ─────────────────────────────────────────

const NEUTRAL_S = 0.15; // altı → beyaz/gri/krem
const NEUTRAL_V = 0.20; // üstüyle birlikte nötr
const DARK_V = 0.10; // altı → masa/arka plan karanlığı
const BG_EDGE_PASS = 0.10; // taşma dolgusunun geçebildiği kenar yumuşaklığı
const MIN_FOOD_COVERAGE = 0.005; // bu altı → "yemek yok" şüphesi

/**
 * Soluk yeşil kurtarma: gerçek salata yeşilleri çok doygun değildir
 * (sat 0.08-0.15, hue 55-160°). Bunlar "nötr beyaz" sayılırsa yeşil
 * yemekler histogramdan tamamen silinir. Hue sinyali taşıyan soluk
 * yeşiller doygun kabul edilir; arka plan taşma dolgusu yine nötr
 * sınıflamasıyla çalışır (tabak/masa hâlâ dışlanır).
 */
function isPaleGreen(sat: number, hue: number): boolean {
  return sat >= 0.08 && sat < NEUTRAL_S && hue >= 55 && hue <= 160;
}

/** Hue histogramına girebilir mi? (doygun veya soluk-yeşil) */
function hueRelevant(s: number, h: number): boolean {
  return s >= NEUTRAL_S || isPaleGreen(s, h);
}

/** Nötr piksel mi? (beyaz/krem; soluk yeşiller hariç) */
function isNeutralPx(s: number, v: number, h: number): boolean {
  return s < NEUTRAL_S && v > NEUTRAL_V && !isPaleGreen(s, h);
}

// ─── Ana çıkarma fonksiyonu ─────────────────────────────────────────────────

export function extractFeatures(img: RawPixels): FoodFeatures {
  const { width: W, height: H, data } = img;
  const N = W * H;

  // 1) HSV + gri + Sobel kenar haritası
  const hue = new Float32Array(N);
  const sat = new Float32Array(N);
  const val = new Float32Array(N);
  const gray = new Float32Array(N);
  const edge = new Float32Array(N);

  for (let i = 0; i < N; i++) {
    const r = data[i * 4],
      g = data[i * 4 + 1],
      b = data[i * 4 + 2];
    const [h, s, v] = rgbToHsv(r, g, b);
    hue[i] = h;
    sat[i] = s;
    val[i] = v;
    gray[i] = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  }

  // Sobel (|Gx|+|Gy|)/4 → 0-1
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      const gx =
        -gray[i - W - 1] - 2 * gray[i - 1] - gray[i + W - 1] +
        gray[i - W + 1] + 2 * gray[i + 1] + gray[i + W + 1];
      const gy =
        -gray[i - W - 1] - 2 * gray[i - W] - gray[i - W + 1] +
        gray[i + W - 1] + 2 * gray[i + W] + gray[i + W + 1];
      edge[i] = clamp01((Math.abs(gx) + Math.abs(gy)) / 4);
    }
  }

  // 2) Sınıflandırma (nötr tanımı soluk yeşilleri hariç tutar)
  const neutral = new Uint8Array(N);
  const dark = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    neutral[i] = isNeutralPx(sat[i], val[i], hue[i]) ? 1 : 0;
    dark[i] = val[i] < DARK_V ? 1 : 0;
  }

  // 3) Arka plan taşma dolgusu: kenar tohumlarından (nötr+az kenarlı) veya koyu
  const background = new Uint8Array(N);
  const queue = new Int32Array(N);
  let qh = 0,
    qt = 0;
  const push = (i: number) => {
    if (!background[i]) {
      background[i] = 1;
      queue[qt++] = i;
    }
  };
  for (let x = 0; x < W; x++) {
    if (dark[x] || (neutral[x] && edge[x] < BG_EDGE_PASS)) push(x);
    const b = (H - 1) * W + x;
    if (dark[b] || (neutral[b] && edge[b] < BG_EDGE_PASS)) push(b);
  }
  for (let y = 0; y < H; y++) {
    const l = y * W,
      r = y * W + W - 1;
    if (dark[l] || (neutral[l] && edge[l] < BG_EDGE_PASS)) push(l);
    if (dark[r] || (neutral[r] && edge[r] < BG_EDGE_PASS)) push(r);
  }
  while (qh < qt) {
    const i = queue[qh++];
    const x = i % W,
      y = (i / W) | 0;
    if (x > 0) {
      const j = i - 1;
      if (!background[j] && (dark[j] || (neutral[j] && edge[j] < BG_EDGE_PASS))) push(j);
    }
    if (x < W - 1) {
      const j = i + 1;
      if (!background[j] && (dark[j] || (neutral[j] && edge[j] < BG_EDGE_PASS))) push(j);
    }
    if (y > 0) {
      const j = i - W;
      if (!background[j] && (dark[j] || (neutral[j] && edge[j] < BG_EDGE_PASS))) push(j);
    }
    if (y < H - 1) {
      const j = i + W;
      if (!background[j] && (dark[j] || (neutral[j] && edge[j] < BG_EDGE_PASS))) push(j);
    }
  }

  // 4) Yemek maskesi: arka plana ait olmayan, zifiri karanlık olmayan pikseller
  let foodCount = 0;
  let foodEdgeSum = 0;
  for (let i = 0; i < N; i++) {
    if (!background[i] && val[i] >= DARK_V) {
      foodCount++;
      foodEdgeSum += edge[i];
    }
  }
  const isFood = new Uint8Array(N);
  for (let i = 0; i < N; i++) isFood[i] = !background[i] && val[i] >= DARK_V ? 1 : 0;

  const foodCoverage = N > 0 ? foodCount / N : 0;

  // Tabak algılama: arka plandaki nötr piksellerin çerçeveye yayılımı
  // (masa + geniş beyaz tabak yüzeyi). Nötr arka plan yemeği çevreliyorsa
  // porsiyon tahmini için tabak doluluk oranı kullanılabilir.
  let bgNeutralCount = 0;
  let bgDarkCount = 0;
  const borderHit = [0, 0, 0, 0]; // üst, alt, sol, sağ
  for (let i = 0; i < N; i++) {
    if (!background[i]) continue;
    if (neutral[i]) {
      bgNeutralCount++;
      const x = i % W,
        y = (i / W) | 0;
      if (y === 0) borderHit[0]++;
      if (y === H - 1) borderHit[1]++;
      if (x === 0) borderHit[2]++;
      if (x === W - 1) borderHit[3]++;
    } else if (dark[i]) bgDarkCount++;
  }
  void bgDarkCount;
  const borderTouches = borderHit.filter((c) => c >= 2).length;
  const plateFound =
    bgNeutralCount > N * 0.06 && borderTouches >= 3 && foodCoverage > MIN_FOOD_COVERAGE && foodCoverage < 0.85;

  // Doluluk: tabaksa yemeğin tabak alanına oranı, değilse kare doluluğu
  const plateFillRatio = plateFound
    ? foodCount / Math.max(1, foodCount + bgNeutralCount)
    : foodCoverage;

  // 5) Global istatistikler (yemek pikselleri üzerinden)
  const hist = new Array(HUE_BINS).fill(0);
  let satSum = 0,
    valSum = 0,
    valSqSum = 0,
    neutralFood = 0,
    satPxCount = 0;
  for (let i = 0; i < N; i++) {
    if (!isFood[i]) continue;
    satSum += sat[i];
    valSum += val[i];
    valSqSum += val[i] * val[i];
    if (neutral[i]) neutralFood++;
    if (hueRelevant(sat[i], hue[i])) {
      hist[hueBin(hue[i])]++;
      satPxCount++;
    }
  }
  const fc = Math.max(1, foodCount);
  const meanVal = valSum / fc;
  const valStd = Math.sqrt(Math.max(0, valSqSum / fc - meanVal * meanVal));

  // 6) k-means k=3 — deterministik tohumlama: parlaklık yüzdelikleri
  const clusters = kmeansClusters(img, isFood, foodCount, edge);

  // Yemek benzerliği: karede anlamlı yemek alanı + renkçe "yemeksi" olma.
  // (Tamamı nötr beyazsa yalnızca beyaz bir yüzey olabilir; doygun pay da
  // abartılı olmamalı.) Kaba ama dürüst bir güven ölçüsü.
  const satShare = satPxCount / fc;
  const neutralShare = neutralFood / fc;
  const colorPlausibility = neutralShare > 0.97 ? 0.45 : 0.35 + 0.65 * Math.min(1, Math.max(satShare, neutralShare * 0.8));
  const foodLikeness = clamp01(Math.min(1, foodCoverage / 0.02) * colorPlausibility);

  return {
    v: 1,
    hueHist: l1Norm(hist),
    neutralRatio: neutralShare,
    satMean: satSum / fc,
    valMean: meanVal,
    valStd,
    edgeDensity: foodEdgeSum / fc,
    plateFound,
    plateFillRatio,
    foodCoverage,
    clusters,
    foodLikeness,
  };
}

// ─── k-means ───────────────────────────────────────────────────────────────

function kmeansClusters(
  img: RawPixels,
  isFood: Uint8Array,
  foodCount: number,
  edge: Float32Array
): ClusterDesc[] {
  if (foodCount < 40) return [];
  const { width: W, height: H, data } = img;
  const N = W * H;

  // Örnekleme: yemek piksellerinden en fazla 4000 tanesi
  const step = Math.max(1, Math.floor(foodCount / 4000));
  const samples: number[] = []; // r,g,b üçlüleri düz dizi
  const sampleIdx: number[] = []; // kaynak piksel indeksi (kenar dokusu için)
  for (let i = 0, n = 0; i < N; i++) {
    if (!isFood[i]) continue;
    if (n++ % step !== 0) continue;
    samples.push(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
    sampleIdx.push(i);
  }
  const M = samples.length / 3;
  if (M < 30) return [];

  // Deterministik tohumlar: luminance sıralamasında 5/50/95. yüzdelikler
  const order: number[] = [];
  for (let j = 0; j < M; j++) order.push(j);
  order.sort(
    (a, b) =>
      0.299 * samples[a * 3] + 0.587 * samples[a * 3 + 1] + 0.114 * samples[a * 3 + 2] -
      (0.299 * samples[b * 3] + 0.587 * samples[b * 3 + 1] + 0.114 * samples[b * 3 + 2])
  );
  const K = 3;
  const seedIdx = [order[Math.floor(M * 0.05)], order[Math.floor(M * 0.5)], order[Math.floor(M * 0.95)]];
  const cent: number[][] = seedIdx.map((s) => [samples[s * 3], samples[s * 3 + 1], samples[s * 3 + 2]]);
  const assign = new Int32Array(M);

  for (let iter = 0; iter < 12; iter++) {
    let changed = false;
    for (let j = 0; j < M; j++) {
      let best = 0,
        bestD = Infinity;
      for (let k = 0; k < K; k++) {
        const dr = samples[j * 3] - cent[k][0];
        const dg = samples[j * 3 + 1] - cent[k][1];
        const db = samples[j * 3 + 2] - cent[k][2];
        const d = dr * dr + dg * dg + db * db;
        if (d < bestD) {
          bestD = d;
          best = k;
        }
      }
      if (assign[j] !== best) {
        assign[j] = best;
        changed = true;
      }
    }
    if (!changed && iter > 0) break;
    const sums = Array.from({ length: K }, () => [0, 0, 0, 0]); // r,g,b,count
    for (let j = 0; j < M; j++) {
      const a = assign[j];
      sums[a][0] += samples[j * 3];
      sums[a][1] += samples[j * 3 + 1];
      sums[a][2] += samples[j * 3 + 2];
      sums[a][3]++;
    }
    for (let k = 0; k < K; k++) {
      if (sums[k][3] === 0) {
        // Boş küme: merkezinden en uzak örnek ile yeniden tohumla
        let far = 0,
          farD = -1;
        for (let j = 0; j < M; j++) {
          const c = cent[assign[j]];
          const d = (samples[j * 3] - c[0]) ** 2 + (samples[j * 3 + 1] - c[1]) ** 2 + (samples[j * 3 + 2] - c[2]) ** 2;
          if (d > farD) {
            farD = d;
            far = j;
          }
        }
        cent[k] = [samples[far * 3], samples[far * 3 + 1], samples[far * 3 + 2]];
      } else {
        cent[k] = [sums[k][0] / sums[k][3], sums[k][1] / sums[k][3], sums[k][2] / sums[k][3]];
      }
    }
  }

  // Küme tanımları: ağırlık + HSV istatistikleri + küme içi hue histogramı
  const out: ClusterDesc[] = [];
  for (let k = 0; k < K; k++) {
    const pixels: number[] = [];
    for (let j = 0; j < M; j++) if (assign[j] === k) pixels.push(j);
    if (pixels.length === 0) continue;
    const weight = pixels.length / M;

    const hist = new Array(HUE_BINS).fill(0);
    let sSum = 0,
      vSum = 0,
      eSum = 0,
      sinSum = 0,
      cosSum = 0,
      satPx = 0,
      neutralPx = 0;
    for (const j of pixels) {
      const [h, s, v] = rgbToHsv(samples[j * 3], samples[j * 3 + 1], samples[j * 3 + 2]);
      sSum += s;
      vSum += v;
      eSum += edge[sampleIdx[j]];
      if (s < NEUTRAL_S && !isPaleGreen(s, h)) neutralPx++;
      else if (hueRelevant(s, h)) {
        hist[hueBin(h)]++;
        satPx++;
        const rad = (h * Math.PI) / 180;
        sinSum += Math.sin(rad);
        cosSum += Math.cos(rad);
      }
    }
    const cnt = pixels.length;
    const satMean = sSum / cnt;
    const valMean = vSum / cnt;
    let hueMean = 0;
    if (satPx > 0) {
      hueMean = ((Math.atan2(sinSum / satPx, cosSum / satPx) * 180) / Math.PI + 360) % 360;
    }
    out.push({
      weight,
      hueHist: l1Norm(hist),
      satMean,
      valMean,
      hueMean,
      neutral: satMean < 0.18 && valMean > 0.35,
      edgeMean: cnt > 0 ? eSum / cnt : 0,
    });
  }

  out.sort((a, b) => b.weight - a.weight);
  return out;
}

// ─── Öğrenme vektörü (parmak izi DB'si için kompakt gösterim) ───────────────

/** Özellikleri sabit uzunluklu vektöre indirger (kosinüs benzerliği için). */
export function featuresToVector(f: FoodFeatures): number[] {
  return [
    ...f.hueHist, // 12
    f.neutralRatio,
    f.satMean,
    f.valMean,
    f.edgeDensity,
  ].map((x) => clamp01(x));
}

export function cosineSim(a: number[], b: number[]): number {
  let dot = 0,
    na = 0,
    nb = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (na <= 0 || nb <= 0) return 0;
  return dot / Math.sqrt(na * nb);
}
