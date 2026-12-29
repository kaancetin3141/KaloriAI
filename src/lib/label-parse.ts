/**
 * Paket arkasındaki besin tablosunun metnini (OCR çıktısı) 100 g değerlerine çevirir.
 * Türkçe ve İngilizce etiketleri tanır. Bulamadığı değeri uydurmaz, boş bırakır.
 */
export interface LabelValues {
  kcal?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  satFat?: number;
  sugar?: number;
  fiber?: number;
  /** mg */
  sodium?: number;
}

export interface LabelReading {
  /** 100 g / 100 ml başına */
  values: LabelValues;
  /** Etikette yazan porsiyon (g/ml) */
  servingGrams?: number;
  /** Değerler porsiyondan 100 grama çevrildi */
  fromServing: boolean;
  /** Etikette 100 g ya da porsiyon bilgisi okunabildi mi? */
  basisKnown: boolean;
  /** Makrolardan hesaplanan kaloriyle etiketteki kalori uyuşuyor mu? null = hesaplanamadı */
  consistent: boolean | null;
}

type Row = Exclude<keyof LabelValues, "kcal" | "sodium"> | "salt" | "sodium" | "trans";

/** Sıra önemli: "doymuş yağ" satırı "yağ" olarak okunmamalı. */
const ROWS: [Row, RegExp][] = [
  ["trans", /trans|tekli|coklu|mono|poly|kolesterol|cholesterol/],
  ["satFat", /doymus|doymu[sg5]|saturate/],
  ["sugar", /seker|sugar/],
  ["fiber", /\blif|\bfib(er|re)|posa/],
  ["carbs", /karbon|carbo/],
  ["protein", /protein/],
  ["fat", /\byag\b|\byag[^a-z]|\bfat\b/],
  ["salt", /\btuz\b|\bsalt\b/],
  ["sodium", /sodyum|sodium/],
];

function plain(line: string): string {
  return line
    .toLocaleLowerCase("tr")
    .replace(/ı|î/g, "i")
    .replace(/ğ/g, "g")
    .replace(/ş/g, "s")
    .replace(/ç/g, "c")
    .replace(/ö/g, "o")
    .replace(/ü|û/g, "u")
    .replace(/â/g, "a")
    .replace(/(\d)\s*[,.]\s*(?=\d)/g, "$1.")
    // Parantez içindeki "(260g)" sık sık "(2609)" okunur
    .replace(/\((\d{2,3})9\)/g, "($1g)")
    .replace(/(^|[^a-z])o(?=[.,]?\d)/g, "$10")
    .replace(/(\d\.)o\b/g, "$10");
}

/** Satırdaki değerler; yüzdeler (günlük referans) atılır. */
function numbers(text: string, unit: "g" | "mg"): number[] {
  const out: number[] = [];
  for (const m of text.matchAll(/(%\s*)?(<\s*)?(\d+(?:\.\d+)?)\s*(%|mg|gr?\b|g|kcal|kj)?/g)) {
    if (m[1] || m[4] === "%") continue;
    let v = Number(m[3]);
    const u = m[4]?.startsWith("g") ? "g" : m[4];
    // OCR "10g" yazısını sık sık "109" okur
    if (!u && unit === "g" && v > 100 && /9$/.test(m[3])) v = Number(m[3].slice(0, -1));
    if (u === "mg" && unit === "g") v /= 1000;
    if (u === "g" && unit === "mg") v *= 1000;
    out.push(v);
  }
  return out;
}

function energies(text: string): number[] {
  const nums = [...text.matchAll(/(\d+(?:\.\d+)?)\s*(kcal|kkal|cal|kj)?/g)].map((m) => ({ v: Number(m[1]), u: m[2] }));
  const kcal = nums.filter((n) => n.u && n.u !== "kj").map((n) => n.v);
  if (kcal.length) return kcal;
  // "Enerji (kJ/kcal) 1046/250": oranı 4,18 olan çiftin küçüğü kcal'dir
  const pairs: number[] = [];
  for (let k = 0; k + 1 < nums.length; k++) {
    const [a, b] = [nums[k].v, nums[k + 1].v];
    if (Math.min(a, b) > 0 && Math.abs(Math.max(a, b) / Math.min(a, b) - 4.184) < 0.25) pairs.push(Math.min(a, b));
  }
  if (pairs.length) return pairs;
  if (/kj/.test(text)) return nums.map((n) => (/kcal|kkal/.test(text) ? n.v : n.v / 4.184));
  return nums.map((n) => n.v);
}

function isConsistent({ kcal, protein, carbs, fat, fiber = 0 }: LabelValues): boolean | null {
  if (kcal === undefined || protein === undefined || carbs === undefined || fat === undefined) return null;
  const low = protein * 4 + carbs * 4 + fat * 9 - fiber * 4;
  const high = protein * 4 + carbs * 4 + fat * 9 + fiber * 2;
  const slack = Math.max(12, kcal * 0.12);
  return kcal >= low - slack && kcal <= high + slack;
}

/**
 * Bir okumada kaçan satırı aynı fotoğrafın başka bir okumasından tamamlar.
 * Sonuç etiketteki kaloriyle tutmuyorsa tamamlamaz, ilk okuma aynen döner.
 */
export function fillGaps(base: LabelReading, other: LabelReading): LabelReading {
  if (base.basisKnown !== other.basisKnown || base.fromServing !== other.fromServing) return base;
  const values = { ...other.values, ...base.values };
  return isConsistent(values) ? { ...base, values, consistent: true } : base;
}

const HUNDRED = /\b100\s*(?:g|gr|ml|9)\b/;
const SERVING = /porsiyon|serving|portion|adet|dilim|paket|bardak|\bcup\b/;

export function parseLabel(text: string): LabelReading {
  const lines = text.split(/\r?\n/).map((l) => plain(l).replace(/(?:calories|cal\.?) from fat\s*\d*|yagdan gelen (?:enerji|kalori)\s*\d*/g, " ")).filter((l) => l.trim());
  const all = lines.join("\n");

  // Hangi sütun 100 g?
  let column = 0;
  const has100 = HUNDRED.test(all);
  const header = lines.find((l) => HUNDRED.test(l));
  if (header) {
    const at100 = header.search(HUNDRED);
    const atServing = header.search(SERVING);
    const otherGrams = [...header.matchAll(/\b(\d+)\s*(?:g|gr|ml)\b/g)].find((m) => Number(m[1]) !== 100);
    const other = otherGrams?.index ?? atServing;
    if (other >= 0 && other < at100 && atServing >= 0) column = 1;
  }

  let servingGrams: number | undefined;
  for (const l of lines) {
    if (!SERVING.test(l)) continue;
    const grams = [...l.matchAll(/(\d+(?:\.\d+)?)\s*(?:g|gr|ml)\b/g)].map((m) => Number(m[1])).find((n) => n !== 100 && n >= 2 && n <= 1000);
    if (grams) {
      servingGrams = grams;
      break;
    }
  }

  const pick = (ns: number[]) => ns[Math.min(column, ns.length - 1)];
  const values: LabelValues = {};
  const set = (key: keyof LabelValues, v: number | undefined) => {
    if (v !== undefined && Number.isFinite(v) && values[key] === undefined) values[key] = v;
  };

  lines.forEach((line, k) => {
    // Değer bazen alt satıra kayar; alt satır başka bir besin adı içermiyorsa oraya da bakılır
    const next = lines[k + 1] ?? "";
    const nextIsValue = /\d/.test(next) && !/[a-z]{4,}/.test(next.replace(/kcal/g, ""));
    if (/enerji|energy|calorie|kalori|kcal/.test(line) && !/calorie diet|gunluk|referans|based on/.test(line)) {
      let e = energies(line.replace(HUNDRED, " "));
      if (!e.length && nextIsValue) e = energies(/kj/.test(line) && !/kcal|kj/.test(next) ? `${next} kcal/kj` : next);
      const kcal = pick(e.filter((v) => v > 0 || e.length === 1));
      set("kcal", kcal);
      if (!ROWS.some(([, re]) => re.test(line))) return;
    }
    // Bir satırda birden çok besin olabilir: "Protein 17g  Total Fat 10g"
    const found = ROWS.flatMap(([row, re]) => {
      const m = re.exec(line);
      return m ? [{ row, at: m.index, end: m.index + m[0].length }] : [];
    }).sort((a, b) => a.at - b.at);
    const rows = found.filter((f, i) => !(f.row === "fat" && i > 0 && /doy|satur|trans/.test(line.slice(found[i - 1].at, f.at))));
    rows.forEach((f, i) => {
      if (f.row === "trans") return;
      const segment = line.slice(f.end, rows[i + 1]?.at);
      const unit = f.row === "sodium" ? "mg" : "g";
      let ns = numbers(segment, unit);
      if (!ns.length && rows.length === 1 && nextIsValue) ns = numbers(next, unit);
      const v = pick(ns);
      if (v === undefined) return;
      // Etikette tuz yazar; sodyum = tuz / 2,5
      if (f.row === "salt") set("sodium", v * 400);
      else set(f.row as keyof LabelValues, v);
    });
  });

  const fromServing = !has100 && servingGrams !== undefined;
  if (fromServing) {
    for (const key of Object.keys(values) as (keyof LabelValues)[]) values[key] = (values[key]! * 100) / servingGrams!;
  }
  // 100 gramda olamayacak değer yanlış okunmuştur
  for (const key of Object.keys(values) as (keyof LabelValues)[]) {
    const max = key === "kcal" ? 900 : key === "sodium" ? 40000 : 100;
    if (values[key]! > max) delete values[key];
    else values[key] = Math.round(values[key]! * (key === "kcal" || key === "sodium" ? 1 : 10)) / (key === "kcal" || key === "sodium" ? 1 : 10);
  }
  if (values.fat !== undefined && values.satFat !== undefined && values.satFat > values.fat) delete values.satFat;
  if (values.carbs !== undefined && values.sugar !== undefined && values.sugar > values.carbs) delete values.sugar;

  return { values, servingGrams, fromServing, basisKnown: has100 || fromServing, consistent: isConsistent(values) };
}
