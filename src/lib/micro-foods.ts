/**
 * Yiyecek adından vitamin/mineral değeri ve "bunu ne kapatır" önerileri.
 * Katalog ve tarif kitaplığını içerdiği için yalnız sunucuda kullanılır.
 */
import { SEED_FOODS } from "./food-catalog";
import { LIBRARY_RECIPES, recipeAllowed, type LibraryRecipe } from "./recipe-library";
import { MICRO_PER_100 } from "./micro-data";
import { MICRO_KEYS, emptyMicros, microTargets, type MicroKey, type MicroValues } from "./micros";

const key = (s: string) => s.trim().toLocaleLowerCase("tr");

const per100 = new Map<string, readonly number[]>();
for (const f of SEED_FOODS) {
  const row = MICRO_PER_100[f.name];
  if (!row) continue;
  per100.set(key(f.name), row);
  per100.set(key(f.nameEn), row);
}
for (const r of LIBRARY_RECIPES) {
  const grams = r.ingredients.reduce((a, i) => a + i.grams, 0);
  // Tuzun vitamini yok; değeri bilinmeyen başka malzeme varsa tarif de bilinmez
  if (!grams || r.ingredients.some((i) => i.food !== "Tuz" && !MICRO_PER_100[i.food])) continue;
  const row = MICRO_KEYS.map((_, n) => r.ingredients.reduce((a, i) => a + ((MICRO_PER_100[i.food]?.[n] ?? 0) * i.grams) / grams, 0));
  per100.set(key(r.name.tr), row);
  per100.set(key(r.name.en), row);
}

export function microsOf(item: { name: string; grams: number; food?: { name: string; source: string } | null }): MicroValues | null {
  // Paketli ya da elle eklenen ürünün adı katalogdakiyle aynı olsa da içeriği farklı olabilir
  if (item.food && item.food.source !== "SEED") return null;
  // "Tarif — Malzeme" kaleminde malzeme adı geçerlidir
  const name = item.food?.name ?? item.name.split(" — ").pop()!;
  const row = per100.get(key(name));
  if (!row || item.grams <= 0) return null;
  const out = emptyMicros();
  MICRO_KEYS.forEach((k, n) => (out[k] = (row[n] * item.grams) / 100));
  return out;
}

export interface MicroIdea {
  name: string;
  nameEn: string;
  grams: number;
  amount: number;
}

/** Öneri olarak anlamlı, tek malzemeli yiyecekler ve gösterilecek porsiyon (gram). */
const IDEAS: Record<string, number> = {
  "Izgara Somon": 150, "Izgara Levrek": 150, "Ton Balığı Konserve (suda)": 80, "Haşlanmış Midye": 80, "Haşlanmış Karides": 100,
  "Izgara Dana Biftek": 120, "Kuzu Pirzola": 120, "Izgara Tavuk But": 120, "Izgara Hindi Göğsü": 120, "Yumurta (haşlanmış)": 110,
  "Süt (yarım yağlı)": 200, "Yoğurt (sade, tam yağlı)": 200, "Süzme Yoğurt": 100, "Beyaz Peynir": 40, "Kaşar Peyniri": 30, "Kefir": 200,
  "Haşlanmış Mercimek": 150, "Haşlanmış Nohut": 150, "Haşlanmış Barbunya": 150, "Tofu (sert)": 100, "Edamame": 100,
  "Yulaf Ezmesi": 40, "Tam Buğday Ekmek": 60, "Kinoa (pişmiş)": 150, "Pişmiş Bulgur": 180,
  "Ispanak": 100, "Semizotu": 100, "Marul": 80, "Brokoli": 150, "Kırmızı Biber": 80, "Yeşil Biber": 80, "Havuç": 80, "Domates": 150,
  "Bezelye": 120, "Mantar": 100, "Karnabahar": 150,
  "Portakal": 150, "Kivi": 80, "Çilek": 150, "Kavun": 200, "Muz": 120, "Avokado": 80, "Kayısı": 100,
  "Badem": 30, "Fındık": 30, "Ceviz": 30, "Antep Fıstığı": 30, "Tahin": 20,
};

const byName = new Map(SEED_FOODS.map((f) => [f.name, f]));

/** Bir porsiyonunda en çok bulunan, profildeki diyet ve alerjenlere uyan yiyecekler. */
export function microIdeas(
  micro: MicroKey,
  profile: { dietPreference?: string | null; allergens?: string | null } | null,
  limit = 4
): MicroIdea[] {
  const n = MICRO_KEYS.indexOf(micro);
  return Object.entries(IDEAS)
    .filter(([food]) => recipeAllowed({ ingredients: [{ food }] } as unknown as LibraryRecipe, profile))
    .map(([food, grams]) => ({
      name: food,
      nameEn: byName.get(food)!.nameEn,
      grams,
      amount: (MICRO_PER_100[food][n] * grams) / 100,
    }))
    // Günlük ihtiyacın %5'ini bile karşılamayan yiyecek öneri sayılmaz
    .filter((x) => x.amount >= microTargets(null, null)[micro] * 0.05)
    .sort((a, b) => b.amount - a.amount)
    .slice(0, limit);
}
