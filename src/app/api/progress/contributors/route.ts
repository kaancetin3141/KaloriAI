import { db } from "@/lib/db";
import { requireUser, errorResponse } from "@/lib/auth";
import { appDaysAgoStr, appToday } from "@/lib/tz";
import { topContributors } from "@/lib/contributors";

/** GET /api/progress/contributors?days=7|30|90 — her besin değerine en çok katkı yapan yiyecekler */
export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const days = Math.min(Math.max(Number(new URL(req.url).searchParams.get("days")) || 7, 1), 90);
    const items = await db.mealLogItem.findMany({
      where: {
        log: {
          userId: user.id,
          deletedAt: null,
          isTemplate: false,
          date: { gte: appDaysAgoStr(days - 1), lte: appToday() },
        },
      },
      select: { name: true, kcal: true, protein: true, fiber: true, sugar: true, sodium: true, satFat: true },
    });
    return Response.json({ days, nutrients: topContributors(items) });
  } catch (e) {
    return errorResponse(e);
  }
}
