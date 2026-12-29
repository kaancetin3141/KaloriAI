/** Türkçe-duyarlı yiyecek adı eşleme; sunucu araması ve internetsiz arama ortak kullanır. */
const TR_FOLD: [RegExp, string][] = [
  [/İ/g, "i"],
  [/I/g, "ı"],
  [/Â/g, "â"],
  [/â/g, "a"],
  [/Û/g, "û"],
  [/û/g, "u"],
  [/Ô/g, "ô"],
  [/ô/g, "o"],
];

export function trNormalize(s: string): string {
  let out = s;
  for (const [re, to] of TR_FOLD) out = out.replace(re, to);
  return out.toLocaleLowerCase("tr");
}

interface Named {
  name: string;
  nameEn?: string | null;
  isVerified?: boolean;
}

export function matchesFood(f: Named, q: string): boolean {
  const nq = trNormalize(q);
  return trNormalize(f.name).includes(nq) || (f.nameEn ? trNormalize(f.nameEn).includes(nq) : false);
}

/** Sıralama: doğrulanmış, önekle başlayan, TR alfabetik */
export function compareFoods(q: string): (a: Named, b: Named) => number {
  const nq = trNormalize(q);
  return (a, b) => {
    const av = a.isVerified ? 0 : 1;
    const bv = b.isVerified ? 0 : 1;
    if (av !== bv) return av - bv;
    const as = trNormalize(a.name).startsWith(nq) ? 0 : 1;
    const bs = trNormalize(b.name).startsWith(nq) ? 0 : 1;
    if (as !== bs) return as - bs;
    return trNormalize(a.name).localeCompare(trNormalize(b.name), "tr");
  };
}
