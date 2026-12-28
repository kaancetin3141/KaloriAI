/**
 * Haftalık kalori bütçesi (Pazartesi–Pazar): bir günün fazlası ya da eksiği
 * kalan günlere yumuşakça yayılır. Öneri günlük hedefin ±%10'unu ve cinsiyete
 * göre güvenli alt sınırı aşmaz; kaçan günü "telafi" için aç kalmayı önermez.
 */
import { CALORIE_FLOOR } from "./calculations";
import { addDaysIso } from "./tz";

export interface WeekDay {
  date: string;
  /** 0 = kayıt yok */
  kcal: number;
  addedBurned?: number;
}

export interface WeekBudget {
  days: { date: string; kcal: number; state: "past" | "today" | "future"; logged: boolean }[];
  weekTarget: number;
  /** Kayıtlı geçmiş günlerin hedeften toplam sapması (+ fazla, − eksik) */
  balance: number;
  loggedPastDays: number;
  /** Bugün dahil kalan günler için günlük öneri */
  suggested: number;
}

const DEVIATION = 0.1;

/** Haftanın Pazartesi günü (YYYY-MM-DD). */
export function weekStart(date: string): string {
  const dow = new Date(`${date}T00:00:00Z`).getUTCDay(); // 0 = Pazar
  return addDaysIso(date, -((dow + 6) % 7));
}

export function weekBudget(input: {
  today: string;
  target: number;
  byDate: WeekDay[];
  sex?: string | null;
  /** false → hedefin altına inmeyi hiç önerme (ör. 18 yaş altı) */
  allowLower?: boolean;
}): WeekBudget {
  const { today, target, byDate, sex, allowLower = true } = input;
  const start = weekStart(today);
  const byKey = new Map(byDate.map((d) => [d.date, d]));
  let balance = 0;
  let loggedPastDays = 0;
  let remaining = 0;

  const days = Array.from({ length: 7 }, (_, i) => {
    const date = addDaysIso(start, i);
    const row = byKey.get(date);
    const kcal = row?.kcal ?? 0;
    const state = date < today ? ("past" as const) : date === today ? ("today" as const) : ("future" as const);
    if (state === "past") {
      // Kaydı olmayan gün "hiç yememiş" değildir: hedefteymiş gibi sayılır.
      if (kcal > 0) {
        balance += kcal - (row?.addedBurned ?? 0) - target;
        loggedPastDays++;
      }
    } else remaining++;
    return { date, kcal, state, logged: kcal > 0 };
  });

  const floor = Math.min(target, CALORIE_FLOOR[sex === "female" ? "female" : "male"]);
  const min = allowLower ? Math.max(floor, target * (1 - DEVIATION)) : target;
  const max = target * (1 + DEVIATION);
  const raw = target - balance / remaining;
  const suggested = Math.round(Math.min(max, Math.max(min, raw)) / 10) * 10;

  return { days, weekTarget: target * 7, balance: Math.round(balance), loggedPastDays, suggested };
}
