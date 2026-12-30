import { formatWeight } from "@/lib/units";

export interface WeekData {
  /** Haftanın kayıtlı günlerinin kalori toplamları (0 olan gün sayılmaz) */
  dayKcal: number[];
  target: number | null;
  /** Hafta içindeki tartılar, eskiden yeniye */
  weights: number[];
  unitSystem: string;
}

/** Haftalık özet bildiriminin metni; hiç kayıt yoksa null (gönderilmez). */
export function weekSummaryBody({ dayKcal, target, weights, unitSystem }: WeekData, locale: string): string | null {
  const days = dayKcal.filter((k) => k > 0);
  if (days.length === 0) return null;
  const en = locale === "en";
  const num = (v: number) => Math.round(v).toLocaleString(en ? "en-US" : "tr-TR");
  const dayCount = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;
  const avg = num(days.reduce((a, k) => a + k, 0) / days.length);

  const parts: string[] = [en ? `You logged ${dayCount(days.length)}.` : `${days.length} gün kayıt girdin.`];
  if (target) {
    // İlerleme ekranıyla aynı ölçü: hedefin %10 yakını "tuttu" sayılır
    const hit = days.filter((k) => Math.abs(k - target) <= target * 0.1).length;
    parts.push(
      en
        ? `Your daily average was ${avg} kcal, your target is ${num(target)} kcal.`
        : `Günlük ortalaman ${avg} kcal, hedefin ${num(target)} kcal.`
    );
    if (hit > 0) parts.push(en ? `You hit your target on ${dayCount(hit)}.` : `${hit} gün hedefini tutturdun.`);
  } else {
    parts.push(en ? `Your daily average was ${avg} kcal.` : `Günlük ortalaman ${avg} kcal.`);
  }

  if (weights.length >= 2) {
    const diff = Math.round((weights[weights.length - 1] - weights[0]) * 10) / 10;
    const text = formatWeight(Math.abs(diff), unitSystem);
    if (diff === 0) parts.push(en ? "Your weight stayed the same." : "Kilon aynı kaldı.");
    else if (en) parts.push(`Your weight went ${diff < 0 ? "down" : "up"} by ${text}.`);
    else parts.push(`Kilon ${text.replace(".", ",")} ${diff < 0 ? "azaldı" : "arttı"}.`);
  }
  return parts.join(" ");
}
