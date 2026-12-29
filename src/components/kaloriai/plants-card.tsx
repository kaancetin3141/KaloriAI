"use client";

import { Salad } from "lucide-react";
import { Card } from "@/components/ui/card";
import { useAppStore } from "@/stores/app-store";
import { PLANT_PORTION_G, PLANT_TARGET_G } from "@/lib/plant-goal";
import { cn } from "@/lib/utils";

/** Günün meyve-sebze porsiyonları (5 porsiyon ≈ 400 g). */
export function PlantsCard({ grams }: { grams: number }) {
  const { dict, locale } = useAppStore();
  const d = dict.plants;
  const target = PLANT_TARGET_G / PLANT_PORTION_G;
  const portions = Math.round((grams / PLANT_PORTION_G) * 2) / 2;
  const done = grams >= PLANT_TARGET_G;
  const value = d.value
    .replace("{n}", portions.toLocaleString(locale === "en" ? "en" : "tr"))
    .replace("{t}", String(target));
  return (
    <Card className="gap-0 p-4">
      <div className="flex items-center gap-3">
        <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full", done ? "bg-emerald-500/15" : "bg-primary/10")}>
          <Salad className={cn("h-4.5 w-4.5", done ? "text-emerald-600 dark:text-emerald-400" : "text-primary")} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2 text-xs">
            <span className="font-medium">{d.title}</span>
            <span className="tabular-nums text-muted-foreground">{value}</span>
          </div>
          <div
            className="mt-2 flex gap-1.5"
            role="progressbar"
            aria-label={d.title}
            aria-valuemin={0}
            aria-valuemax={target}
            aria-valuenow={Math.min(target, portions)}
          >
            {Array.from({ length: target }, (_, k) => {
              const fill = Math.min(1, Math.max(0, grams / PLANT_PORTION_G - k));
              return (
                <span key={k} className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                  <span className="block h-full rounded-full bg-emerald-500 transition-[width] duration-500" style={{ width: `${fill * 100}%` }} />
                </span>
              );
            })}
          </div>
        </div>
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground">{done ? d.done : d.hint}</p>
    </Card>
  );
}
