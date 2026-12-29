import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser, errorResponse, ApiError } from "@/lib/auth";
import { ensureSeedFoodsIfMissing } from "@/lib/food-catalog";
import { LIBRARY_RECIPES, libraryView, recipeAllowed } from "@/lib/recipe-library";

/** GET /api/recipes/library — hazır tarifler; diyet ve alerjenlere uymayanlar gizlenir. */
export async function GET() {
  try {
    const user = await requireUser();
    const profile = await db.profile.findUnique({
      where: { userId: user.id },
      select: { dietPreference: true, allergens: true },
    });
    const allowed = LIBRARY_RECIPES.filter((r) => recipeAllowed(r, profile));
    return Response.json({
      recipes: allowed.map(libraryView),
      hidden: LIBRARY_RECIPES.length - allowed.length,
    });
  } catch (e) {
    return errorResponse(e);
  }
}

const schema = z.object({ id: z.string().min(1).max(60), locale: z.enum(["tr", "en"]).default("tr") });

/** POST /api/recipes/library — hazır tarifi kullanıcının kendi tariflerine kopyalar. */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) throw new ApiError("VALIDATION", 400);
    const recipe = LIBRARY_RECIPES.find((r) => r.id === parsed.data.id);
    if (!recipe) throw new ApiError("NOT_FOUND", 404);

    const name = recipe.name[parsed.data.locale];
    const existing = await db.recipe.findFirst({ where: { userId: user.id, name, deletedAt: null }, select: { id: true } });
    if (existing) return Response.json({ ok: true, recipeId: existing.id });

    await ensureSeedFoodsIfMissing(db);
    const foods = await db.food.findMany({
      where: { source: "SEED", userId: null, deletedAt: null, name: { in: recipe.ingredients.map((i) => i.food) } },
      select: { id: true, name: true },
    });
    const idByName = new Map(foods.map((f) => [f.name, f.id]));
    const items = recipe.ingredients.map((i) => ({ foodId: idByName.get(i.food), grams: i.grams }));
    if (items.some((i) => !i.foodId)) throw new ApiError("NOT_FOUND", 404);

    const created = await db.recipe.create({
      data: {
        userId: user.id,
        name,
        servings: recipe.servings,
        items: { create: items as { foodId: string; grams: number }[] },
      },
    });
    return Response.json({ ok: true, recipeId: created.id });
  } catch (e) {
    return errorResponse(e);
  }
}
