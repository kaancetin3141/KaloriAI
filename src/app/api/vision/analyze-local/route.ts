/**
 * KaloriAI — Yerli Görü Motoru: fotoğraf analiz ucu (API'siz).
 *
 * İstemci, fotoğrafı TARAYICUDA parmak izine indirger (features.ts her iki
 * tarafta da aynı koda sahiptir) ve yalnızca sayısal öznitelikleri gönderir.
 * Bu uç, imza veritabanı + öğrenilmiş parmak izleriyle eşleştirir, porsiyon
 * tahmin eder ve günlüğe eklenebilir aday listesi döner. Görsel asla yüklenmez.
 */

import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser, errorResponse } from "@/lib/auth";
import type { FoodFeatures } from "@/lib/vision/features";
import {
  estimateGrams,
  matchCandidates,
  matchClusters,
  type MatchCandidate,
} from "@/lib/vision/signatures";

export const runtime = "nodejs";

const clusterSchema = z.object({
  weight: z.number().min(0).max(1),
  hueHist: z.array(z.number()).length(12),
  satMean: z.number().min(0).max(1),
  valMean: z.number().min(0).max(1),
  hueMean: z.number().min(0).max(360),
  neutral: z.boolean(),
  edgeMean: z.number().min(0).max(1).optional().default(0),
});

const featuresSchema = z.object({
  v: z.literal(1),
  hueHist: z.array(z.number()).length(12),
  neutralRatio: z.number().min(0).max(1),
  satMean: z.number().min(0).max(1),
  valMean: z.number().min(0).max(1),
  valStd: z.number().min(0).max(1),
  edgeDensity: z.number().min(0).max(1),
  plateFound: z.boolean(),
  plateFillRatio: z.number().min(0).max(1),
  foodCoverage: z.number().min(0).max(1),
  clusters: z.array(clusterSchema).max(3),
  foodLikeness: z.number().min(0).max(1),
});

const bodySchema = z.object({
  features: featuresSchema,
  locale: z.enum(["tr", "en"]).default("tr"),
});

export interface VisionCandidateItem {
  foodId: string;
  name: string;
  nameEn: string | null;
  emoji: string;
  grams: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
  sodium: number;
  satFat: number;
  confidence: number;
  alternatives: string[];
  share: number; // toplam tabaktaki gram payı (çoklu yemek modunda <1)
  vessel: string;
}

interface PlanEntry {
  candidate: MatchCandidate;
  share: number;
  alternatives: string[];
}

export async function POST(req: NextRequest) {
  try {
    await requireUser();
    const body = bodySchema.parse(await req.json());
    const f = body.features as FoodFeatures;
    const locale = body.locale;

    // Öğrenilmiş parmak izleri: teyit ettikçe büyüyen sayısal havuz
    const learnedRows = await db.foodFingerprint.findMany({
      select: { foodId: true, features: true, weight: true },
      take: 400,
      orderBy: { weight: "desc" },
    });
    const learned = learnedRows
      .map((r) => {
        try {
          const arr = JSON.parse(r.features);
          if (!Array.isArray(arr) || arr.length < 12) return null;
          return { foodId: r.foodId, vector: arr as number[], weight: r.weight };
        } catch {
          return null;
        }
      })
      .filter((x): x is { foodId: string; vector: number[]; weight: number } => x !== null);

    const emptyResult = (notFood: boolean, notes: string[]) =>
      Response.json({
        items: [],
        overallConfidence: 0,
        lowConfidence: true,
        plateFound: f.plateFound,
        plateFillRatio: Math.round(f.plateFillRatio * 100) / 100,
        learnedCount: learned.length,
        notFood,
        notes,
      });

    // Yemek benzerliği çok düşükse dürüstçe bildir
    if (f.foodLikeness < 0.35 || f.foodCoverage < 0.006) {
      return emptyResult(true, ["no_food"]);
    }

    // ── Plan: küme (çoklu yemek) modu veya tek aday ──
    let plan: PlanEntry[] = [];
    const clusterPlan = matchClusters(f, learned);
    if (clusterPlan) {
      for (const cm of clusterPlan) {
        plan.push({ candidate: cm.candidate, share: cm.weight, alternatives: [] });
      }
    } else {
      const cands = matchCandidates(f, learned, 4);
      if (cands.length === 0) return emptyResult(false, []);
      plan.push({
        candidate: cands[0],
        share: 1,
        // "Şunlara da benzeyebilir" — düzenleyicide alternatif olarak gösterilir
        alternatives: cands.slice(1, 3).map((c) => c.name).filter((n) => n.length > 0),
      });
    }

    // ── Adayları katalogda çöz: makro değerleri DB'den gelir ──
    const items: VisionCandidateItem[] = [];
    for (const p of plan) {
      const c = p.candidate;
      const food = c.foodId
        ? await db.food.findFirst({
            where: { id: c.foodId, deletedAt: null },
            include: { servings: true },
          })
        : c.name
          ? await db.food.findFirst({
              where: { name: c.name, deletedAt: null, userId: null },
              include: { servings: true },
            })
          : null;
      if (!food) continue;

      // Standart porsiyon: tohumdaki ilk serving ("1 porsiyon"/"1 adet")
      const baseGrams =
        food.servings.length > 0
          ? food.servings[0].grams
          : c.vessel === "bowl"
            ? 300
            : c.vessel === "unit"
              ? 100
              : 200;

      const grams = Math.max(
        10,
        Math.round((estimateGrams(f, c.vessel, baseGrams) * p.share) / 5) * 5
      );
      const factor = grams / 100;
      items.push({
        foodId: food.id,
        name: locale === "en" && food.nameEn ? food.nameEn : food.name,
        nameEn: food.nameEn,
        emoji: c.emoji,
        grams,
        kcal: Math.round(food.kcal100 * factor),
        protein: Math.round(food.protein100 * factor * 10) / 10,
        carbs: Math.round(food.carb100 * factor * 10) / 10,
        fat: Math.round(food.fat100 * factor * 10) / 10,
        fiber: Math.round(food.fiber100 * factor * 10) / 10,
        sugar: Math.round(food.sugar100 * factor * 10) / 10,
        sodium: Math.round(food.sodium100 * factor),
        satFat: Math.round(food.satFat100 * factor * 10) / 10,
        // Ayrımcı güven eğrisi: ham skor 0.6-0.9 bandını %35-75'e yayar;
        // "her şey %95" yanılgısını önler (kalibrasyon: gerçek foto testleri).
        confidence: Math.round(Math.min(0.95, Math.pow(c.score, 2.2)) * 100) / 100,
        alternatives: p.alternatives,
        share: Math.round(p.share * 100) / 100,
        vessel: c.vessel,
      });
    }

    if (items.length === 0) return emptyResult(false, []);

    const notes: string[] = [];
    if (!f.plateFound) notes.push("no_plate");
    if (clusterPlan) notes.push("multi_component");

    const overall = items.reduce((mx, it) => Math.max(mx, it.confidence), 0);
    return Response.json({
      items,
      overallConfidence: overall,
      lowConfidence: overall < 0.42,
      plateFound: f.plateFound,
      plateFillRatio: Math.round(f.plateFillRatio * 100) / 100,
      learnedCount: learned.length,
      notFood: false,
      notes,
    });
  } catch (e) {
    return errorResponse(e);
  }
}

/** GET: motor durum özeti — hata ayıklama ve bağlantı testi için. */
export function GET() {
  return Response.json({ engine: "local", version: 1, apiFree: true });
}
