import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser, errorResponse, ApiError } from "@/lib/auth";
import { itemPatch } from "@/lib/calculations";

const patchSchema = z.object({
  grams: z.number().min(0.1).max(5000).optional(),
  kcal: z.number().min(0).max(10000).optional(),
  protein: z.number().min(0).max(1000).optional(),
  carbs: z.number().min(0).max(1000).optional(),
  fat: z.number().min(0).max(1000).optional(),
});

/** PATCH /api/diary/item — edit grams (scales macros) or explicit values */
export async function PATCH(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const id = body.id as string;
    if (!id) throw new ApiError("VALIDATION", 400);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) throw new ApiError("VALIDATION", 400);

    const item = await db.mealLogItem.findFirst({
      where: { id, log: { userId: user.id } },
      include: { log: true },
    });
    if (!item) throw new ApiError("NOT_FOUND", 404);

    const data = itemPatch(item, parsed.data);
    const updated = await db.mealLogItem.update({ where: { id }, data });
    return Response.json({ ok: true, item: updated });
  } catch (e) {
    return errorResponse(e);
  }
}

/** DELETE /api/diary/item?id=... */
export async function DELETE(req: Request) {
  try {
    const user = await requireUser();
    const id = new URL(req.url).searchParams.get("id");
    if (!id) throw new ApiError("VALIDATION", 400);
    const item = await db.mealLogItem.findFirst({
      where: { id, log: { userId: user.id } },
    });
    if (!item) throw new ApiError("NOT_FOUND", 404);
    await db.mealLogItem.delete({ where: { id } });
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
