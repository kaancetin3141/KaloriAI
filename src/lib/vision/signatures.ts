/**
 * KaloriAI — Yerli Görü Motoru: Yemek İmza Veritabanı + Eşleştirme.
 *
 * Klasik görüntü sınıflandırmanın offline yolu: elle kürasyonlanmış
 * "renk/doku imzaları". Her imza, bir katalog yemeğinin HSV hue histogramı
 * (12 kutu), nötr-piksel oranı bandı, doygunluk/parlaklık bandları ve kenar
 * (doku) yoğunluğu bandını içerir. Fotoğraf parmak izi (features.ts) bu
 * imzalarla ve kullanıcı onaylarıyla öğrenilen FoodFingerprint kayıtlarıyla
 * skorlanır; en iyi adaylar + porsiyon tahmini döner.
 *
 * Hue kutuları: 0=kırmızı(0-30°) 1=turuncu/kahve 2=sarı 3=sarı-yeşil
 * 4=yeşil 5-8=camgöbeği..mavi 9=mor 10=magenta 11=pembe-kırmızı
 */

import {
  bandScore,
  histIntersection,
  hueDist,
  clamp01,
  type FoodFeatures,
} from "./features";

export type Vessel = "plate" | "bowl" | "unit";

export interface FoodSignature {
  /** Katalog yemeği adı — SEED_FOODS ile birebir (DB çözümü için). */
  name: string;
  emoji: string;
  /** 12 kutulu beklenen hue histogramı (L1-normalize). */
  hist: number[];
  /** Kabul edilebilir nötr (beyaz/krem) piksel oranı bandı. */
  neutral: [number, number];
  /** Beklenen doygunluk ortalaması bandı. */
  sat: [number, number];
  /** Beklenen parlaklık (V) ortalaması bandı. */
  val: [number, number];
  /** Beklenen kenar/doku yoğunluğu bandı. */
  edge: [number, number];
  /** Porsiyon stratejisi: tabak doluluğu / kase doluluğu / adet-bazlı. */
  vessel: Vessel;
}

// ─── İmza veritabanı (~55 sık fotoğraflanan katalog yemeği) ─────────────────
// Histogram değerleri gıda fotoğraflarındaki tipik HSV dağılımlarından
// türetilmiş el yapımı karışımlardır (kesim noktalı seyrek çanaklar).

const h = (a: number[]): number[] => {
  const s = a.reduce((x, y) => x + y, 0);
  return a.map((x) => x / s);
};

export const FOOD_SIGNATURES: FoodSignature[] = [
  // ── Çorbalar (kase) ──
  { name: "Mercimek Çorbası", emoji: "🍲", hist: h([28, 48, 10, 0, 0, 0, 0, 0, 0, 0, 0, 3]), neutral: [0, 0.1], sat: [0.45, 0.85], val: [0.45, 0.85], edge: [0.02, 0.14], vessel: "bowl" },
  { name: "Ezogelin Çorbası", emoji: "🍲", hist: h([38, 46, 9, 0, 0, 0, 0, 0, 0, 0, 0, 2]), neutral: [0, 0.12], sat: [0.4, 0.75], val: [0.40, 0.78], edge: [0.03, 0.18], vessel: "bowl" },
  { name: "Tarhana Çorbası", emoji: "🍲", hist: h([26, 52, 9, 1, 0, 0, 0, 0, 0, 0, 0, 2]), neutral: [0, 0.15], sat: [0.3, 0.65], val: [0.30, 0.68], edge: [0.05, 0.25], vessel: "bowl" },
  { name: "Domates Çorbası", emoji: "🍅", hist: h([52, 30, 5, 0, 0, 0, 0, 0, 0, 0, 0, 5]), neutral: [0, 0.12], sat: [0.45, 0.85], val: [0.35, 0.78], edge: [0.02, 0.15], vessel: "bowl" },

  // ── Baklagil yemekleri (kase) ──
  { name: "Kuru Fasulye", emoji: "🫘", hist: h([28, 42, 8, 1, 0, 0, 0, 0, 0, 0, 0, 3]), neutral: [0, 0.15], sat: [0.35, 0.7], val: [0.25, 0.62], edge: [0.08, 0.3], vessel: "bowl" },
  { name: "Nohut Yemeği", emoji: "🫘", hist: h([22, 50, 14, 2, 0, 0, 0, 0, 0, 0, 0, 2]), neutral: [0, 0.15], sat: [0.35, 0.7], val: [0.30, 0.68], edge: [0.08, 0.32], vessel: "bowl" },
  { name: "Mercimek Köftesi", emoji: "🥙", hist: h([7, 58, 17, 4, 4, 0, 0, 0, 0, 0, 0, 2]), neutral: [0.05, 0.3], sat: [0.35, 0.75], val: [0.40, 0.78], edge: [0.1, 0.4], vessel: "plate" },

  // ── Pilav/makarna (tabak) ──
  { name: "Beyaz Pilav", emoji: "🍚", hist: h([3, 26, 33, 7, 1, 0, 0, 0, 0, 0, 0, 2]), neutral: [0.30, 0.85], sat: [0.15, 0.45], val: [0.55, 0.9], edge: [0.14, 0.45], vessel: "plate" },
  { name: "Haşlanmış Pirinç", emoji: "🍚", hist: h([2, 16, 22, 3, 1, 0, 0, 0, 0, 0, 0, 1]), neutral: [0.55, 0.95], sat: [0.05, 0.35], val: [0.65, 0.95], edge: [0.13, 0.55], vessel: "plate" },
  { name: "Bulgur Pilavı", emoji: "🌾", hist: h([8, 45, 24, 3, 1, 0, 0, 0, 0, 0, 0, 2]), neutral: [0.1, 0.4], sat: [0.3, 0.65], val: [0.35, 0.7], edge: [0.12, 0.4], vessel: "plate" },
  { name: "İç Pilav", emoji: "🍚", hist: h([7, 33, 27, 3, 4, 1, 0, 0, 0, 0, 0, 2]), neutral: [0.2, 0.55], sat: [0.2, 0.55], val: [0.45, 0.8], edge: [0.12, 0.4], vessel: "plate" },
  { name: "Makarna (pişmiş)", emoji: "🍝", hist: h([8, 36, 37, 4, 2, 0, 0, 0, 0, 0, 0, 2]), neutral: [0.15, 0.45], sat: [0.25, 0.6], val: [0.45, 0.85], edge: [0.15, 0.45], vessel: "plate" },

  // ── Et/tavuk (tabak) ──
  { name: "Izgara Tavuk Göğsü", emoji: "🍗", hist: h([26, 54, 10, 2, 1, 0, 0, 0, 0, 0, 0, 3]), neutral: [0.05, 0.3], sat: [0.3, 0.65], val: [0.28, 0.72], edge: [0.1, 0.35], vessel: "plate" },
  { name: "Şiş Tavuk", emoji: "🍢", hist: h([24, 56, 12, 2, 1, 0, 0, 0, 0, 0, 0, 3]), neutral: [0.05, 0.3], sat: [0.3, 0.68], val: [0.30, 0.72], edge: [0.1, 0.38], vessel: "plate" },
  { name: "Tavuk Kanat (Izgara)", emoji: "🍗", hist: h([20, 58, 10, 2, 1, 0, 0, 0, 0, 0, 0, 3]), neutral: [0.05, 0.3], sat: [0.35, 0.75], val: [0.28, 0.70], edge: [0.1, 0.4], vessel: "plate" },
  { name: "Izgara Dana Biftek", emoji: "🥩", hist: h([44, 34, 5, 1, 0, 0, 0, 0, 0, 0, 0, 2]), neutral: [0, 0.12], sat: [0.35, 0.7], val: [0.12, 0.62], edge: [0.1, 0.4], vessel: "plate" },
  { name: "Kuzu Pirzola", emoji: "🥩", hist: h([38, 38, 8, 1, 1, 0, 0, 0, 0, 0, 0, 2]), neutral: [0, 0.12], sat: [0.35, 0.72], val: [0.22, 0.68], edge: [0.1, 0.4], vessel: "plate" },
  { name: "Izgara Tavuk But", emoji: "🍗", hist: h([24, 56, 12, 2, 1, 0, 0, 0, 0, 0, 0, 3]), neutral: [0.04, 0.3], sat: [0.3, 0.72], val: [0.25, 0.68], edge: [0.08, 0.4], vessel: "plate" },
  { name: "İskender Kebap", emoji: "🍖", hist: h([36, 30, 10, 1, 2, 0, 0, 0, 0, 0, 0, 4]), neutral: [0.05, 0.4], sat: [0.32, 0.75], val: [0.28, 0.72], edge: [0.08, 0.4], vessel: "plate" },
  { name: "Adana Kebap", emoji: "🌶️", hist: h([48, 30, 5, 1, 0, 0, 0, 0, 0, 0, 0, 2]), neutral: [0, 0.1], sat: [0.4, 0.75], val: [0.15, 0.72], edge: [0.1, 0.4], vessel: "plate" },
  { name: "Et Döner", emoji: "🥙", hist: h([36, 44, 8, 2, 1, 0, 0, 0, 0, 0, 0, 3]), neutral: [0, 0.15], sat: [0.35, 0.7], val: [0.22, 0.70], edge: [0.15, 0.45], vessel: "plate" },
  { name: "Tavuk Döner", emoji: "🌯", hist: h([28, 50, 12, 2, 1, 0, 0, 0, 0, 0, 0, 3]), neutral: [0, 0.15], sat: [0.3, 0.68], val: [0.25, 0.65], edge: [0.15, 0.45], vessel: "plate" },
  { name: "Izgara Köfte", emoji: "🍖", hist: h([40, 40, 6, 1, 1, 0, 0, 0, 0, 0, 0, 2]), neutral: [0, 0.12], sat: [0.35, 0.7], val: [0.18, 0.65], edge: [0.1, 0.38], vessel: "plate" },
  { name: "Sac Kavurma", emoji: "🥘", hist: h([28, 44, 12, 2, 4, 0, 0, 0, 0, 0, 0, 3]), neutral: [0, 0.12], sat: [0.35, 0.75], val: [0.20, 0.68], edge: [0.15, 0.5], vessel: "plate" },
  { name: "Kavurma (Kuzu)", emoji: "🥘", hist: h([34, 44, 10, 1, 2, 0, 0, 0, 0, 0, 0, 2]), neutral: [0, 0.12], sat: [0.35, 0.75], val: [0.18, 0.66], edge: [0.12, 0.45], vessel: "plate" },
  { name: "Pastırma", emoji: "🥓", hist: h([52, 26, 5, 1, 1, 0, 0, 0, 0, 0, 0, 3]), neutral: [0, 0.1], sat: [0.4, 0.8], val: [0.22, 0.68], edge: [0.08, 0.35], vessel: "plate" },
  { name: "Izgara Somon", emoji: "🐟", hist: h([18, 46, 15, 2, 1, 0, 0, 0, 0, 3, 0, 12]), neutral: [0.02, 0.25], sat: [0.35, 0.75], val: [0.32, 0.72], edge: [0.08, 0.32], vessel: "plate" },
  { name: "Izgara Levrek", emoji: "🐟", hist: h([5, 24, 14, 2, 2, 0, 0, 0, 0, 2, 0, 9]), neutral: [0.3, 0.7], sat: [0.1, 0.45], val: [0.45, 0.88], edge: [0.08, 0.3], vessel: "plate" },

  // ── Yumurta/savuz ──
  { name: "Menemen", emoji: "🍳", hist: h([34, 24, 28, 2, 3, 0, 0, 0, 0, 0, 0, 5]), neutral: [0.05, 0.3], sat: [0.35, 0.75], val: [0.38, 0.78], edge: [0.1, 0.35], vessel: "plate" },
  { name: "Sahanda Yumurta", emoji: "🍳", hist: h([4, 28, 35, 5, 1, 0, 0, 0, 0, 0, 0, 2]), neutral: [0.15, 0.5], sat: [0.2, 0.55], val: [0.48, 0.88], edge: [0.05, 0.25], vessel: "plate" },
  { name: "Yumurta (haşlanmış)", emoji: "🥚", hist: h([3, 16, 12, 2, 1, 0, 0, 0, 0, 0, 0, 1]), neutral: [0.45, 0.85], sat: [0.05, 0.35], val: [0.62, 0.97], edge: [0.02, 0.15], vessel: "unit" },

  // ── Sebzeler ──
  { name: "Domates", emoji: "🍅", hist: h([44, 9, 1, 0, 0, 0, 0, 0, 0, 0, 0, 38]), neutral: [0, 0.1], sat: [0.55, 0.95], val: [0.32, 0.78], edge: [0.05, 0.3], vessel: "unit" },
  { name: "Salatalık", emoji: "🥒", hist: h([2, 6, 20, 30, 34, 6, 1, 0, 0, 0, 0, 0]), neutral: [0.05, 0.35], sat: [0.3, 0.7], val: [0.4, 0.8], edge: [0.08, 0.35], vessel: "unit" },
  { name: "Brokoli", emoji: "🥦", hist: h([2, 3, 8, 20, 50, 15, 2, 0, 0, 0, 0, 0]), neutral: [0, 0.15], sat: [0.4, 0.85], val: [0.2, 0.55], edge: [0.25, 0.65], vessel: "plate" },
  { name: "Karnabahar", emoji: "🥬", hist: h([2, 4, 6, 5, 10, 4, 1, 0, 0, 0, 0, 1]), neutral: [0.5, 0.9], sat: [0.03, 0.3], val: [0.55, 0.96], edge: [0.15, 0.5], vessel: "plate" },
  { name: "Mantar", emoji: "🍄", hist: h([4, 28, 9, 3, 3, 0, 0, 0, 0, 0, 0, 2]), neutral: [0.25, 0.65], sat: [0.1, 0.45], val: [0.42, 0.88], edge: [0.08, 0.35], vessel: "plate" },
  { name: "Havuç", emoji: "🥕", hist: h([2, 78, 12, 5, 1, 0, 0, 0, 0, 0, 0, 0]), neutral: [0, 0.08], sat: [0.6, 0.95], val: [0.38, 0.82], edge: [0.05, 0.25], vessel: "unit" },
  { name: "Mısır (haşlanmış)", emoji: "🌽", hist: h([2, 24, 64, 8, 1, 0, 0, 0, 0, 0, 0, 0]), neutral: [0.02, 0.25], sat: [0.5, 0.9], val: [0.50, 0.92], edge: [0.15, 0.5], vessel: "plate" },
  { name: "Bezelye", emoji: "🫛", hist: h([2, 4, 8, 18, 56, 10, 1, 0, 0, 0, 0, 0]), neutral: [0, 0.12], sat: [0.35, 0.8], val: [0.22, 0.68], edge: [0.1, 0.45], vessel: "plate" },
  { name: "Patlıcan", emoji: "🍆", hist: h([16, 20, 5, 2, 5, 4, 0, 0, 0, 38, 3, 5]), neutral: [0, 0.1], sat: [0.3, 0.7], val: [0.12, 0.48], edge: [0.08, 0.35], vessel: "plate" },
  { name: "Avokado", emoji: "🥑", hist: h([4, 12, 14, 20, 38, 10, 2, 0, 0, 0, 0, 2]), neutral: [0.05, 0.3], sat: [0.35, 0.75], val: [0.22, 0.65], edge: [0.05, 0.3], vessel: "unit" },
  { name: "Karışık Salata", emoji: "🥗", hist: h([12, 8, 38, 20, 10, 4, 0, 0, 0, 0, 0, 8]), neutral: [0.04, 0.45], sat: [0.18, 0.65], val: [0.32, 0.82], edge: [0.18, 0.68], vessel: "bowl" },

  // ── Meyveler ──
  { name: "Elma", emoji: "🍎", hist: h([9, 8, 5, 2, 5, 1, 0, 0, 0, 0, 0, 64]), neutral: [0.05, 0.35], sat: [0.35, 0.8], val: [0.38, 0.82], edge: [0.03, 0.2], vessel: "unit" },
  { name: "Muz", emoji: "🍌", hist: h([2, 34, 46, 5, 2, 0, 0, 0, 0, 0, 0, 1]), neutral: [0.15, 0.5], sat: [0.25, 0.6], val: [0.55, 0.95], edge: [0.02, 0.18], vessel: "unit" },
  { name: "Portakal", emoji: "🍊", hist: h([2, 78, 14, 3, 1, 0, 0, 0, 0, 0, 0, 1]), neutral: [0, 0.1], sat: [0.65, 0.98], val: [0.48, 0.90], edge: [0.03, 0.25], vessel: "unit" },
  { name: "Karpuz", emoji: "🍉", hist: h([48, 9, 2, 0, 10, 5, 0, 0, 0, 0, 0, 20]), neutral: [0, 0.1], sat: [0.5, 0.95], val: [0.35, 0.85], edge: [0.05, 0.3], vessel: "unit" },
  { name: "Kavun", emoji: "🍈", hist: h([12, 52, 18, 9, 7, 2, 0, 0, 0, 0, 0, 2]), neutral: [0.05, 0.3], sat: [0.3, 0.7], val: [0.48, 0.90], edge: [0.05, 0.3], vessel: "unit" },
  { name: "Üzüm", emoji: "🍇", hist: h([10, 8, 5, 2, 5, 2, 0, 0, 5, 48, 4, 8]), neutral: [0, 0.1], sat: [0.3, 0.75], val: [0.12, 0.52], edge: [0.05, 0.3], vessel: "unit" },
  { name: "Kiraz", emoji: "🍒", hist: h([52, 5, 2, 0, 2, 0, 0, 0, 0, 4, 0, 30]), neutral: [0, 0.08], sat: [0.5, 0.95], val: [0.22, 0.62], edge: [0.05, 0.3], vessel: "unit" },
  { name: "Vişne", emoji: "🍒", hist: h([44, 10, 2, 0, 2, 2, 0, 0, 0, 14, 0, 22]), neutral: [0, 0.08], sat: [0.5, 0.95], val: [0.18, 0.58], edge: [0.05, 0.3], vessel: "unit" },
  { name: "Şeftali", emoji: "🍑", hist: h([18, 28, 15, 2, 3, 0, 0, 0, 0, 0, 0, 28]), neutral: [0.05, 0.3], sat: [0.35, 0.75], val: [0.45, 0.88], edge: [0.03, 0.22], vessel: "unit" },
  { name: "Nar", emoji: "🍎", hist: h([38, 14, 5, 0, 5, 0, 0, 0, 0, 0, 0, 33]), neutral: [0, 0.1], sat: [0.5, 0.95], val: [0.28, 0.72], edge: [0.05, 0.3], vessel: "unit" },

  // ── Süt ürünleri ──
  { name: "Süzme Yoğurt", emoji: "🥣", hist: h([2, 5, 9, 2, 2, 0, 0, 0, 0, 0, 0, 0]), neutral: [0.8, 0.99], sat: [0.02, 0.18], val: [0.7, 0.98], edge: [0.01, 0.12], vessel: "unit" },
  { name: "Yoğurt (sade, tam yağlı)", emoji: "🥣", hist: h([2, 7, 11, 2, 3, 0, 0, 0, 0, 0, 0, 0]), neutral: [0.7, 0.97], sat: [0.03, 0.25], val: [0.65, 0.97], edge: [0.01, 0.15], vessel: "unit" },
  { name: "Cacık", emoji: "🥒", hist: h([2, 4, 7, 3, 34, 4, 1, 0, 0, 0, 0, 0]), neutral: [0.3, 0.7], sat: [0.08, 0.35], val: [0.55, 0.95], edge: [0.05, 0.3], vessel: "unit" },
  { name: "Ayran", emoji: "🥛", hist: h([2, 4, 8, 2, 2, 0, 0, 0, 0, 0, 0, 0]), neutral: [0.75, 0.99], sat: [0.02, 0.2], val: [0.65, 0.98], edge: [0.01, 0.1], vessel: "unit" },
  { name: "Süt (tam yağlı)", emoji: "🥛", hist: h([1, 4, 7, 2, 2, 0, 0, 0, 0, 0, 0, 0]), neutral: [0.8, 0.99], sat: [0.02, 0.18], val: [0.75, 0.99], edge: [0, 0.08], vessel: "unit" },
  { name: "Beyaz Peynir", emoji: "🧀", hist: h([2, 5, 8, 2, 2, 0, 0, 0, 0, 0, 0, 0]), neutral: [0.75, 0.98], sat: [0.02, 0.2], val: [0.7, 0.97], edge: [0.02, 0.18], vessel: "unit" },
  { name: "Kaşar Peyniri", emoji: "🧀", hist: h([3, 10, 34, 5, 2, 0, 0, 0, 0, 0, 0, 1]), neutral: [0.3, 0.7], sat: [0.2, 0.55], val: [0.58, 0.94], edge: [0.03, 0.2], vessel: "unit" },

  // ── İçecekler ──
  { name: "Türk Kahvesi (sade)", emoji: "☕", hist: h([24, 48, 10, 2, 1, 0, 0, 0, 0, 0, 0, 2]), neutral: [0, 0.1], sat: [0.3, 0.75], val: [0.06, 0.38], edge: [0.02, 0.18], vessel: "unit" },
  { name: "Çay (sade)", emoji: "🍵", hist: h([36, 42, 8, 2, 0, 0, 0, 0, 0, 0, 0, 10]), neutral: [0, 0.08], sat: [0.55, 0.95], val: [0.28, 0.70], edge: [0.01, 0.1], vessel: "unit" },
  { name: "Kola", emoji: "🥤", hist: h([34, 30, 5, 1, 1, 0, 0, 0, 0, 0, 0, 3]), neutral: [0, 0.08], sat: [0.45, 0.85], val: [0.08, 0.38], edge: [0.01, 0.1], vessel: "unit" },
  { name: "Limonata", emoji: "🍋", hist: h([3, 22, 60, 12, 3, 0, 0, 0, 0, 0, 0, 1]), neutral: [0.02, 0.2], sat: [0.4, 0.85], val: [0.58, 0.96], edge: [0.01, 0.12], vessel: "unit" },

  // ── Hamurişi/fast food ──
  { name: "Pizza (Margarita)", emoji: "🍕", hist: h([28, 26, 10, 1, 4, 0, 0, 0, 0, 0, 0, 8]), neutral: [0.1, 0.4], sat: [0.3, 0.7], val: [0.32, 0.75], edge: [0.12, 0.45], vessel: "plate" },
  { name: "Lahmacun", emoji: "🫓", hist: h([28, 24, 8, 1, 2, 0, 0, 0, 0, 0, 0, 5]), neutral: [0.2, 0.5], sat: [0.25, 0.6], val: [0.38, 0.78], edge: [0.08, 0.3], vessel: "unit" },
  { name: "Hamburger", emoji: "🍔", hist: h([24, 34, 12, 2, 5, 0, 0, 0, 0, 0, 0, 6]), neutral: [0.1, 0.35], sat: [0.25, 0.65], val: [0.28, 0.72], edge: [0.15, 0.5], vessel: "unit" },
  { name: "Patates Kızartması", emoji: "🍟", hist: h([7, 50, 32, 2, 1, 0, 0, 0, 0, 0, 0, 2]), neutral: [0.05, 0.3], sat: [0.35, 0.75], val: [0.42, 0.88], edge: [0.18, 0.55], vessel: "plate" },
  { name: "Kumpir", emoji: "🥔", hist: h([9, 40, 19, 1, 2, 0, 0, 0, 0, 0, 0, 3]), neutral: [0.05, 0.3], sat: [0.3, 0.7], val: [0.32, 0.78], edge: [0.15, 0.5], vessel: "unit" },
  { name: "Karışık Tost", emoji: "🥪", hist: h([16, 52, 14, 2, 2, 0, 0, 0, 0, 0, 0, 4]), neutral: [0.15, 0.45], sat: [0.25, 0.65], val: [0.38, 0.80], edge: [0.08, 0.35], vessel: "unit" },
  { name: "Beyaz Ekmek", emoji: "🍞", hist: h([3, 10, 8, 1, 1, 0, 0, 0, 0, 0, 0, 1]), neutral: [0.50, 0.95], sat: [0.03, 0.3], val: [0.6, 0.95], edge: [0.02, 0.12], vessel: "unit" },
  { name: "Tam Buğday Ekmek", emoji: "🍞", hist: h([14, 40, 12, 2, 3, 0, 0, 0, 0, 0, 0, 2]), neutral: [0.2, 0.6], sat: [0.2, 0.6], val: [0.28, 0.72], edge: [0.05, 0.3], vessel: "unit" },
  { name: "Simit", emoji: "🥯", hist: h([18, 55, 15, 2, 3, 0, 0, 0, 0, 0, 0, 3]), neutral: [0.05, 0.3], sat: [0.35, 0.75], val: [0.28, 0.72], edge: [0.1, 0.4], vessel: "unit" },
  { name: "Hummus", emoji: "🥣", hist: h([2, 28, 45, 8, 2, 0, 0, 0, 0, 0, 0, 1]), neutral: [0.05, 0.35], sat: [0.25, 0.6], val: [0.52, 0.92], edge: [0.02, 0.2], vessel: "unit" },

  // ── Tatlılar ──
  { name: "Baklava", emoji: "🍯", hist: h([4, 72, 15, 2, 1, 0, 0, 0, 0, 0, 0, 2]), neutral: [0.02, 0.2], sat: [0.55, 0.92], val: [0.42, 0.88], edge: [0.04, 0.25], vessel: "unit" },
  { name: "Sütlaç", emoji: "🍮", hist: h([4, 18, 14, 2, 1, 0, 0, 0, 0, 0, 0, 1]), neutral: [0.45, 0.85], sat: [0.08, 0.4], val: [0.55, 0.96], edge: [0.02, 0.15], vessel: "unit" },
  { name: "Dondurma (Vanilyalı)", emoji: "🍨", hist: h([2, 8, 12, 2, 2, 0, 0, 0, 0, 0, 0, 0]), neutral: [0.6, 0.95], sat: [0.03, 0.28], val: [0.7, 0.98], edge: [0.02, 0.18], vessel: "unit" },
  { name: "Çikolata (Sütlü)", emoji: "🍫", hist: h([18, 48, 12, 2, 1, 0, 0, 0, 0, 0, 0, 2]), neutral: [0, 0.08], sat: [0.3, 0.65], val: [0.12, 0.48], edge: [0.02, 0.2], vessel: "unit" },
  { name: "Bal", emoji: "🍯", hist: h([2, 30, 50, 5, 2, 0, 0, 0, 0, 0, 0, 1]), neutral: [0.02, 0.2], sat: [0.55, 0.95], val: [0.48, 0.94], edge: [0.01, 0.15], vessel: "unit" },

  // ── Kahvaltılık/kase ──
  { name: "Yulaf Ezmesi", emoji: "🥣", hist: h([3, 12, 12, 2, 2, 0, 0, 0, 0, 0, 0, 1]), neutral: [0.55, 0.92], sat: [0.05, 0.32], val: [0.50, 0.94], edge: [0.02, 0.16], vessel: "bowl" },
];

// ─── Skorlama ───────────────────────────────────────────────────────────────

export interface SignatureLike {
  hist: number[];
  neutralRatio: number;
  satMean: number;
  valMean: number;
  edgeDensity: number;
}

/**
 * Görüntü istatistiklerini bir imzayla karşılaştır → 0-1 ham skor.
 *
 * Ağırlıklar gerçek fotoğraf kalibrasyonundan: renk (hue) en güçlü ayırıcıdır;
 * bantlar yalnızca "imkânsız" kombinasyonları elemek içindir (sıkı düşüşler).
 *
 * neutralMode: görüntüdeki yemek büyük ölçüde beyaz/krem ise (pilav, yoğurt,
 * peynir) hue sinyali zayıftır — ağırlıklar nötr bant + doku + parlaklığa
 * kayar. Nötr yemekleri hue cezasından korur.
 */
export function scoreAgainstSignature(f: SignatureLike, sig: FoodSignature, neutralMode = false): number {
  const hue = histIntersection(f.hist, sig.hist);
  const neutral = bandScore(f.neutralRatio, sig.neutral[0], sig.neutral[1], 0.10);
  const sat = bandScore(f.satMean, sig.sat[0], sig.sat[1], 0.12);
  const val = bandScore(f.valMean, sig.val[0], sig.val[1], 0.13);
  const edge = bandScore(f.edgeDensity, sig.edge[0], sig.edge[1], 0.10);
  if (neutralMode) {
    return 0.15 * hue + 0.32 * neutral + 0.13 * sat + 0.12 * val + 0.28 * edge;
  }
  return 0.52 * hue + 0.14 * neutral + 0.12 * sat + 0.07 * val + 0.15 * edge;
}

export interface LearnedPrint {
  foodId: string;
  vector: number[];
  weight: number;
}

export interface MatchCandidate {
  name: string;
  foodId: string | null; // öğrenilmiş adaylarda bilinir, imza adayında null
  emoji: string;
  score: number; // 0-1 ham benzerlik
  vessel: Vessel;
  source: "signature" | "learned";
}

function emojiFor(name: string): string {
  return FOOD_SIGNATURES.find((s) => s.name === name)?.emoji ?? "🍽️";
}

function vesselFor(name: string): Vessel {
  return FOOD_SIGNATURES.find((s) => s.name === name)?.vessel ?? "plate";
}

/**
 * Tüm imzaları + öğrenilmiş parmak izlerini skorlar, en iyi adayları döner.
 * Öğrenilmiş kayıtlar: aynı yemeğe daha önce onay verilmiş neredeyse aynı
 * görseller → güçlü boost (0.85 + benzerlik payı).
 */
export function matchCandidates(
  f: FoodFeatures,
  learned: LearnedPrint[] = [],
  maxN = 4
): MatchCandidate[] {
  const globalLike: SignatureLike = {
    hist: f.hueHist,
    neutralRatio: f.neutralRatio,
    satMean: f.satMean,
    valMean: f.valMean,
    edgeDensity: f.edgeDensity,
  };

  const neutralMode = f.neutralRatio > 0.6;
  const byName = new Map<string, MatchCandidate>();
  for (const sig of FOOD_SIGNATURES) {
    const s = scoreAgainstSignature(globalLike, sig, neutralMode);
    byName.set(sig.name, {
      name: sig.name,
      foodId: null,
      emoji: sig.emoji,
      score: s,
      vessel: sig.vessel,
      source: "signature",
    });
  }

  // Öğrenilmiş parmak izleri: kosinüs ≥ 0.88 → güvenli bölgede güçlü aday
  for (const lp of learned) {
    if (!lp.vector?.length) continue;
    const sim = cosineSimLocal(globalLike, lp);
    if (sim < 0.88) continue;
    const boosted = 0.72 + 0.28 * clamp01((sim - 0.88) / 0.12);
    const key = `learned:${lp.foodId}`;
    const prev = byName.get(key);
    if (!prev || boosted > prev.score) {
      byName.set(key, {
        name: "",
        foodId: lp.foodId,
        emoji: "🍽️",
        score: boosted,
        vessel: "plate",
        source: "learned",
      });
    }
  }

  const list = [...byName.values()].sort((a, b) => b.score - a.score);

  // Aynı adı iki kez önerme: imza + öğrenilmiş çakışırsa en yükseğini tut.
  // (Öğrenilmiş adların isimleri DB'de çözülecek; imza adlarıyla aynı yemeğe
  // denk gelirse API katmanında birleştirilir.)
  return list.slice(0, maxN).filter((c) => c.score > 0.2);
}

/** Öğrenilmiş vektörle karşılaştırma (features.ts cosineSim yerine yerel). */
function cosineSimLocal(f: SignatureLike, lp: LearnedPrint): number {
  const v = [
    ...f.hist,
    f.neutralRatio,
    f.satMean,
    f.valMean,
    f.edgeDensity,
  ].map((x) => clamp01(x));
  let dot = 0,
    na = 0,
    nb = 0;
  const n = Math.min(v.length, lp.vector.length);
  for (let i = 0; i < n; i++) {
    dot += v[i] * lp.vector[i];
    na += v[i] * v[i];
    nb += lp.vector[i] * lp.vector[i];
  }
  if (na <= 0 || nb <= 0) return 0;
  return dot / Math.sqrt(na * nb);
}

// ─── Porsiyon tahmini ───────────────────────────────────────────────────────

/** Tabak/kase doluluğundan çarpan; tabak görünmüyorsa 1.0 (kullanıcı ayarlar). */
function fillMultiplier(fill: number, vessel: Vessel): number {
  if (vessel === "unit") return 1;
  if (vessel === "bowl") {
    if (fill < 0.3) return 0.7;
    if (fill < 0.55) return 1.0;
    if (fill < 0.8) return 1.25;
    return 1.4;
  }
  // plate
  if (fill < 0.15) return 0.6;
  if (fill < 0.3) return 0.8;
  if (fill < 0.5) return 1.0;
  if (fill < 0.7) return 1.3;
  return 1.6;
}

/**
 * Gram tahmini: yemeğin standart porsiyonu × doluluk çarpanı.
 * Tabak algılanmadıysa standart porsiyon kullanılır (UI notla bildirir).
 */
export function estimateGrams(
  features: FoodFeatures,
  vessel: Vessel,
  baseGrams: number
): number {
  const mult = features.plateFound ? fillMultiplier(features.plateFillRatio, vessel) : 1;
  return Math.max(10, Math.round((baseGrams * mult) / 5) * 5);
}

// ─── Çoklu yemek (küme) modu ────────────────────────────────────────────────

export interface ClusterMatch {
  clusterIdx: number;
  weight: number;
  candidate: MatchCandidate;
}

/** İki küme "farklı yemek" sayılır mı? */
function clustersDistinct(a: ClusterLike, b: ClusterLike): boolean {
  if (hueDist(a.hueMean, b.hueMean) > 45) return true;
  if (a.neutral !== b.neutral) return true;
  if (Math.abs(a.valMean - b.valMean) > 0.28) return true;
  return false;
}

interface ClusterLike {
  weight: number;
  hueMean: number;
  valMean: number;
  neutral: boolean;
}

/**
 * Tabakta birden çok bileşen varsa (pilav + tavuk + salata gibi), k-means
 * kümeleri ayrı ayrı eşleştirilir. Küme ağırlıkları gram payını belirler.
 */
export function matchClusters(
  f: FoodFeatures,
  learned: LearnedPrint[] = []
): ClusterMatch[] | null {
  const cls = f.clusters.filter((c) => c.weight >= 0.18);
  if (cls.length < 2) return null;

  // En az bir çift "farklı" değilse tek yemek kabul et
  let anyDistinct = false;
  for (let i = 0; i < cls.length && !anyDistinct; i++) {
    for (let j = i + 1; j < cls.length; j++) {
      if (
        clustersDistinct(cls[i], cls[j]) &&
        (cls[i].weight > 0.25 || cls[j].weight > 0.25)
      ) {
        anyDistinct = true;
        break;
      }
    }
  }
  if (!anyDistinct) return null;

  // Nötr kümeler yalnızca DOKULU ise katılır (pilav tanesi ≈ kenar ≥ 0.13);
  // krema/sos/yoğurt yüzeyi gibi düz nötr kümeler atılır — aksi halde salatalar
  // "sos kümesi + yeşil küme" şeklinde yanlış bölünüp düz renklere eşlenirdi.
  const qualifying = cls.filter(
    (c) => !c.neutral || (c.edgeMean ?? 0) >= 0.13
  );
  if (qualifying.length < 2) return null;

  const out: ClusterMatch[] = [];
  for (const c of qualifying) {
    const like: SignatureLike = {
      hist: c.hueHist,
      neutralRatio: c.neutral ? 0.9 : 0.05,
      satMean: c.satMean,
      valMean: c.valMean,
      edgeDensity: c.edgeMean ?? f.edgeDensity,
    };
    let best: MatchCandidate | null = null;
    for (const sig of FOOD_SIGNATURES) {
      const s = scoreAgainstSignature(like, sig, c.neutral);
      if (!best || s > best.score) {
        best = {
          name: sig.name,
          foodId: null,
          emoji: sig.emoji,
          score: s,
          vessel: sig.vessel,
          source: "signature",
        };
      }
    }
    // Öğrenilmiş baskınlık (parmak izi tam küme değil — zayıf ağırlıkla uygula)
    for (const lp of learned) {
      if (!lp.vector?.length) continue;
      const sim = cosineSimLocal(like, lp);
      const adj = 0.6 + 0.4 * sim; // küme≈global olmadığı için ihtiyatlı
      if (best && adj > best.score) {
        best = {
          name: "",
          foodId: lp.foodId,
          emoji: "🍽️",
          score: adj,
          vessel: "plate",
          source: "learned",
        };
      }
    }
    if (best && best.score > 0.4) {
      out.push({ clusterIdx: f.clusters.indexOf(c), weight: c.weight, candidate: best });
    }
  }

  // Aynı yemeğe çift eşleşme → en iyiyi tut, ağırlıkları topla
  const merged = new Map<string, ClusterMatch>();
  for (const m of out) {
    const key = m.candidate.foodId ?? m.candidate.name;
    const prev = merged.get(key);
    if (!prev || m.candidate.score > prev.candidate.score) {
      merged.set(key, {
        ...m,
        weight: (prev?.weight ?? 0) + m.weight,
      });
    }
  }
  const result = [...merged.values()].sort((a, b) => b.weight - a.weight);
  return result.length >= 2 ? result.slice(0, 3) : null;
}
