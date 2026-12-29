import { beforeEach, expect, test } from "bun:test";
import { applyEdit, emptyDay, isCacheable, isQueueable, opItems, withPending, type QueuedOp } from "./offline";
import { compareFoods, matchesFood } from "./food-match";
import type { DiaryResponse } from "./types";

const day: DiaryResponse = {
  date: "2026-12-29",
  logs: [],
  totals: { kcal: 500, protein: 20, carbs: 50, fat: 10, fiber: 5, sugar: 5, sodium: 100, satFat: 3 },
  plantGrams: 0,
  targets: null,
  burned: 0,
  addedBurned: 0,
  waterMl: 250,
  workouts: [],
  profile: null,
  templates: [],
};
let meal: QueuedOp;
beforeEach(() => {
  meal = {
    id: "a",
    uid: "u",
    path: "/api/diary",
    at: 0,
    body: {
      date: "2026-12-29",
      mealType: "lunch",
      items: [
        { name: "Pilav", grams: 200, kcal: 260, protein: 5 },
        { name: "Ayran", grams: 200, kcal: 70, protein: 4 },
      ],
    },
  };
});
const water: QueuedOp = { id: "w", uid: "u", path: "/api/water", at: 0, body: { date: "2026-12-29", deltaMl: 330 } };

test("bekleyen yemek ve su güne eklenir", () => {
  const r = withPending(day, [meal, water]);
  expect(r.totals.kcal).toBe(830);
  expect(r.totals.protein).toBe(29);
  expect(r.waterMl).toBe(580);
  expect(r.logs[0].items.length).toBe(2);
  expect(day.logs.length).toBe(0);
});

test("başka gün, reddedilen ve sunucuya ulaşmış kayıt sayılmaz", () => {
  expect(withPending({ ...day, date: "2026-12-28" }, [meal, water]).totals.kcal).toBe(500);
  expect(withPending(day, [{ ...meal, failed: "VALIDATION" }]).totals.kcal).toBe(500);
  const saved = { ...day, logs: [{ id: "a", date: day.date, mealType: "lunch", isTemplate: false, items: [], createdAt: "" }] };
  expect(withPending(saved, [meal]).totals.kcal).toBe(500);
});

test("bekleyen kaydın satırı ölçeklenir, silinir; son satır gidince kayıt düşer", () => {
  const scaled = applyEdit(meal, 0, { grams: 100 })!;
  expect(opItems(scaled)[0].kcal).toBe(130);
  const one = applyEdit(meal, 0)!;
  expect(opItems(one).map((i) => i.name)).toEqual(["Ayran"]);
  expect(applyEdit(one, 0)).toBeNull();
  const quick = { ...meal, body: { date: day.date, mealType: "snacks", quickAddKcal: 100 } };
  expect(opItems(applyEdit(quick, 0, { kcal: 150 })!)[0].kcal).toBe(150);
  expect(applyEdit(quick, 0)).toBeNull();
});

test("yalnız güvenli uçlar sıraya girer, hassas uçlar saklanmaz", () => {
  expect(isQueueable("POST", "/api/diary")).toBe(true);
  expect(isQueueable("DELETE", "/api/workouts")).toBe(false);
  expect(isQueueable("POST", "/api/auth/login")).toBe(false);
  expect(isCacheable("GET", "/api/diary?date=2026-12-29")).toBe(true);
  expect(isCacheable("GET", "/api/ai/coach?job=1")).toBe(false);
  expect(isCacheable("GET", "/api/export?format=json")).toBe(false);
});

test("yeni gün boş açılır, hedefler korunur", () => {
  const targets = { calories: 2000, protein: 1, carbs: 1, fat: 1 };
  const r = emptyDay({ ...day, targets }, "2026-12-30");
  expect([r.date, r.totals.kcal, r.waterMl, r.targets?.calories]).toEqual(["2026-12-30", 0, 0, 2000]);
});

test("internetsiz arama Türkçe harfleri eşler", () => {
  const foods = [{ name: "Etli Mantı" }, { name: "Mantı" }, { name: "Ispanak" }];
  expect(foods.filter((f) => matchesFood(f, "MANTI")).sort(compareFoods("MANTI")).map((f) => f.name)).toEqual(["Mantı", "Etli Mantı"]);
  expect(matchesFood(foods[2], "ıspanak")).toBe(true);
});
