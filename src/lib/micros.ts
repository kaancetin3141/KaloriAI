/**
 * Vitamin ve mineral takibi: anahtarlar, günlük ihtiyaç ve saf hesaplar.
 * İhtiyaç değerleri EFSA'nın yetişkin değerleridir (PRI, yoksa AI). Çinko 600 mg/gün
 * fitat içeren karma beslenme içindir. Hamilelik ve emzirme kapsam dışıdır.
 */
export const MICRO_KEYS = [
  "vitA",
  "vitC",
  "vitD",
  "b12",
  "folate",
  "calcium",
  "iron",
  "magnesium",
  "potassium",
  "zinc",
] as const;
export type MicroKey = (typeof MICRO_KEYS)[number];
export type MicroValues = Record<MicroKey, number>;

export const MICRO_UNIT: Record<MicroKey, "µg" | "mg"> = {
  vitA: "µg",
  vitC: "mg",
  vitD: "µg",
  b12: "µg",
  folate: "µg",
  calcium: "mg",
  iron: "mg",
  magnesium: "mg",
  potassium: "mg",
  zinc: "mg",
};

/** Menopoz yaşı kişiye göre değişir; 51 yaş yaklaşık sınırdır. */
export function microTargets(sex: string | null | undefined, age: number | null): MicroValues {
  const f = sex === "female";
  const m = sex === "male";
  // Cinsiyet girilmemişse iki değerin yükseği kullanılır
  const by = (male: number, female: number) => (f ? female : m ? male : Math.max(male, female));
  return {
    vitA: by(750, 650),
    vitC: by(110, 95),
    vitD: 15,
    b12: 4,
    folate: 330,
    calcium: age !== null && age < 25 ? 1000 : 950,
    iron: age !== null && age >= 51 ? 11 : by(11, 16),
    magnesium: by(350, 300),
    potassium: 3500,
    zinc: by(11.7, 9.3),
  };
}

export function ageOn(birthDate: string | null | undefined, today: string): number | null {
  if (!birthDate || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return null;
  const age = Number(today.slice(0, 4)) - Number(birthDate.slice(0, 4)) - (today.slice(5) < birthDate.slice(5) ? 1 : 0);
  return age >= 0 && age < 130 ? age : null;
}

export const emptyMicros = (): MicroValues => Object.fromEntries(MICRO_KEYS.map((k) => [k, 0])) as MicroValues;

export interface MicroSource {
  name: string;
  amount: number;
}

export interface MicroSummary {
  /** Günlük ortalama */
  values: MicroValues;
  /** Kalorinin yüzde kaçı için değer bilindi (0–100) */
  coverage: number;
  /** Kayıt bulunan gün sayısı */
  days: number;
  /** Her besin için en çok katkı yapan üç yiyecek (dönem toplamı) */
  sources: Record<MicroKey, MicroSource[]>;
  /** Değeri bilinmeyen yiyecekler, kaloriye göre en büyük üçü */
  unknown: string[];
}

export interface MicroEntry {
  date: string;
  name: string;
  kcal: number;
  /** null = bu yiyecek için değer yok */
  micros: MicroValues | null;
}

export function summarizeMicros(entries: MicroEntry[]): MicroSummary {
  const days = new Set(entries.map((e) => e.date)).size;
  const total = emptyMicros();
  const byFood = new Map<string, { name: string; micros: MicroValues }>();
  const unknown = new Map<string, number>();
  let kcal = 0;
  let known = 0;
  for (const e of entries) {
    kcal += e.kcal;
    if (!e.micros) {
      unknown.set(e.name, (unknown.get(e.name) ?? 0) + e.kcal);
      continue;
    }
    known += e.kcal;
    const id = e.name.toLocaleLowerCase("tr");
    let g = byFood.get(id);
    if (!g) byFood.set(id, (g = { name: e.name, micros: emptyMicros() }));
    for (const k of MICRO_KEYS) {
      total[k] += e.micros[k];
      g.micros[k] += e.micros[k];
    }
  }
  const values = emptyMicros();
  const sources = {} as MicroSummary["sources"];
  for (const k of MICRO_KEYS) {
    values[k] = days ? total[k] / days : 0;
    sources[k] = [...byFood.values()]
      .filter((g) => g.micros[k] > 0)
      .sort((a, b) => b.micros[k] - a.micros[k])
      .slice(0, 3)
      .map((g) => ({ name: g.name, amount: g.micros[k] }));
  }
  return {
    values,
    coverage: kcal > 0 ? Math.round((known / kcal) * 100) : 0,
    days,
    sources,
    unknown: [...unknown].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n]) => n),
  };
}
