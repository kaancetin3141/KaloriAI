import { db } from "@/lib/db";
import { requireUser, errorResponse, ApiError } from "@/lib/auth";
import { appToday } from "@/lib/tz";
import { MICRO_KEYS, ageOn, microTargets, summarizeMicros, type MicroEntry } from "@/lib/micros";
import { microIdeas, microsOf } from "@/lib/micro-foods";

const dateRe = /^\d{4}-\d{2}-\d{2}$/;

/** GET /api/micros?date=YYYY-MM-DD — günün ve son 7 günün vitamin/mineral tahmini */
export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const date = new URL(req.url).searchParams.get("date") || appToday();
    const end = new Date(`${date}T00:00:00Z`);
    if (!dateRe.test(date) || Number.isNaN(end.getTime())) throw new ApiError("VALIDATION", 400);
    const start = new Date(end.getTime() - 6 * 86_400_000).toISOString().slice(0, 10);

    const [logs, profile] = await Promise.all([
      db.mealLog.findMany({
        where: { userId: user.id, date: { gte: start, lte: date }, deletedAt: null, isTemplate: false },
        select: {
          date: true,
          items: { select: { name: true, grams: true, kcal: true, food: { select: { name: true, source: true } } } },
        },
      }),
      db.profile.findUnique({ where: { userId: user.id } }),
    ]);
    const entries: MicroEntry[] = logs.flatMap((l) =>
      l.items.map((it) => ({ date: l.date, name: it.name.split(" — ").pop()!.trim() || it.name, kcal: it.kcal, micros: microsOf(it) }))
    );
    return Response.json({
      targets: microTargets(profile?.sex, ageOn(profile?.birthDate, date)),
      day: summarizeMicros(entries.filter((e) => e.date === date)),
      week: summarizeMicros(entries),
      ideas: Object.fromEntries(MICRO_KEYS.map((k) => [k, microIdeas(k, profile)])),
    });
  } catch (e) {
    return errorResponse(e);
  }
}
