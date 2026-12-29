"use client";

import { ThumbsDown, ThumbsUp } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { scoreFood, type FoodGrade as Grade, type ScoreInput } from "@/lib/food-score";
import { useAppStore } from "@/stores/app-store";
import { cn } from "@/lib/utils";

const TONE: Record<Grade, string> = {
  A: "bg-emerald-700 text-white",
  B: "bg-lime-700 text-white",
  C: "bg-amber-400 text-amber-950",
  D: "bg-orange-400 text-orange-950",
  E: "bg-red-700 text-white",
};

/** Küçük harf rozeti; değer yetersizse hiçbir şey göstermez. */
export function FoodGradeBadge({ food, className }: { food: ScoreInput; className?: string }) {
  const { dict } = useAppStore();
  const s = scoreFood(food);
  if (!s) return null;
  return (
    <span
      className={cn("inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[11px] font-bold", TONE[s.grade], className)}
      role="img"
      aria-label={`${dict.foodScore.title}: ${s.grade}`}
    >
      {s.grade}
    </span>
  );
}

/** Dokununca notun nedenlerini açan rozet. */
export function FoodGradeInfo({ food }: { food: ScoreInput }) {
  const { dict } = useAppStore();
  const s = scoreFood(food);
  if (!s) return null;
  const d = dict.foodScore;
  const list = (reasons: typeof s.good, title: string, Icon: typeof ThumbsUp, tone: string) =>
    reasons.length > 0 && (
      <div className="mt-2">
        <p className="text-xs font-medium text-muted-foreground">{title}</p>
        <ul className="mt-1 space-y-1">
          {reasons.map((r) => (
            <li key={r} className="flex items-center gap-1.5 text-sm">
              <Icon className={cn("h-3.5 w-3.5 shrink-0", tone)} aria-hidden />
              {d.reasons[r]}
            </li>
          ))}
        </ul>
      </div>
    );
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg px-1 text-xs font-medium text-muted-foreground"
        >
          <span className={cn("inline-flex h-6 w-6 items-center justify-center rounded-md text-xs font-bold", TONE[s.grade])}>{s.grade}</span>
          <span className="underline decoration-dotted underline-offset-4">{d.title}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64">
        <p className="text-sm font-semibold">
          {d.title}: {s.grade}
        </p>
        {list(s.good, d.good, ThumbsUp, "text-emerald-600")}
        {list(s.bad, d.bad, ThumbsDown, "text-amber-600")}
        {s.good.length + s.bad.length === 0 && <p className="mt-2 text-sm">{d.neutral}</p>}
        <p className="mt-3 text-xs text-muted-foreground">{d.note}</p>
      </PopoverContent>
    </Popover>
  );
}
