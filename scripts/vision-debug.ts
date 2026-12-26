import sharp from "sharp";
import { extractFeatures } from "../src/lib/vision/features";

const files = process.argv.slice(2);
const BIN_LABELS = ["0-30 kırmızı", "30-60 turuncu", "60-90 sarı", "90-120 sarı-yeşil", "120-150 yeşil", "150-180", "180-210", "210-240", "240-270", "270-300 mor", "300-330", "330-360 pembe"];

for (const f of files) {
  const meta = await sharp(f).metadata();
  const scale = Math.min(1, 192 / Math.max(meta.width!, meta.height!));
  const w = Math.round(meta.width! * scale), h = Math.round(meta.height! * scale);
  const buf = await sharp(f).resize(w, h).ensureAlpha().raw().toBuffer();
  const ft = extractFeatures({ width: w, height: h, data: buf });
  const top3 = ft.hueHist.map((v, i) => ({ i, v })).sort((a, b) => b.v - a.v).slice(0, 3);
  console.log(`\n=== ${f.split("/").pop()}`);
  console.log(`  tabak:${ft.plateFound} doluluk:${ft.plateFillRatio.toFixed(2)} kapsam:${ft.foodCoverage.toFixed(2)} benzerlik:${ft.foodLikeness.toFixed(2)}`);
  console.log(`  nötr:${ft.neutralRatio.toFixed(2)} sat:${ft.satMean.toFixed(2)} val:${ft.valMean.toFixed(2)} kenar:${ft.edgeDensity.toFixed(2)}`);
  console.log(`  hue: ${ft.hueHist.map((x) => x.toFixed(2)).join(" ")}`);
  console.log(`  top bins: ${top3.map((t) => `${BIN_LABELS[t.i]}:${t.v.toFixed(2)}`).join(", ")}`);
  console.log(`  kümeler: ${ft.clusters.map((c) => `w:${c.weight.toFixed(2)} hue:${Math.round(c.hueMean)}° sat:${c.satMean.toFixed(2)} val:${c.valMean.toFixed(2)} nötr:${c.neutral ? "evet" : "hayır"}`).join(" | ")}`);
}
