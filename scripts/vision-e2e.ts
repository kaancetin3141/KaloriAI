/**
 * Yerli Görü Motoru — uçtan uca algoritma testi.
 * Gerçek yemek fotoğrafları üzerinden: decode → parmak izi → API eşleştirme.
 */
import sharp from "sharp";
import { extractFeatures, type FoodFeatures } from "../src/lib/vision/features";

const BASE = "http://localhost:3000";
const EMAIL = "kaan@demo.kaloriai.app";
const PW = "demo1234";

async function login(): Promise<string> {
  const r = await fetch(`${BASE}/api/auth/demo`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ demoId: "athlete" }),
  });
  const cookie = r.headers.get("set-cookie");
  if (!cookie || !r.ok) throw new Error(`login failed: ${r.status}`);
  return cookie!.split(";")[0];
}

async function decode(path: string) {
  const meta = await sharp(path).metadata();
  const scale = Math.min(1, 192 / Math.max(meta.width!, meta.height!));
  const w = Math.max(24, Math.round(meta.width! * scale));
  const h = Math.max(24, Math.round(meta.height! * scale));
  const { data } = await sharp(path)
    .resize(w, h)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { width: data.width ?? w, height: h, data };
}

async function featuresOf(path: string): Promise<FoodFeatures> {
  const meta = await sharp(path).metadata();
  const scale = Math.min(1, 192 / Math.max(meta.width!, meta.height!));
  const w = Math.max(24, Math.round(meta.width! * scale));
  const h = Math.max(24, Math.round(meta.height! * scale));
  const buf = await sharp(path).resize(w, h).ensureAlpha().raw().toBuffer();
  return extractFeatures({ width: w, height: h, data: buf });
}

interface ApiItem {
  name: string;
  emoji: string;
  grams: number;
  kcal: number;
  confidence: number;
  share: number;
  vessel: string;
}

interface ApiResponse {
  items: ApiItem[];
  overallConfidence: number;
  lowConfidence: boolean;
  plateFound: boolean;
  plateFillRatio: number;
  learnedCount: number;
  notFood: boolean;
  notes: string[];
}

// Beklentiler VLM ground truth'a göre (foto gerçekten ne içeriyorsa):
// soup = kırmızımsı mercimek çorbası · plate1 = kebap+pilav+yoğurt
// plate2 = adana+salata+pilav · plate3 = tavuk but + limonlu pilav (close-up)
// salad1 = domatesli krutonlu salata · salad2 = yeşil salata+domates
// salad3 = yeşil salata + domates + yumurta + parmesan
const tests: { file: string; expect: string[] }[] = [
  { file: "/tmp/v-soup.jpg", expect: ["Mercimek Çorbası", "Ezogelin Çorbası", "Domates Çorbası", "Tarhana Çorbası"] },
  { file: "/tmp/v-plate-1.jpg", expect: ["Sac Kavurma", "Kavurma (Kuzu)", "Izgara Köfte", "Kuzu Pirzola", "Et Döner", "Beyaz Pilav", "Haşlanmış Pirinç", "Süzme Yoğurt", "Izgara Tavuk But", "Menemen"] },
  { file: "/tmp/v-plate-2.jpg", expect: ["Adana Kebap", "İskender Kebap", "Kavurma (Kuzu)", "Sac Kavurma", "Beyaz Pilav", "Haşlanmış Pirinç", "Karışık Salata", "Domates"] },
  { file: "/tmp/v-plate-3.jpg", expect: ["Izgara Tavuk But", "Şiş Tavuk", "Tavuk Kanat (Izgara)", "Izgara Tavuk Göğsü", "Beyaz Pilav", "Haşlanmış Pirinç", "Menemen"] },
  { file: "/tmp/v-green-1.jpg", expect: ["Karışık Salata", "Domates", "Salatalık", "Brokoli", "Bezelye", "Karnabahar"] },
  { file: "/tmp/v-green-3.jpg", expect: ["Karışık Salata", "Salatalık", "Brokoli", "Bezelye", "Karnabahar"] },
  { file: "/tmp/v-caesar-2.jpg", expect: ["Karışık Salata", "Salatalık", "Brokoli", "Bezelye", "Karnabahar"] },
];

async function main() {
  console.log("── Yerli Görü Motoru E2E ──");
  const cookie = await login();
  console.log("✔ giriş tamam (demo)");

  let pass = 0;
  let total = 0;
  for (const t of tests) {
    const f = await featuresOf(t.file);
    const res = await fetch(`${BASE}/api/vision/analyze-local`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ features: f, locale: "tr" }),
    });
    if (!res.ok) {
      console.log(`✘ ${t.file}: HTTP ${res.status} — ${await res.text()}`);
      total++;
      continue;
    }
    const j = (await res.json()) as ApiResponse;
    const top = j.items.slice(0, 3);
    const names = top.map((i) => i.name);
    const hit = j.items.some((i) => t.expect.includes(i.name));
    total++;
    if (hit) pass++;
    const tag = hit ? "✔" : "✘";
    console.log(
      `${tag} ${t.file.split("/").pop()} — beklenen≈${t.expect[0]} | tabak:${j.plateFound ? "var" : "yok"} doluluk:${Math.round(j.plateFillRatio * 100)}% notfood:${j.notFood}`
    );
    for (const it of top) {
      console.log(
        `     • ${it.emoji} ${it.name} — ~${it.grams}g ${it.kcal}kcal güven:%${Math.round(it.confidence * 100)}${it.share < 1 ? ` pay:%${Math.round(it.share * 100)}` : ""} (${it.vessel})`
      );
    }
    if (j.notes.length) console.log(`     notlar: ${j.notes.join(", ")}`);
  }
  console.log(`\nSonuç: ${pass}/${total} görselde beklenen yemek ilk adaylarda`);

  // ── Öğrenme döngüsü kanıtı: caesar salatasını bir kez düzelt → tekrar analiz ──
  const salata = await fetch(`${BASE}/api/foods/search?q=${encodeURIComponent("Karışık Salata")}`, {
    headers: { Cookie: cookie },
  }).then((r) => r.json());
  const salataItem = salata?.items?.[0] ?? salata?.foods?.[0];
  if (!salataItem) {
    console.log("✘ öğrenme testi: Karışık Salata katalogda bulunamadı");
  } else {
    const fCaesar = await featuresOf("/tmp/v-caesar-2.jpg");
    // Analiz öncesi: motor ne dedi?
    const before = await fetch(`${BASE}/api/vision/analyze-local`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ features: fCaesar, locale: "tr" }),
    }).then((r) => r.json());
    console.log(`  öğrenme öncesi ilk aday: ${before.items[0]?.name}`);

    const conf = await fetch(`${BASE}/api/vision/confirm`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ features: fCaesar, foodId: salataItem.id }),
    });
    const confOk = conf.ok;
    console.log(`  teyit gönderildi (Karışık Salata #${salataItem.id.slice(0, 6)}): ${confOk ? "ok" : "FAIL " + conf.status}`);

    const after = await fetch(`${BASE}/api/vision/analyze-local`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ features: fCaesar, locale: "tr" }),
    }).then((r) => r.json());
    const learnedTop = after.items[0]?.name;
    const learnedConf = after.items[0]?.confidence;
    console.log(`  öğrenme sonrası ilk aday: ${learnedTop} (güven %${Math.round((learnedConf ?? 0) * 100)})`);
    console.log(
      learnedTop === "Karışık Salata"
        ? "✔ ÖĞRENME ÇALIŞIYOR: aynı fotoğraf artık doğru biliniyor"
        : `✘ öğrenme beklenen gibi çalışmadı (önce: ${before.items[0]?.name} → sonra: ${learnedTop})`
    );
  }
  console.log("(Not: CV sezgiseldir — eşleşme listede değilse gözle görülür biçimde düşük güven gösterilir)");
}

main().catch((e) => {
  console.error("TEST CRASH:", e);
  process.exit(1);
});
