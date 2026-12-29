"use client";

import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ChevronDown, Pill } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { MICRO_KEYS, MICRO_UNIT, type MicroKey, type MicroSummary, type MicroValues } from "@/lib/micros";
import { useAppStore } from "@/stores/app-store";
import { cn } from "@/lib/utils";

interface Response {
  targets: MicroValues;
  day: MicroSummary;
  week: MicroSummary;
  ideas: Record<MicroKey, { name: string; nameEn: string; grams: number; amount: number }[]>;
}

const SHORT = 4;

/** Günün ve son 7 günün vitamin/mineral tahmini. `stamp` defter değişince yenilenmesini sağlar. */
export function VitaminsCard({ date, stamp }: { date: string; stamp: string }) {
  const { dict, locale } = useAppStore();
  const d = dict.vitamins;
  const [range, setRange] = useState<"day" | "week" | null>(null);
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState<MicroKey | null>(null);
  const q = useQuery({
    queryKey: ["summary", "micros", date, stamp],
    queryFn: () => api<Response>(`/api/micros?date=${date}`),
    placeholderData: keepPreviousData,
  });
  if (q.isError) return null;
  if (!q.data) return <Skeleton className="h-64 w-full rounded-xl" />;

  const { targets, day, week, ideas } = q.data;
  // Tek gün yanıltıcıdır; yeterli kayıt varsa ortalama ile açılır
  const active = range ?? (week.days >= 3 ? "week" : "day");
  const s = active === "week" ? week : day;
  const lang = locale === "en" ? "en" : "tr";
  const num = (v: number) => v.toLocaleString(lang, { maximumFractionDigits: v < 10 ? 1 : 0 });
  const amount = (k: MicroKey, v: number) => `${num(v)} ${MICRO_UNIT[k]}`;
  const pctOf = (k: MicroKey) => Math.round((s.values[k] / targets[k]) * 100);
  const pctText = (p: number) => (lang === "en" ? `${p}%` : `%${p}`);
  const keys = all ? MICRO_KEYS : [...MICRO_KEYS].sort((a, b) => pctOf(a) - pctOf(b)).slice(0, SHORT);

  return (
    <Card className="gap-0 p-4">
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10">
          <Pill className="h-4.5 w-4.5 text-primary" aria-hidden />
        </span>
        <h3 className="min-w-0 flex-1 text-sm font-semibold">{d.title}</h3>
        <div className="flex shrink-0 rounded-lg bg-muted p-0.5" role="group" aria-label={d.range}>
          {(["day", "week"] as const).map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={active === r}
              onClick={() => setRange(r)}
              className={cn("min-h-[40px] rounded-md px-3 text-xs font-medium", active === r ? "bg-card shadow-sm" : "text-muted-foreground")}
            >
              {d[r]}
            </button>
          ))}
        </div>
      </div>

      {s.coverage === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">{s.days ? d.noData : d.empty}</p>
      ) : (
        <>
          <p className={cn("mt-2 text-xs leading-relaxed", s.coverage < 60 ? "text-amber-700 dark:text-amber-400" : "text-muted-foreground")}>
            {d.coverage.replace("{p}", pctText(s.coverage))}
            {s.unknown.length > 0 && ` ${d.unknown.replace("{list}", s.unknown.join(", "))}`}
          </p>
          {!all && <p className="mt-3 text-xs font-medium">{d.lowest}</p>}
          <ul className="mt-1 divide-y">
            {keys.map((k) => {
              const pct = pctOf(k);
              const expanded = open === k;
              return (
                <li key={k}>
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => setOpen(expanded ? null : k)}
                    className="flex min-h-[52px] w-full items-center gap-3 py-2 text-left"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="font-medium">{d.names[k]}</span>
                        <span className="tabular-nums text-muted-foreground">
                          {num(s.values[k])} / {amount(k, targets[k])} · <span className="font-medium text-foreground">{pctText(pct)}</span>
                        </span>
                      </span>
                      <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                        <span
                          className={cn("block h-full rounded-full", pct >= 80 ? "bg-emerald-500" : pct >= 40 ? "bg-primary/70" : "bg-amber-400")}
                          style={{ width: `${Math.min(100, Math.max(2, pct))}%` }}
                        />
                      </span>
                    </span>
                    <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", expanded && "rotate-180")} aria-hidden />
                  </button>
                  {expanded && (
                    <div className="space-y-3 pb-3 text-xs">
                      {s.sources[k].length > 0 && (
                        <div>
                          <p className="font-medium">{d.from}</p>
                          <p className="mt-0.5 leading-relaxed text-muted-foreground">
                            {s.sources[k].map((x) => `${x.name} (${amount(k, x.amount / Math.max(1, s.days))})`).join(", ")}
                          </p>
                        </div>
                      )}
                      {pct < 100 && ideas[k].length > 0 && (
                        <div>
                          <p className="font-medium">{d.ideas}</p>
                          <ul className="mt-1 grid grid-cols-1 gap-1.5 min-[420px]:grid-cols-2">
                            {ideas[k].map((x) => (
                              <li key={x.name} className="flex items-baseline justify-between gap-2 rounded-lg bg-muted/60 px-2.5 py-2">
                                <span className="min-w-0">
                                  {lang === "en" ? x.nameEn : x.name}, {x.grams} g
                                </span>
                                <span className="shrink-0 tabular-nums text-muted-foreground">{pctText(Math.round((x.amount / targets[k]) * 100))}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {k === "vitD" && <p className="leading-relaxed text-muted-foreground">{d.noteD}</p>}
                      {k === "iron" && <p className="leading-relaxed text-muted-foreground">{d.noteIron}</p>}
                      {k === "b12" && <p className="leading-relaxed text-muted-foreground">{d.noteB12}</p>}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          <button type="button" onClick={() => setAll(!all)} className="mt-1 min-h-[44px] w-full text-xs font-medium text-primary">
            {all ? d.less : d.more.replace("{n}", String(MICRO_KEYS.length))}
          </button>
        </>
      )}
      <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{d.note}</p>
    </Card>
  );
}
