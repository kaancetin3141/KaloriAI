/**
 * Besin notu (A–E) — 100 gram değerlerinden hesaplanan, nedenleri görünen saf skor.
 * KaloriAI'ın kendi ölçeğidir; resmî bir etiket (Nutri-Score vb.) değildir.
 */
export type FoodGrade = "A" | "B" | "C" | "D" | "E";
export type ScoreReason =
  | "highFiber"
  | "highProtein"
  | "wholePlant"
  | "highSugar"
  | "highSatFat"
  | "highSodium"
  | "highEnergy";

export interface ScoreInput {
  name?: string;
  category?: string | null;
  kcal100: number;
  protein100: number;
  fat100?: number;
  fiber100: number;
  sugar100: number;
  sodium100: number; // mg
  satFat100: number;
}

export interface FoodScore {
  grade: FoodGrade;
  score: number;
  good: ScoreReason[];
  bad: ScoreReason[];
}

const ALCOHOL_RE = /bira|şarap|rakı|votka|viski|beer|wine|vodka|whisk/i;

const cap = (x: number, max: number) => Math.min(max, Math.max(0, x));

/** Ayrıntılı değer hiç yoksa (ör. elle girilen gıda), çiğ malzemede ve alkolde not verilmez: null. */
export function scoreFood(f: ScoreInput): FoodScore | null {
  if (f.category === "ingredient") return null;
  if (f.category === "drink" && ALCOHOL_RE.test(f.name ?? "")) return null;
  const noDetail = f.sugar100 <= 0 && f.satFat100 <= 0 && f.sodium100 <= 0 && f.fiber100 <= 0;
  if (noDetail && f.kcal100 > 5) return null;

  const drink = f.category === "drink";
  const wholePlant = f.category === "fruit" || f.category === "vegetable";
  // Kuruyemiş ve zeytinyağı gibi doymamış yağ kaynakları enerjisiyle cezalandırılmaz;
  // meyvenin şekeri de lifiyle birlikte gelir.
  const fat = f.fat100 ?? 0;
  const goodFat = fat >= 40 && f.satFat100 / fat <= 0.2;
  const energy = goodFat ? 0 : cap((f.kcal100 - (drink ? 20 : 150)) / (drink ? 2 : 8), 25);
  const sugar = wholePlant ? 0 : cap((f.sugar100 - (drink ? 1 : 5)) * (drink ? 5 : 1.3), drink ? 50 : 30);
  const satFat = goodFat ? 0 : cap((f.satFat100 - 1.5) * 2.5, 20);
  const sodium = cap((f.sodium100 - 200) / 16, 20);
  const fiber = cap(f.fiber100 * 4, 16);
  const protein = cap(f.protein100 * 0.8, 16);

  const base = drink ? 80 : 65;
  const score = Math.round(
    cap(base - energy - sugar - satFat - sodium + fiber + protein + (wholePlant ? 15 : 0), 100)
  );
  const grade: FoodGrade = score >= 75 ? "A" : score >= 60 ? "B" : score >= 45 ? "C" : score >= 24 ? "D" : "E";

  const good: ScoreReason[] = [];
  const bad: ScoreReason[] = [];
  if (wholePlant) good.push("wholePlant");
  if (f.fiber100 >= 3) good.push("highFiber");
  if (f.protein100 >= 10) good.push("highProtein");
  if (sugar >= 8) bad.push("highSugar");
  if (satFat >= 6) bad.push("highSatFat");
  if (sodium >= 10) bad.push("highSodium");
  if (energy >= 10) bad.push("highEnergy");
  return { grade, score, good, bad };
}
