import { expect, test } from "bun:test";
import { SEED_FOODS } from "./food-catalog";
import { LIBRARY_RECIPES } from "./recipe-library";
import { MICRO_PER_100 } from "./micro-data";
import { MICRO_KEYS, ageOn, microTargets, summarizeMicros } from "./micros";
import { microIdeas, microsOf } from "./micro-foods";
import { NO_DATA } from "../../scripts/micronutrients/foods";

test("katalogdaki her yiyeceğin değeri var ya da bilerek boş", () => {
  for (const f of SEED_FOODS) {
    if (NO_DATA.includes(f.name)) expect(MICRO_PER_100[f.name]).toBeUndefined();
    else expect(MICRO_PER_100[f.name]?.length).toBe(MICRO_KEYS.length);
  }
  for (const row of Object.values(MICRO_PER_100)) expect(row.every((v) => Number.isFinite(v) && v >= 0)).toBe(true);
});

test("bilinen değerler: portakalda C, somonda D ve B12, sütte kalsiyum", () => {
  expect(microsOf({ name: "Portakal", grams: 200 })!.vitC).toBeCloseTo(106.4, 0);
  const s = microsOf({ name: "Grilled salmon", grams: 100 })!;
  expect(s.vitD).toBeCloseTo(13.1, 1);
  expect(s.b12).toBeCloseTo(2.8, 1);
  expect(microsOf({ name: "x", grams: 200, food: { name: "Süt (tam yağlı)", source: "SEED" } })!.calcium).toBeCloseTo(226, 0);
});

test("tarif kitaplığı ve tarif malzemesi tanınır, paketli ürün tanınmaz", () => {
  for (const r of LIBRARY_RECIPES) expect(microsOf({ name: r.name.tr, grams: 100 })).not.toBeNull();
  expect(microsOf({ name: "Tarifim — Ispanak", grams: 100 })!.folate).toBeCloseTo(194, 0);
  expect(microsOf({ name: "Badem", grams: 30, food: { name: "Badem", source: "OFF" } })).toBeNull();
  expect(microsOf({ name: "Bilinmeyen", grams: 100 })).toBeNull();
});

test("özet: kayıtlı gün ortalaması, kapsam ve kaynaklar", () => {
  const e = (date: string, name: string, grams: number, kcal: number) => ({ date, name, kcal, micros: microsOf({ name, grams }) });
  const s = summarizeMicros([e("2026-12-28", "Portakal", 200, 94), e("2026-12-29", "Kivi", 100, 61), e("2026-12-29", "Paket kek", 50, 155)]);
  expect(s.days).toBe(2);
  expect(s.values.vitC).toBeCloseTo((106.4 + 92.7) / 2, 0);
  expect(s.coverage).toBe(50);
  expect(s.sources.vitC.map((x) => x.name)).toEqual(["Portakal", "Kivi"]);
  expect(s.unknown).toEqual(["Paket kek"]);
  expect(summarizeMicros([]).coverage).toBe(0);
});

test("ihtiyaçlar cinsiyet ve yaşa göre değişir", () => {
  expect(microTargets("female", 30)).toMatchObject({ iron: 16, vitC: 95, calcium: 950 });
  expect(microTargets("female", 60).iron).toBe(11);
  expect(microTargets("male", 20)).toMatchObject({ iron: 11, calcium: 1000 });
  expect(microTargets(null, null).iron).toBe(16);
  expect(ageOn("2000-12-30", "2026-12-29")).toBe(25);
  expect(ageOn("bozuk", "2026-12-29")).toBeNull();
});

test("öneriler diyet ve alerjene uyar", () => {
  const names = (k: Parameters<typeof microIdeas>[0], p: Parameters<typeof microIdeas>[1]) => microIdeas(k, p).map((x) => x.name);
  expect(names("vitD", null)[0]).toBe("Izgara Somon");
  expect(names("b12", { dietPreference: "vegan" })).toEqual([]);
  expect(names("calcium", { allergens: "lactose" }).some((n) => /Süt|Yoğurt|Peynir|Kefir/.test(n))).toBe(false);
  expect(names("vitD", { dietPreference: "vegetarian" }).some((n) => /Somon|Levrek/.test(n))).toBe(false);
});
