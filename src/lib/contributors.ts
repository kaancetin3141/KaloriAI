/** "Nereden geliyor?" — bir besin değerine en çok katkı yapan yiyecekler. */
export const CONTRIBUTOR_NUTRIENTS = ["kcal", "protein", "fiber", "sugar", "sodium", "satFat"] as const;
export type ContributorNutrient = (typeof CONTRIBUTOR_NUTRIENTS)[number];

export type ContributorItem = { name: string } & Record<ContributorNutrient, number>;

export interface Contributor {
  name: string;
  amount: number;
  /** Toplam içindeki pay, 0–100 */
  pct: number;
  /** Kaç kez kaydedildi */
  times: number;
}

export function topContributors(
  items: ContributorItem[],
  limit = 5
): Record<ContributorNutrient, { total: number; top: Contributor[] }> {
  const groups = new Map<string, { name: string; times: number; sums: Record<ContributorNutrient, number> }>();
  for (const it of items) {
    // "Tarif — Malzeme" biçimindeki kalemler malzeme adıyla toplanır.
    const name = it.name.split(" — ").pop()!.trim() || it.name;
    const k = name.toLocaleLowerCase("tr");
    let g = groups.get(k);
    if (!g) {
      g = { name, times: 0, sums: { kcal: 0, protein: 0, fiber: 0, sugar: 0, sodium: 0, satFat: 0 } };
      groups.set(k, g);
    }
    g.times++;
    for (const n of CONTRIBUTOR_NUTRIENTS) g.sums[n] += it[n] ?? 0;
  }
  const all = [...groups.values()];
  const out = {} as Record<ContributorNutrient, { total: number; top: Contributor[] }>;
  for (const n of CONTRIBUTOR_NUTRIENTS) {
    const total = all.reduce((a, g) => a + g.sums[n], 0);
    out[n] = {
      total: Math.round(total),
      top: all
        .filter((g) => g.sums[n] > 0)
        .sort((a, b) => b.sums[n] - a.sums[n])
        .slice(0, limit)
        .map((g) => ({
          name: g.name,
          amount: Math.round(g.sums[n] * 10) / 10,
          pct: total > 0 ? Math.round((g.sums[n] / total) * 100) : 0,
          times: g.times,
        })),
    };
  }
  return out;
}
