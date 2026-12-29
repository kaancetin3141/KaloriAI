/**
 * KaloriAI — Yerli Görü Motoru: tahmini kaloriye çevirme ucu (API'siz).
 *
 * Fotoğraf TARAYICIDA tanınır (src/lib/vision/engine.ts); buraya yalnızca
 * aday yemek adları, olasılıkları ve fotoğrafın sayısal özeti gelir. Bu uç
 * adayları katalogda bulur, daha önceki düzeltmeleri hesaba katar ve standart
 * porsiyonun besin değerlerini döner. Görsel asla yüklenmez.
 */

import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser, errorResponse } from "@/lib/auth";
import { ensureSeedFoodsIfMissing } from "@/lib/food-catalog";
import { CONFIDENT, NOT_FOOD_THRESHOLD, rankCandidates } from "@/lib/vision/predict";
import { iconFor, type FoodIconKind } from "@/lib/vision/labels";
import { parsePrints, predictionSchema } from "@/lib/vision/schema";

export const runtime = "nodejs";

const bodySchema = z.object({
  prediction: predictionSchema,
  locale: z.enum(["tr", "en"]).default("tr"),
});

/** Katalogda porsiyonu olmayan yemek için varsayılan gram */
const DEFAULT_GRAMS = 150;

export interface VisionCandidateItem {
  foodId: string;
  name: string;
  nameEn: string | null;
  icon: FoodIconKind;
  /** Standart porsiyon; fotoğraftan gram ölçülmez (bkz. PORTION_SIZES) */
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
}

export async function POST(req: NextRequest) {
  try {
    await requireUser();
    const { prediction, locale } = bodySchema.parse(await req.json());

    if (prediction.notFood >= NOT_FOOD_THRESHOLD) {
      return Response.json({ items: [], lowConfidence: true, notFood: true });
    }

    await ensureSeedFoodsIfMissing(db);
    const foods = await db.food.findMany({
      where: {
        source: "SEED",
        userId: null,
        deletedAt: null,
        name: { in: prediction.candidates.map((c) => c.label) },
      },
      select: { id: true, name: true },
    });
    const idByName = new Map(foods.map((f) => [f.name, f.id]));
    const candidates = prediction.candidates.flatMap((c) => {
      const foodId = idByName.get(c.label);
      return foodId ? [{ foodId, p: c.p }] : [];
    });

    const rows = await db.foodFingerprint.findMany({
      where: { food: { deletedAt: null, userId: null } },
      select: { foodId: true, features: true },
      take: 2000,
      orderBy: { createdAt: "desc" },
    });
    const ranked = rankCandidates(candidates, prediction.embedding, parsePrints(rows));

    const details = await db.food.findMany({
      where: { id: { in: ranked.map((r) => r.foodId) } },
      include: { servings: true },
    });
    const byId = new Map(details.map((f) => [f.id, f]));

    const r1 = (x: number) => Math.round(x * 10) / 10;
    const items: VisionCandidateItem[] = ranked.flatMap((r) => {
      const food = byId.get(r.foodId);
      if (!food) return [];
      const grams = food.servings[0]?.grams ?? DEFAULT_GRAMS;
      const k = grams / 100;
      return [
        {
          foodId: food.id,
          name: locale === "en" && food.nameEn ? food.nameEn : food.name,
          nameEn: food.nameEn,
          icon: iconFor(food.name),
          grams,
          kcal: Math.round(food.kcal100 * k),
          protein: r1(food.protein100 * k),
          carbs: r1(food.carb100 * k),
          fat: r1(food.fat100 * k),
          fiber: r1(food.fiber100 * k),
          sugar: r1(food.sugar100 * k),
          sodium: Math.round(food.sodium100 * k),
          satFat: r1(food.satFat100 * k),
          confidence: Math.round(r.p * 100) / 100,
        },
      ];
    });

    return Response.json({
      items,
      lowConfidence: (items[0]?.confidence ?? 0) < CONFIDENT,
      notFood: false,
    });
  } catch (e) {
    return errorResponse(e);
  }
}

/** GET: motor durum özeti — hata ayıklama ve bağlantı testi için. */
export function GET() {
  return Response.json({ engine: "local", version: 2, apiFree: true });
}
