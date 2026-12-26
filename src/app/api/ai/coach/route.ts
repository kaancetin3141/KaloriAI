import { z } from "zod";
import ZAI from "z-ai-web-dev-sdk";
import { db } from "@/lib/db";
import { appToday } from "@/lib/tz";
import { requireUser, errorResponse, ApiError } from "@/lib/auth";
import { createAiJob, getAiJob, startAiJob } from "@/lib/ai-jobs";
import { aiTextAllowed } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 60;

const schema = z.object({
  message: z.string().min(1).max(1000),
  locale: z.enum(["tr", "en"]).default("tr"),
});

/**
 * POST — hızlı aşama: bağlam hazırlanır, AI turu arka plana atanır ve hemen
 * jobId döner. Koç yanıtı (3-15 sn) bağlantıyı meşgul etmez; istemci GET?id=
 * ile yoklama yapar. (Uzun istekler ara proxy'lerce kesiliyor.)
 */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) throw new ApiError("VALIDATION", 400);

    const today = appToday();
    const [targets, logs, history, profile] = await Promise.all([
      db.targets.findUnique({ where: { userId: user.id } }),
      db.mealLog.findMany({
        where: { userId: user.id, date: today, deletedAt: null, isTemplate: false },
        include: { items: true },
      }),
      db.aiChatMessage.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 8 }),
      db.profile.findUnique({ where: { userId: user.id } }),
    ]);
    const eatenKcal = Math.round(logs.reduce((a, l) => a + l.items.reduce((s, i) => s + i.kcal, 0), 0));
    const eatenP = Math.round(logs.reduce((a, l) => a + l.items.reduce((s, i) => s + i.protein, 0), 0));
    const lang = parsed.data.locale === "en" ? "English" : "Turkish";

    const context = `User context: daily target ${targets?.calories ?? "?"} kcal, protein ${targets?.protein ?? "?"}g. Today so far: ${eatenKcal} kcal, ${eatenP}g protein. User type: ${targets ? "active" : "new"}.`;

    // Health profile (optional, user-reported) — LLM instruction stays English
    // regardless of locale so the constraint is honored verbatim.
    const conditions = (profile?.healthConditions ?? "").split(",").map((t) => t.trim()).filter(Boolean);
    const allergies = (profile?.allergens ?? "").split(",").map((t) => t.trim()).filter(Boolean);
    const diet = (profile?.dietPreference ?? "").trim();
    const hasDiet = diet.length > 0 && diet !== "any";
    let healthContext = "";
    if (conditions.length > 0 || allergies.length > 0 || hasDiet) {
      const parts: string[] = [];
      if (conditions.length > 0) parts.push(`conditions [${conditions.join(", ")}]`);
      if (allergies.length > 0) parts.push(`allergies [${allergies.join(", ")}]`);
      if (hasDiet) parts.push(`diet preference [${diet}]`);
      healthContext =
        ` Health notes: ${parts.join(", ")}.` +
        " MUST respect these in every food suggestion — never suggest foods containing allergens;" +
        " tailor advice to conditions (e.g. diabetes → low glycemic, steady carbs; hypertension → lower sodium;" +
        " PCOS → lower-GI, anti-inflammatory emphasis). These are user-reported, not diagnoses.";
    }

    const chatMessages = [
      {
        role: "system" as const,
        content: `You are a friendly nutrition coach inside a calorie tracking app. Reply in ${lang}, max 3 short sentences. Be concrete and practical (suggest actual foods with portions). No medical advice, no weight-shaming. ${context}${healthContext}`,
      },
      ...history.reverse().map((m) => ({ role: m.role as "user" | "assistant", content: m.content })),
      { role: "user" as const, content: parsed.data.message },
    ];

    if (!aiTextAllowed(user)) throw new ApiError("QUOTA_EXCEEDED", 429);
    const jobId = createAiJob(user.id);

    startAiJob(jobId, async () => {
      const zai = await ZAI.create();
      const completion = await zai.chat.completions.create({
        messages: chatMessages,
        thinking: { type: "disabled" },
      });
      const reply = completion.choices[0]?.message?.content?.trim() || "…";
      await db.aiChatMessage.createMany({
        data: [
          { userId: user.id, role: "user", content: parsed.data.message },
          { userId: user.id, role: "assistant", content: reply },
        ],
      });
      return { reply };
    });

    return Response.json({ ok: true, jobId, status: "pending" });
  } catch (e) {
    return errorResponse(e);
  }
}

/** GET?id= — yoklama: pending / done (reply) / error (ApiError). */
export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const id = new URL(req.url).searchParams.get("id");
    if (!id) throw new ApiError("VALIDATION", 400);

    const job = getAiJob(id, user.id);
    if (!job) throw new ApiError("JOB_NOT_FOUND", 404);

    if (job.status === "pending") return Response.json({ ok: true, status: "pending" });
    if (job.status === "error") {
      throw new ApiError(job.error ?? "AI_FAILED", job.errorStatus ?? 502);
    }
    return Response.json({ ok: true, status: "done", ...(job.result as Record<string, unknown>) });
  } catch (e) {
    return errorResponse(e);
  }
}
