import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser, errorResponse, ApiError } from "@/lib/auth";
import { LESSONS, parseLessons } from "@/lib/lessons";

const schema = z.object({ id: z.string().refine((id) => LESSONS.some((l) => l.id === id)) });

/** POST /api/lessons: dersi tamamlandı olarak işaretler (tekrar gönderilmesi zararsız) */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) throw new ApiError("VALIDATION", 400);
    const profile = await db.profile.findUnique({ where: { userId: user.id }, select: { lessonsDone: true } });
    if (!profile) throw new ApiError("NOT_FOUND", 404);
    const done = parseLessons(`${profile.lessonsDone},${parsed.data.id}`);
    await db.profile.update({ where: { userId: user.id }, data: { lessonsDone: done.join(",") } });
    return Response.json({ ok: true, done });
  } catch (e) {
    return errorResponse(e);
  }
}
