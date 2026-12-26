/**
 * KaloriAI — Yerli Görü Motoru: teyit (öğrenme) ucu.
 *
 * Kullanıcı adayı onayladığında fotoğrafın sayısal parmak izi o yemeğe
 * bağlanır. Sonraki analizlerde kosinüs benzerliği yüksek kayıtlar güçlü
 * aday üretir — motor kullanıldıkça isabet artar. Fotoğrafın kendisi hiçbir
 * zaman saklanmaz; 16 sayılık öznitelik vektöründen görsel geri oluşturulamaz.
 */

import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser, errorResponse } from "@/lib/auth";
import { featuresToVector, cosineSim, type FoodFeatures } from "@/lib/vision/features";

export const runtime = "nodejs";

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
  clusters: z.array(z.any()).max(3),
  foodLikeness: z.number().min(0).max(1),
});

const bodySchema = z.object({
  features: featuresSchema,
  foodId: z.string().min(1),
});

const SIM_MERGE = 0.94; // bu üstü benzerlik → aynı kayıt sayılır, ağırlık artar
const MAX_PER_FOOD = 40;

export async function POST(req: NextRequest) {
  try {
    await requireUser();
    const { features, foodId } = bodySchema.parse(await req.json());
    const f = features as FoodFeatures;
    const vec = featuresToVector(f);

    const food = await db.food.findFirst({ where: { id: foodId }, select: { id: true } });
    if (!food) return Response.json({ error: "FOOD_NOT_FOUND" }, { status: 404 });

    // Benzer mevcut parmak izi var mı? (yemeğe özel, en yüksek ağırlıklılar)
    const existing = await db.foodFingerprint.findMany({
      where: { foodId },
      orderBy: { weight: "desc" },
      take: MAX_PER_FOOD,
      select: { id: true, features: true, weight: true },
    });

    let merged = false;
    for (const row of existing) {
      let arr: number[] | null = null;
      try {
        const parsed = JSON.parse(row.features);
        if (Array.isArray(parsed)) arr = parsed as number[];
      } catch {
        continue;
      }
      if (arr && cosineSim(vec, arr) >= SIM_MERGE) {
        await db.foodFingerprint.update({
          where: { id: row.id },
          data: { weight: { increment: 1 } },
        });
        merged = true;
        break;
      }
    }

    if (!merged) {
      // Kota doluysa en zayıf/eyi kaydı indir (basit LRU)
      if (existing.length >= MAX_PER_FOOD) {
        const weakest = [...existing].sort(
          (a, b) => a.weight - b.weight || a.features.length - b.features.length
        )[0];
        if (weakest) await db.foodFingerprint.delete({ where: { id: weakest.id } });
      }
      await db.foodFingerprint.create({
        data: { foodId, features: JSON.stringify(vec) },
      });
    }

    const total = await db.foodFingerprint.count();
    return Response.json({ ok: true, merged, learnedTotal: total });
  } catch (e) {
    return errorResponse(e);
  }
}
