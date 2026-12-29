/**
 * src/lib/micro-data.ts dosyasını üretir.
 *   bun scripts/micronutrients/build.ts <ABBREV.txt>
 * Kaynak: USDA National Nutrient Database for Standard Reference, Release 28 (kamu malı).
 * ABBREV.txt npm'deki fda-nutrient-database@1.0.2 paketinin data/ klasöründe de vardır.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { SEED_FOODS } from "../../src/lib/food-catalog";
import { FOODS, NO_DATA, USDA, type UsdaKey } from "./foods";

/** ABBREV sütunları, MICRO_KEYS sırasıyla: A, C, D, B12, folat (DFE), kalsiyum, demir, magnezyum, potasyum, çinko */
const COLS = [33, 20, 41, 31, 29, 10, 11, 12, 14, 16];

const file = process.argv[2];
if (!file) throw new Error("Kullanım: bun scripts/micronutrients/build.ts <ABBREV.txt>");
const rows = new Map(
  readFileSync(file, "latin1").split(/\r?\n/).filter(Boolean).map((l) => {
    const c = l.split("^").map((v) => v.replaceAll("~", ""));
    return [c[0], c] as const;
  })
);

const out: string[] = [];
for (const food of SEED_FOODS) {
  if (NO_DATA.includes(food.name)) continue;
  const mix = FOODS[food.name];
  if (!mix) throw new Error(`Eşleşme yok: ${food.name}`);
  const sum = new Array<number>(COLS.length).fill(0);
  let kcal = 0;
  let protein = 0;
  const missing = new Set<string>();
  for (const [k, grams] of Object.entries(mix) as [UsdaKey, number][]) {
    const r = rows.get(USDA[k]);
    if (!r) throw new Error(`USDA kaydı yok: ${k} ${USDA[k]}`);
    COLS.forEach((c, n) => {
      if (r[c] === "" && !missing.has(k)) missing.add(k);
      sum[n] += (Number(r[c]) * grams) / 100;
    });
    kcal += (Number(r[3]) * grams) / 100;
    protein += (Number(r[4]) * grams) / 100;
  }
  const off = Math.abs(kcal - food.kcal100) > Math.max(12, food.kcal100 * 0.15) || Math.abs(protein - food.protein100) > Math.max(1.5, food.protein100 * 0.25);
  if (off) console.log(`[!] ${food.name}: kcal ${Math.round(kcal)}/${food.kcal100}, protein ${protein.toFixed(1)}/${food.protein100}`);
  if (missing.size) console.log(`[-] ${food.name}: eksik ölçüm (${[...missing].join(", ")})`);
  out.push(`  ${JSON.stringify(food.name)}: [${sum.map((v) => Number(v.toPrecision(3))).join(", ")}],`);
}

writeFileSync(
  new URL("../../src/lib/micro-data.ts", import.meta.url),
  `/**
 * ÜRETİLEN DOSYA — elle değiştirme; bkz. scripts/micronutrients/build.ts
 * Katalogdaki yiyeceklerin 100 gramında: A (µg RAE), C (mg), D (µg), B12 (µg), folat (µg DFE),
 * kalsiyum, demir, magnezyum, potasyum, çinko (mg).
 * Kaynak: USDA SR28. Karma yemekler yaklaşık bileşimden hesaplanır.
 */
export const MICRO_PER_100: Record<string, readonly number[]> = {
${out.join("\n")}
};
`
);
console.log(`[+] ${out.length} yiyecek yazıldı`);
