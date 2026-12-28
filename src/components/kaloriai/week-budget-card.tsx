"use client";

import { Scale } from "lucide-react";
import { Card } from "@/components/ui/card";
import { useAppStore } from "@/stores/app-store";
import { calcAge } from "@/lib/calculations";
import { weekBudget } from "@/lib/week-budget";
import type { Profile, ProgressSummary } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Pazartesi–Pazar kalori dengesi: fazlayı ya da eksiği kalan günlere yumuşakça yayar. */
export function WeekBudgetCard({
  today,
  target,
  todayKcal,
  byDate,
  profile,
}: {
  today: string;
  target: number;
  todayKcal: number;
  byDate: ProgressSummary["byDate"];
  profile: Profile | null;
}) {
  const { dict, locale } = useAppStore();
  const d = dict.weekBudget;
  if (target <= 0) return null;

  const minor = profile?.birthDate ? calcAge(profile.birthDate) < 18 : false;
  const w = weekBudget({
    today,
    target,
    byDate: byDate.map((x) => (x.date === today ? { ...x, kcal: todayKcal } : x)),
    sex: profile?.sex,
    allowLower: !minor,
  });
  const fmt = (n: number) => Math.abs(n).toLocaleString(locale === "en" ? "en" : "tr");
  const near = Math.abs(w.balance) < target * 0.05;
  const text =
    w.loggedPastDays === 0
      ? d.noData
      : near
        ? d.even
        : (w.balance > 0 ? (w.suggested < target ? d.over : d.overKeep) : d.under)
            .replace("{n}", fmt(w.balance))
            .replace("{s}", fmt(w.suggested));
  const missing = w.days.some((x) => x.state === "past" && !x.logged);
  const top = Math.max(target * 1.25, ...w.days.map((x) => x.kcal));

  return (
    <Card className="kai-card-hover gap-0 p-4">
      <div className="flex items-center gap-2">
        <Scale className="h-4 w-4 text-primary" aria-hidden />
        <p className="text-sm font-semibold">{d.title}</p>
      </div>
      <div className="relative mt-3 flex h-16 items-end gap-2" aria-hidden>
        <span className="absolute inset-x-0 border-t border-dashed border-muted-foreground/40" style={{ bottom: `${(target / top) * 100}%` }} />
        {w.days.map((x) => (
          <span key={x.date} className="flex h-full flex-1 items-end rounded-md bg-muted/50">
            <span
              className={cn(
                "w-full rounded-md transition-[height] duration-500",
                x.kcal > target * 1.1 ? "bg-amber-400" : "bg-primary",
                x.state === "today" && "opacity-60"
              )}
              style={{ height: `${(x.kcal / top) * 100}%` }}
            />
          </span>
        ))}
      </div>
      <div className="mt-1 flex gap-2 text-center text-[10px] text-muted-foreground" aria-hidden>
        {w.days.map((x, k) => (
          <span key={x.date} className={cn("flex-1", x.state === "today" && "font-bold text-foreground")}>
            {d.days[k]}
          </span>
        ))}
      </div>
      <p className="mt-2 text-sm">{text}</p>
      {missing && w.loggedPastDays > 0 && <p className="mt-1 text-[11px] text-muted-foreground">{d.missing}</p>}
    </Card>
  );
}
