import { expect, test } from "bun:test";
import { weekSummaryBody } from "./week-summary";

const base = { dayKcal: [1900, 2100, 2600], target: 2000, weights: [80, 79.6], unitSystem: "metric" };

test("özet kayıtlı günleri, ortalamayı, hedefi ve kilo değişimini söyler", () => {
  expect(weekSummaryBody(base, "tr")).toBe(
    "3 gün kayıt girdin. Günlük ortalaman 2.200 kcal, hedefin 2.000 kcal. 2 gün hedefini tutturdun. Kilon 0,4 kg azaldı."
  );
  expect(weekSummaryBody(base, "en")).toBe(
    "You logged 3 days. Your daily average was 2,200 kcal, your target is 2,000 kcal. You hit your target on 2 days. Your weight went down by 0.4 kg."
  );
});

test("hiç kayıt yoksa özet yoktur", () => {
  expect(weekSummaryBody({ ...base, dayKcal: [] }, "tr")).toBeNull();
  expect(weekSummaryBody({ ...base, dayKcal: [0, 0] }, "tr")).toBeNull();
});

test("hedef ya da ikinci tartı yoksa o cümle yazılmaz", () => {
  expect(weekSummaryBody({ ...base, target: null, weights: [80] }, "tr")).toBe("3 gün kayıt girdin. Günlük ortalaman 2.200 kcal.");
});

test("kilo değişmediyse ve birim libreyse doğru yazılır", () => {
  expect(weekSummaryBody({ ...base, target: null, weights: [80, 80] }, "tr")).toEndWith("Kilon aynı kaldı.");
  expect(weekSummaryBody({ ...base, target: null, weights: [80, 81], unitSystem: "imperial" }, "en")).toEndWith("went up by 2.2 lb.");
});

test("tek gün İngilizcede tekil yazılır", () => {
  expect(weekSummaryBody({ dayKcal: [2000], target: 2000, weights: [], unitSystem: "metric" }, "en")).toBe(
    "You logged 1 day. Your daily average was 2,000 kcal, your target is 2,000 kcal. You hit your target on 1 day."
  );
});
