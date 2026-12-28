import { expect, test } from "bun:test";
import { SEED_FOODS } from "./food-catalog";
import { scoreFood } from "./food-score";
import { weekBudget, weekStart } from "./week-budget";
import { plantGramsOf } from "./plants";
import { topContributors } from "./contributors";
import { LIBRARY_RECIPES, recipeAllergens, recipeAllowed, recipeDiet, recipeNutrition } from "./recipe-library";

const food = (name: string) => SEED_FOODS.find((f) => f.name === name)!;
const recipe = (id: string) => LIBRARY_RECIPES.find((r) => r.id === id)!;

test("katalogda aynı ad iki kez yok", () => {
  expect(new Set(SEED_FOODS.map((f) => f.name)).size).toBe(SEED_FOODS.length);
});

test("besin notu bilinen yiyecekleri beklenen sıraya koyar", () => {
  const g = (n: string) => scoreFood(food(n))?.grade ?? "-";
  for (const n of ["Elma", "Brokoli", "Haşlanmış Mercimek"]) expect(g(n)).toBe("A");
  for (const n of ["Kola", "Sucuk", "Çikolata (Sütlü)"]) expect(["D", "E"]).toContain(g(n));
  expect(scoreFood(food("Kola"))!.bad).toContain("highSugar");
  expect(["A", "B"]).toContain(g("Badem"));
  expect(["A", "B"]).toContain(g("Zeytinyağı"));
  expect(["D", "E"]).toContain(g("Tereyağı"));
  expect(g("Bira")).toBe("-");
  expect(["A", "B"]).toContain(g("Süt (yarım yağlı)"));
});
test("ayrıntısı girilmemiş gıdaya not verilmez", () => {
  expect(scoreFood({ category: "general", kcal100: 200, protein100: 5, fiber100: 0, sugar100: 0, sodium100: 0, satFat100: 0 })).toBeNull();
});

test("hafta Pazartesi başlar", () => {
  expect(weekStart("2026-12-28")).toBe("2026-12-28");
  expect(weekStart("2027-01-03")).toBe("2026-12-28");
});
test("fazlalık kalan günlere yayılır, kayıtsız gün sıfır sayılmaz", () => {
  // Perşembe: Pzt 2300, Sal kayıt yok, Çar 2000 → 300 fazla / 4 gün
  const w = weekBudget({ today: "2026-12-31", target: 2000, sex: "male", byDate: [{ date: "2026-12-28", kcal: 2300 }, { date: "2026-12-30", kcal: 2000 }] });
  expect(w.balance).toBe(300);
  expect(w.loggedPastDays).toBe(2);
  expect(w.suggested).toBe(1930);
});
test("öneri günlük hedefin %10'undan ve güvenli sınırdan fazla sapmaz", () => {
  const over = [{ date: "2026-12-28", kcal: 6000 }];
  expect(weekBudget({ today: "2027-01-03", target: 2000, sex: "male", byDate: over }).suggested).toBe(1800);
  expect(weekBudget({ today: "2027-01-03", target: 1250, sex: "female", byDate: over }).suggested).toBe(1200);
  expect(weekBudget({ today: "2027-01-03", target: 2000, sex: "male", byDate: over, allowLower: false }).suggested).toBe(2000);
  expect(weekBudget({ today: "2027-01-03", target: 2000, sex: "male", byDate: [{ date: "2026-12-28", kcal: 500 }] }).suggested).toBe(2200);
});

test("meyve-sebze gramı: tam sebze, karma yemek, patates ve salata", () => {
  expect(plantGramsOf({ name: "x", grams: 150, food: { name: "Elma", category: "fruit" } })).toBe(150);
  expect(plantGramsOf({ name: "Menemen", grams: 100 })).toBeCloseTo(60);
  expect(plantGramsOf({ name: "Patates Püresi", grams: 200 })).toBe(0);
  expect(plantGramsOf({ name: "Çoban Salatası", grams: 100 })).toBeCloseTo(80);
  expect(plantGramsOf({ name: "Patates salatası", grams: 100 })).toBe(0);
  expect(plantGramsOf({ name: "Bol sebzeli menemen", grams: 400 })).toBeGreaterThan(200);
});

test("katkı dökümü aynı yiyeceği birleştirir ve pay hesaplar", () => {
  const it = (name: string, kcal: number) => ({ name, kcal, protein: 0, fiber: 0, sugar: 0, sodium: 0, satFat: 0 });
  const c = topContributors([it("Simit", 300), it("simit", 300), it("Kek — Un", 400)]);
  expect(c.kcal.total).toBe(1000);
  expect(c.kcal.top[0]).toEqual({ name: "Simit", amount: 600, pct: 60, times: 2 });
  expect(c.kcal.top[1].name).toBe("Un");
  expect(c.protein.top).toEqual([]);
});

test("her tarif katalogdan hesaplanır ve makul aralıkta kalır", () => {
  expect(new Set(LIBRARY_RECIPES.map((r) => r.id)).size).toBe(LIBRARY_RECIPES.length);
  for (const r of LIBRARY_RECIPES) {
    const n = recipeNutrition(r);
    expect(n.kcal, r.id).toBeGreaterThan(90);
    expect(n.kcal, r.id).toBeLessThan(700);
    // Makrolardan gelen enerji hesapla uyuşmalı
    expect(Math.abs(n.protein * 4 + n.carbs * 4 + n.fat * 9 - n.kcal) / n.kcal, r.id).toBeLessThan(0.2);
    const timed = r.steps.reduce((a, s) => a + (s.minutes ?? 0), 0);
    expect(timed, r.id).toBeLessThanOrEqual(r.minutes + 5);
  }
});
test("diyet ve alerjen filtresi malzemeden türetilir", () => {
  expect(recipeDiet(recipe("firinda-somon"))).toBe("any");
  expect(recipeDiet(recipe("sebzeli-menemen"))).toBe("vegetarian");
  expect(recipeDiet(recipe("zeytinyagli-fasulye"))).toBe("vegan");
  expect(recipeAllergens(recipe("havuclu-humus"))).toEqual(["sesame"]);
  expect(recipeAllowed(recipe("havuclu-humus"), { allergens: "gluten,sesame" })).toBe(false);
  // Kayıt ekranındaki serbest yazım
  expect(recipeAllowed(recipe("muzlu-yulaf"), { allergens: "Fıstık, Süt" })).toBe(false);
  expect(recipeAllowed(recipe("cilekli-kefir"), { allergens: "çilek" })).toBe(false);
  expect(recipeAllowed(recipe("zeytinyagli-fasulye"), { allergens: "fıstık, süt, gluten" })).toBe(true);
  expect(recipeAllowed(recipe("tavuklu-bulgur"), { dietPreference: "gluten_free" })).toBe(false);
  for (const r of LIBRARY_RECIPES.filter((x) => recipeDiet(x) !== "any"))
    expect(r.ingredients.some((it) => /tavuk|kıyma|somon|ton /i.test(it.food)), r.id).toBe(false);
});
