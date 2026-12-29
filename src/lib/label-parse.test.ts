import { describe, expect, test } from "bun:test";
import { fillGaps, parseLabel } from "./label-parse";

describe("besin etiketi okuma", () => {
  test("Türkçe etiket, 100 g ve porsiyon sütunu", () => {
    const r = parseLabel(`ENERJİ VE BESİN ÖĞELERİ
Ortalama değerler 100 g için 30 g porsiyon için %BRD
Enerji 2105 kJ / 503 kcal 632 kJ / 151 kcal %8
Yağ 25,0 g 7,5 g %11
- Doymuş Yağ 12,0 g 3,6 g %18
Karbonhidrat 62,0 g 18,6 g %7
- Şekerler 30,0 g 9,0 g %10
Lif 3,0 g 0,9 g
Protein 6,0 g 1,8 g %4
Tuz 0,75 g 0,23 g %4`);
    expect(r.values).toEqual({ kcal: 503, fat: 25, satFat: 12, carbs: 62, sugar: 30, fiber: 3, protein: 6, sodium: 300 });
    expect(r).toMatchObject({ fromServing: false, basisKnown: true, consistent: true, servingGrams: 30 });
  });

  test("porsiyon sütunu önce yazılmışsa 100 g sütunu alınır", () => {
    const r = parseLabel(`Porsiyon (40 g) 100 g
Enerji (kJ/kcal) 640/153 1600/382
Yağ (g) 2,8 7,0
Karbonhidrat (g) 26,8 67,0
Protein (g) 5,2 13,0`);
    expect(r.values).toMatchObject({ kcal: 382, fat: 7, carbs: 67, protein: 13 });
    expect(r.consistent).toBe(true);
  });

  test("yalnız porsiyon yazan ABD etiketi 100 grama çevrilir", () => {
    const r = parseLabel(`Nutrition Facts
Serving Size 1 Cup (260g)
Calories 290 Calories from Fat 90
Total Fat 10g 15%
Saturated Fat 4.5g 23%
Trans Fat 0.5g
Cholesterol 20mg 7%
Sodium 1020mg 43%
Total Carbohydrate 33g 11%
Dietary Fiber 8g 32%
Sugars 3g
Protein 17g
2,000 calorie diet`);
    expect(r.fromServing).toBe(true);
    expect(r.values).toEqual({ kcal: 112, fat: 3.8, satFat: 1.7, carbs: 12.7, fiber: 3.1, sugar: 1.2, protein: 6.5, sodium: 392 });
  });

  test("g harfi 9 okunmuşsa düzeltir, saçma değeri almaz", () => {
    const r = parseLabel(`100 g için
Enerji 250 kcal
Yağ 109
Karbonhidrat 459
Protein 870 g`);
    expect(r.values).toMatchObject({ kcal: 250, fat: 10, carbs: 45 });
    expect(r.values.protein).toBeUndefined();
  });

  test("tutmayan kaloriyi işaretler, boş metinden değer uydurmaz", () => {
    expect(parseLabel("100 g\nEnerji 90 kcal\nYağ 25 g\nKarbonhidrat 60 g\nProtein 6 g").consistent).toBe(false);
    expect(parseLabel("Son tüketim tarihi 12.05.2027").values).toEqual({});
  });
});

test("OCR'ın kaçırdığı satır ikinci okumadan tamamlanır, kaloriyle tutmuyorsa tamamlanmaz", () => {
  const first = parseLabel("100 g için  30 g porsiyon\nEnerji 1046 kJ /250kcal\nKarbonhidrat 31,0 g\nProtein 8,6 g");
  const second = parseLabel("100 g için\nYağ\n9,5 9g");
  expect(first.consistent).toBeNull();
  expect(fillGaps(first, second)).toMatchObject({ values: { kcal: 250, fat: 9.5 }, consistent: true });
  expect(fillGaps(first, parseLabel("100 g için\nYağ 45 g")).values.fat).toBeUndefined();
});

test("parantezli porsiyonda g yerine 9 okunursa düzelir", () => {
  const r = parseLabel("Serving Size 1 Cup (2609)\nCalories 290\nTotal Fat 10g\nTotal Carbohydrate 33g\nProtein 17g");
  expect(r).toMatchObject({ servingGrams: 260, fromServing: true, values: { kcal: 112 } });
});
