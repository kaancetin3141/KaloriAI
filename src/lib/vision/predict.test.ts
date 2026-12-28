import { expect, test } from "bun:test";
import { SEED_FOODS } from "../food-catalog";
import { FOOD_LABELS } from "./labels";
import {
  CLASS_COUNT,
  CONFIDENT,
  EMBEDDING_SIZE,
  NOT_FOOD_THRESHOLD,
  interpret,
  rankCandidates,
} from "./predict";
import { parsePrints } from "./schema";

const vec = (i: number) => Array.from({ length: EMBEDDING_SIZE }, (_, j) => (i === j ? 1 : 0));
const logitsFor = (i: number) => Array.from({ length: CLASS_COUNT }, (_, j) => (i === j ? 20 : 0));

test("modelin tanıdığı her yiyecek katalogda porsiyonuyla var", () => {
  const byName = new Map(SEED_FOODS.map((f) => [f.name, f]));
  const missing = FOOD_LABELS.filter((l) => !byName.get(l.name)?.servings.length).map((l) => l.name);
  expect(missing).toEqual([]);
  expect(new Set(FOOD_LABELS.map((l) => l.name)).size).toBe(FOOD_LABELS.length);
});

test("en yüksek puanlı yiyecek ilk aday olur", () => {
  const r = interpret(logitsFor(7), vec(0));
  expect(r.candidates[0].label).toBe(FOOD_LABELS[7].name);
  expect(r.candidates[0].p).toBeGreaterThan(CONFIDENT);
  expect(r.notFood).toBeLessThan(NOT_FOOD_THRESHOLD);
});

test("yemek olmayan fotoğraf ayırt edilir", () => {
  expect(interpret(logitsFor(CLASS_COUNT - 1), vec(0)).notFood).toBeGreaterThan(NOT_FOOD_THRESHOLD);
});

test("etiket listesiyle uyuşmayan model reddedilir", () => {
  expect(() => interpret([1, 2, 3], vec(0))).toThrow();
});

const candidates = [
  { foodId: "pilav", p: 0.4 },
  { foodId: "bulgur", p: 0.2 },
];

test("model kararsızsa çok benzeyen fotoğraftaki düzeltme öne geçer", () => {
  const r = rankCandidates(candidates, vec(0), [{ foodId: "karniyarik", embedding: vec(0) }]);
  expect(r[0].foodId).toBe("karniyarik");
  expect(r[1].foodId).toBe("pilav");
  expect(r.reduce((a, c) => a + c.p, 0)).toBeLessThanOrEqual(1.0001);
});

test("model eminse düzeltme ikinci sırada kalır", () => {
  const r = rankCandidates([{ foodId: "pilav", p: 0.95 }], vec(0), [{ foodId: "karniyarik", embedding: vec(0) }]);
  expect(r.map((c) => c.foodId)).toEqual(["pilav", "karniyarik"]);
});

test("benzemeyen fotoğraftaki düzeltme sonucu değiştirmez", () => {
  expect(rankCandidates(candidates, vec(0), [{ foodId: "karniyarik", embedding: vec(1) }])).toEqual(candidates);
});

test("eski motorun renk kayıtları ve bozuk kayıtlar yok sayılır", () => {
  const rows = [
    { foodId: "eski", features: JSON.stringify(Array(16).fill(0.5)) },
    { foodId: "bozuk", features: "{" },
    { foodId: "yeni", features: JSON.stringify(vec(3)) },
  ];
  expect(parsePrints(rows).map((p) => p.foodId)).toEqual(["yeni"]);
});
