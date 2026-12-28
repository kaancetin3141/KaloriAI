/**
 * KaloriAI — Yerli Görü Motoru: model çıktısını yoruma çevirme (saf fonksiyonlar).
 * Tarayıcı ve sunucu ortak kullanır.
 */
import { FOOD_LABELS } from "./labels";

/** Model girdisi: kare, RGB, 0-255 */
export const INPUT_SIZE = 224;
export const EMBEDDING_SIZE = 64;
/** Modelin son sınıfı "yemek değil"dir; FOOD_LABELS'ta yer almaz. */
export const CLASS_COUNT = FOOD_LABELS.length + 1;
export const MAX_CANDIDATES = 5;

// Aşağıdaki eşikler doğrulama fotoğraflarında ölçülerek seçildi (scripts/vision-model/README.md).
/** Yüzdeleri gerçek isabet oranına yaklaştıran sıcaklık */
export const TEMPERATURE = 0.75;
/** Üstünde "bu fotoğrafta yemek yok" denir */
export const NOT_FOOD_THRESHOLD = 0.4;
/** Altında "emin olamadım" denir ve hiçbir yemek önden seçilmez */
export const CONFIDENT = 0.45;
/** Bu kadar benzeyen bir fotoğraf daha önce düzeltildiyse o yemek de aday olur */
export const LEARNED_SIMILARITY = 0.9;
/** Düzeltmenin ağırlığı: model bundan eminse modelin tahmini önde kalır */
export const LEARNED_WEIGHT = 0.6;

/**
 * Porsiyon boyu → standart porsiyon katı. Tek fotoğrafta ölçek bilgisi yoktur:
 * eski motorun "tabak doluluğu", tartılmış 465 tabakta gerçek gramla ilişkisiz
 * çıktı (r = 0,04). Bu yüzden boyu kullanıcı seçer.
 */
export const PORTION_SIZES = { small: 0.7, normal: 1, large: 1.4 } as const;
export type PortionSize = keyof typeof PORTION_SIZES;

export interface Candidate {
  /** FOOD_LABELS içindeki ad = katalogdaki yemek adı */
  label: string;
  /** 0-1 olasılık */
  p: number;
}

export interface Prediction {
  v: 2;
  /** Olasılığa göre sıralı */
  candidates: Candidate[];
  notFood: number;
  /** Fotoğrafın sayısal özeti: kullanıcı düzeltmelerini hatırlamak için */
  embedding: number[];
}

export function softmax(logits: ArrayLike<number>, temperature = 1): number[] {
  const xs = Array.from(logits);
  const max = Math.max(...xs);
  const exps = xs.map((x) => Math.exp((x - max) / temperature));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map((x) => x / sum);
}

/** Ham model çıktısı → aday listesi */
export function interpret(logits: ArrayLike<number>, embedding: ArrayLike<number>): Prediction {
  if (logits.length !== CLASS_COUNT) throw new Error("model ile etiket listesi uyumsuz");
  const p = softmax(logits, TEMPERATURE);
  const candidates = FOOD_LABELS.map((l, i) => ({ label: l.name, p: p[i] }))
    .sort((a, b) => b.p - a.p)
    .slice(0, MAX_CANDIDATES);
  return { v: 2, candidates, notFood: p[CLASS_COUNT - 1], embedding: Array.from(embedding) };
}

export function cosineSim(a: number[], b: number[]): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na > 0 && nb > 0 ? dot / Math.sqrt(na * nb) : 0;
}

export interface LearnedPrint {
  foodId: string;
  embedding: number[];
}

export interface RankedFood {
  foodId: string;
  p: number;
}

/** Model adaylarını, en çok benzeyen geçmiş düzeltmeyle birleştirir. */
export function rankCandidates(
  candidates: RankedFood[],
  embedding: number[],
  learned: LearnedPrint[]
): RankedFood[] {
  let best: LearnedPrint | null = null;
  let bestSim = LEARNED_SIMILARITY;
  for (const l of learned) {
    const sim = cosineSim(l.embedding, embedding);
    if (sim >= bestSim) {
      best = l;
      bestSim = sim;
    }
  }
  let out = candidates;
  if (best) {
    const { foodId } = best;
    const known = candidates.find((c) => c.foodId === foodId)?.p ?? 0;
    out = [
      { foodId, p: Math.max(known, LEARNED_WEIGHT) },
      ...candidates.filter((c) => c.foodId !== foodId),
    ];
    const sum = Math.max(1, out.reduce((a, c) => a + c.p, 0));
    out = out.map((c) => ({ ...c, p: c.p / sum }));
  }
  return [...out].sort((a, b) => b.p - a.p).slice(0, MAX_CANDIDATES);
}
