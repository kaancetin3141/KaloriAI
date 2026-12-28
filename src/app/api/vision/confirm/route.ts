/**
 * KaloriAI — Yerli Görü Motoru: düzeltmeden öğrenme ucu.
 *
 * Kullanıcının seçtiği yemek, fotoğrafın sayısal özetiyle birlikte saklanır;
 * çok benzer bir fotoğraf geldiğinde o yemek öne çıkar. Fotoğrafın kendisi
 * saklanmaz ve özetten geri üretilemez.
 */

import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser, errorResponse } from "@/lib/auth";
import { cosineSim } from "@/lib/vision/predict";
import { embeddingSchema, parsePrints } from "@/lib/vision/schema";

export const runtime = "nodejs";

const bodySchema = z.object({ embedding: embeddingSchema, foodId: z.string().min(1) });

const SAME_PHOTO = 0.98; // bu üstü benzerlik → aynı fotoğraf, yeniden kaydetme
const MAX_PER_FOOD = 40;

export async function POST(req: NextRequest) {
  try {
    await requireUser();
    const { embedding, foodId } = bodySchema.parse(await req.json());

    // Kayıtlar ortak havuzda: yalnızca herkese açık katalog yemekleri öğretilebilir
    const food = await db.food.findFirst({
      where: { id: foodId, userId: null, deletedAt: null },
      select: { id: true },
    });
    if (!food) return Response.json({ error: "FOOD_NOT_FOUND" }, { status: 404 });

    const existing = await db.foodFingerprint.findMany({
      where: { foodId },
      orderBy: { createdAt: "asc" },
      select: { id: true, foodId: true, features: true },
    });
    const same = existing.find((row) =>
      parsePrints([row]).some((p) => cosineSim(p.embedding, embedding) >= SAME_PHOTO)
    );
    if (same) {
      await db.foodFingerprint.update({ where: { id: same.id }, data: { weight: { increment: 1 } } });
      return Response.json({ ok: true, merged: true });
    }

    if (existing.length >= MAX_PER_FOOD) {
      await db.foodFingerprint.delete({ where: { id: existing[0].id } });
    }
    await db.foodFingerprint.create({
      data: { foodId, features: JSON.stringify(embedding.map((x) => Math.round(x * 1e4) / 1e4)) },
    });
    return Response.json({ ok: true, merged: false });
  } catch (e) {
    return errorResponse(e);
  }
}
