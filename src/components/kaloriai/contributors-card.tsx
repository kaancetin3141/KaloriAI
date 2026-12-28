"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ListOrdered } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { CONTRIBUTOR_NUTRIENTS, type Contributor, type ContributorNutrient } from "@/lib/contributors";
import { useAppStore } from "@/stores/app-store";
import { cn } from "@/lib/utils";

interface Response {
  days: number;
  nutrients: Record<ContributorNutrient, { total: number; top: Contributor[] }>;
}

/** Seçilen besin değerine en çok katkı yapan beş yiyecek. */
export function ContributorsCard({ days }: { days: number }) {
  const { dict, locale } = useAppStore();
  const d = dict.contributors;
  const [nutrient, setNutrient] = useState<ContributorNutrient>("kcal");
  const q = useQuery({
    queryKey: ["summary", "contributors", days],
    queryFn: () => api<Response>(`/api/progress/contributors?days=${days}`),
  });
  if (q.isError) return null;
  const unit = nutrient === "kcal" ? dict.common.kcal : nutrient === "sodium" ? "mg" : dict.common.g;
  const top = q.data?.nutrients[nutrient].top ?? [];

  return (
    <Card className="kai-card-hover">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <ListOrdered className="h-4 w-4 text-primary" aria-hidden />
          {d.title}
        </CardTitle>
        <CardDescription>{d.sub.replace("{n}", String(days))}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-wrap gap-1.5">
          {CONTRIBUTOR_NUTRIENTS.map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={n === nutrient}
              onClick={() => setNutrient(n)}
              className={cn(
                "min-h-[36px] rounded-full border px-3 text-xs font-medium transition-colors",
                n === nutrient ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent"
              )}
            >
              {d[n]}
            </button>
          ))}
        </div>
        {q.isLoading ? (
          <Skeleton className="mt-4 h-40 w-full rounded-xl" />
        ) : top.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">{d.empty}</p>
        ) : (
          <ol className="mt-4 space-y-3">
            {top.map((c) => (
              <li key={c.name}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate font-medium">
                    {c.name}
                    {c.times > 1 && (
                      <span className="ml-1.5 text-xs font-normal text-muted-foreground">{d.times.replace("{n}", String(c.times))}</span>
                    )}
                  </span>
                  <span className="shrink-0 tabular-nums text-muted-foreground">
                    {Math.round(c.amount)} {unit} · {locale === "en" ? `${c.pct}%` : `%${c.pct}`}
                  </span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                  <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(2, c.pct)}%` }} />
                </div>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
