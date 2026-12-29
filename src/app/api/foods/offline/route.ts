import { db } from "@/lib/db";
import { requireUser, errorResponse } from "@/lib/auth";

/** GET /api/foods/offline — internetsiz arama için telefonda saklanan yiyecek listesi (katalog + kullanıcının kendi gıdaları) */
export async function GET() {
  try {
    const user = await requireUser();
    const foods = await db.food.findMany({
      where: { deletedAt: null, OR: [{ userId: null, source: "SEED" }, { userId: user.id }] },
      select: {
        id: true,
        name: true,
        nameEn: true,
        brand: true,
        source: true,
        barcode: true,
        category: true,
        kcal100: true,
        protein100: true,
        carb100: true,
        fat100: true,
        fiber100: true,
        sugar100: true,
        sodium100: true,
        satFat100: true,
        isVerified: true,
        servings: { select: { id: true, label: true, grams: true } },
        favorites: { where: { userId: user.id }, select: { id: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 1000,
    });
    return Response.json({ foods: foods.map(({ favorites, ...f }) => ({ ...f, isFavorite: favorites.length > 0 })) });
  } catch (e) {
    return errorResponse(e);
  }
}
