/**
 * Meyve-sebze takibi: günde 400 g ≈ 5 porsiyon (80 g). Patates ve meyve suyu sayılmaz.
 * Karma yemeklerdeki sebze payı yaklaşıktır.
 * Katalog ve tarif kitaplığını içerdiği için yalnız sunucuda kullanılır.
 */
import { SEED_FOODS } from "./food-catalog";
import { LIBRARY_RECIPES, recipeNutrition } from "./recipe-library";
import { PLANT_TARGET_G } from "./plant-goal";

export { PLANT_TARGET_G };

const DISH_SHARE: Record<string, number> = {
  Menemen: 0.6,
  Karnıyarık: 0.55,
  Musakka: 0.5,
  "Bamya Yemeği": 0.75,
  "Pırasa Yemeği": 0.7,
  "Kabak Mücveri": 0.5,
  "Etli Biber Dolması": 0.4,
  "Domates Çorbası": 0.5,
  Cacık: 0.35,
  "Acılı Ezme": 0.85,
  Alinazik: 0.35,
  "Ispanaklı Börek": 0.25,
};

const key = (s: string) => s.trim().toLocaleLowerCase("tr");

const shareByName = new Map<string, number>();
for (const f of SEED_FOODS) {
  const share = f.category === "fruit" || f.category === "vegetable" ? 1 : DISH_SHARE[f.name];
  if (!share) continue;
  shareByName.set(key(f.name), share);
  shareByName.set(key(f.nameEn), share);
}
for (const r of LIBRARY_RECIPES) {
  const n = recipeNutrition(r);
  const share = n.grams > 0 ? n.plantGrams / n.grams : 0;
  if (!share) continue;
  shareByName.set(key(r.name.tr), share);
  shareByName.set(key(r.name.en), share);
}

const SALAD_RE = /\b(salata(sı)?|salad)$/;
const NOT_VEG_SALAD_RE = /patates|makarna|rus|ton |tavuk|potato|pasta|tuna|chicken|egg|yumurta/;

/** Bir defter kaleminin yaklaşık meyve-sebze gramı. */
export function plantGramsOf(item: {
  name: string;
  grams: number;
  food?: { name: string; category: string } | null;
}): number {
  const cat = item.food?.category;
  if (cat === "fruit" || cat === "vegetable") return item.grams;
  const share =
    shareByName.get(key(item.food?.name ?? item.name)) ??
    (SALAD_RE.test(key(item.name)) && !NOT_VEG_SALAD_RE.test(key(item.name)) ? 0.8 : 0);
  return item.grams * share;
}
