"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, BookmarkPlus, Check, ChefHat, Clock, Loader2, Minus, Plus, Search, ShoppingBasket, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import type { LibraryRecipeView, RecipeMeal } from "@/lib/recipe-library";
import { mealLabel, useAppStore, type MealKey } from "@/stores/app-store";
import { cn } from "@/lib/utils";
import { CookMode } from "./cook-mode";
import { PHOTO_LICENSE_URL, RECIPE_PHOTOS } from "@/lib/recipe-photos";
import { ShoppingListDialog } from "./shopping-list-dialog";

const MEALS: RecipeMeal[] = ["breakfast", "soup", "main", "salad", "snack"];
const DIARY_MEALS: MealKey[] = ["breakfast", "lunch", "dinner", "snacks"];

function mealNow(): MealKey {
  const h = new Date().getHours();
  return h < 11 ? "breakfast" : h < 17 ? "lunch" : h < 22 ? "dinner" : "snacks";
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "min-h-[40px] shrink-0 whitespace-nowrap rounded-full border px-3.5 text-xs font-medium transition-colors",
        on ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent"
      )}
    >
      {children}
    </button>
  );
}

/** Hazır tarif kitaplığı: liste, ayrıntı, pişirme ekranı ve deftere ekleme. */
export function RecipeLibraryDialog({
  open,
  onClose,
  date,
  remainingKcal,
}: {
  open: boolean;
  onClose: () => void;
  date: string;
  remainingKcal: number;
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex h-[92dvh] flex-col gap-0 overflow-hidden p-0 sm:h-[85vh] sm:max-w-2xl">
        <LibraryBody date={date} remainingKcal={remainingKcal} />
      </DialogContent>
    </Dialog>
  );
}

function LibraryBody({ date, remainingKcal }: { date: string; remainingKcal: number }) {
  const { dict, locale } = useAppStore();
  const d = dict.recipeLibrary;
  const [meal, setMeal] = useState<RecipeMeal | "all">("all");
  const [fits, setFits] = useState(false);
  const [quick, setQuick] = useState(false);
  const [protein, setProtein] = useState(false);
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  const lib = useQuery({
    queryKey: ["recipes", "library"],
    queryFn: () => api<{ recipes: LibraryRecipeView[]; hidden: number }>("/api/recipes/library"),
    staleTime: 5 * 60_000,
  });

  const shown = useMemo(() => {
    const term = q.trim().toLocaleLowerCase(locale);
    return (lib.data?.recipes ?? []).filter(
      (r) =>
        (meal === "all" || r.meal === meal) &&
        (!fits || r.perServing.kcal <= remainingKcal) &&
        (!quick || r.minutes <= 20) &&
        (!protein || r.perServing.protein >= 25) &&
        (!term || [r.name[locale], ...r.ingredientNames.map((n) => n[locale])].some((n) => n.toLocaleLowerCase(locale).includes(term)))
    );
  }, [lib.data, meal, fits, quick, protein, q, locale, remainingKcal]);

  const recipe = lib.data?.recipes.find((r) => r.id === openId);
  if (recipe) return <RecipeDetail key={recipe.id} recipe={recipe} date={date} onBack={() => setOpenId(null)} />;

  return (
    <>
      <DialogHeader className="px-4 pb-2 pt-4 text-left">
        <DialogTitle className="pr-10">{d.title}</DialogTitle>
        <DialogDescription>{lib.data ? d.sub.replace("{n}", String(lib.data.recipes.length)) : dict.common.loading}</DialogDescription>
      </DialogHeader>
      <div className="space-y-2 px-4 pb-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={d.search} aria-label={d.search} className="h-11 pl-9" />
        </div>
        <div className="kai-scroll -mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1">
          <Chip on={meal === "all"} onClick={() => setMeal("all")}>{d.all}</Chip>
          {MEALS.map((m) => (
            <Chip key={m} on={meal === m} onClick={() => setMeal(m)}>{d.meals[m]}</Chip>
          ))}
        </div>
        <div className="kai-scroll -mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1">
          {remainingKcal > 0 && <Chip on={fits} onClick={() => setFits(!fits)}>{d.fits}</Chip>}
          <Chip on={quick} onClick={() => setQuick(!quick)}>{d.quick}</Chip>
          <Chip on={protein} onClick={() => setProtein(!protein)}>{d.highProtein}</Chip>
        </div>
      </div>
      <div className="kai-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        {lib.isLoading ? (
          <div className="grid gap-2 sm:grid-cols-2" aria-busy="true">
            {[0, 1, 2, 3].map((k) => <Skeleton key={k} className="h-24 rounded-xl" />)}
          </div>
        ) : lib.isError ? (
          <div className="flex flex-col items-center gap-3 py-10 text-center text-sm">
            <p>{dict.common.error}</p>
            <Button variant="outline" onClick={() => void lib.refetch()}>{dict.common.retry}</Button>
          </div>
        ) : shown.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">{d.empty}</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {shown.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => setOpenId(r.id)}
                  className="kai-pressable flex h-full w-full items-center gap-3 rounded-xl border bg-card p-2 text-left hover:border-primary/40"
                >
                  <img src={`/recipes/${r.id}-s.webp`} alt="" width={240} height={180} loading="lazy" decoding="async" className="h-20 w-24 shrink-0 rounded-lg bg-muted object-cover" />
                  <span className="min-w-0">
                    <span className="line-clamp-2 text-sm font-semibold leading-snug">{r.name[locale]}</span>
                    <span className="mt-1 block text-xs tabular-nums text-muted-foreground">
                      {r.perServing.kcal} {dict.common.kcal} · {Math.round(r.perServing.protein)} {dict.common.g} {dict.onboarding.protein.toLocaleLowerCase(locale)}
                    </span>
                    <span className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="h-3 w-3" aria-hidden />
                      {r.minutes} {d.minutes}
                      {r.diet !== "any" && <span>· {d[r.diet]}</span>}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {!!lib.data?.hidden && (
          <p className="mt-3 text-center text-xs text-muted-foreground">{d.hidden.replace("{n}", String(lib.data.hidden))}</p>
        )}
      </div>
    </>
  );
}

function RecipeDetail({ recipe: r, date, onBack }: { recipe: LibraryRecipeView; date: string; onBack: () => void }) {
  const { dict, locale, mealNames } = useAppStore();
  const d = dict.recipeLibrary;
  const { toast } = useToast();
  const qc = useQueryClient();
  const [cooking, setCooking] = useState(false);
  const [shopping, setShopping] = useState(false);
  const [logging, setLogging] = useState(false);
  const [portions, setPortions] = useState(1);
  const [meal, setMeal] = useState<MealKey>(mealNow);
  const n = r.perServing;
  const photo = RECIPE_PHOTOS[r.id];
  const name = r.name[locale];
  const num = (x: number) => x.toLocaleString(locale === "en" ? "en" : "tr");
  const by = (x: number) => Math.round(x * portions * 10) / 10;

  const log = useMutation({
    mutationFn: () =>
      api("/api/diary", {
        body: {
          date,
          mealType: meal,
          items: [
            {
              name,
              grams: by(n.grams),
              kcal: by(n.kcal),
              protein: by(n.protein),
              carbs: by(n.carbs),
              fat: by(n.fat),
              fiber: by(n.fiber),
              sugar: by(n.sugar),
              sodium: by(n.sodium),
              satFat: by(n.satFat),
              source: "recipe",
            },
          ],
        },
      }),
    onSuccess: () => {
      toast({ description: d.logged.replace("{name}", name) });
      void qc.invalidateQueries({ queryKey: ["diary"] });
      void qc.invalidateQueries({ queryKey: ["summary"] });
      void qc.invalidateQueries({ queryKey: ["gaps"] });
      setLogging(false);
    },
    onError: () => toast({ description: dict.common.error, variant: "destructive" }),
  });

  const save = useMutation({
    mutationFn: () => api("/api/recipes/library", { body: { id: r.id, locale } }),
    onSuccess: () => {
      toast({ description: d.saved });
      void qc.invalidateQueries({ queryKey: ["recipes"] });
    },
    onError: () => toast({ description: dict.common.error, variant: "destructive" }),
  });

  return (
    <>
      <DialogHeader className="flex-row items-center gap-1 space-y-0 px-2 pb-2 pt-2 text-left">
        <Button variant="ghost" size="icon" className="h-11 w-11 shrink-0" onClick={onBack} aria-label={dict.common.back}>
          <ArrowLeft className="h-5 w-5" aria-hidden />
        </Button>
        <DialogTitle className="min-w-0 flex-1 pr-12 text-base leading-snug">{name}</DialogTitle>
        <DialogDescription className="sr-only">{d.title}</DialogDescription>
      </DialogHeader>

      <div className="kai-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        <figure>
          <img src={`/recipes/${r.id}.webp`} alt="" width={800} height={600} className="aspect-[4/3] w-full rounded-2xl bg-muted object-cover sm:aspect-[16/9]" />
          <figcaption className="mt-1.5 text-[11px] leading-snug text-muted-foreground">
            {d.photoNote}{" "}
            <a href={photo.source} target="_blank" rel="noopener noreferrer" title={photo.title} className="underline underline-offset-2">{d.photoBy.replace("{author}", photo.author)}</a>
            {", "}
            <a href={PHOTO_LICENSE_URL} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">CC BY 2.0</a>
            {d.photoCropped}
          </figcaption>
        </figure>
        <div className="mt-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm">
            <p className="flex items-center gap-1.5"><Clock className="h-4 w-4 text-muted-foreground" aria-hidden />{r.minutes} {d.minutes}</p>
            <p className="flex items-center gap-1.5"><Users className="h-4 w-4 text-muted-foreground" aria-hidden />{r.servings} {d.servings}</p>
            {r.diet !== "any" && <Badge variant="secondary">{d[r.diet]}</Badge>}
          </div>
        </div>

        <div className="mt-3 rounded-xl border bg-card p-3">
          <p className="text-xs text-muted-foreground">{d.perServing}</p>
          <div className="mt-1 grid grid-cols-4 gap-2 text-center tabular-nums">
            {[
              [num(n.kcal), dict.common.kcal],
              [`${num(n.protein)} g`, dict.onboarding.protein],
              [`${num(n.carbs)} g`, dict.onboarding.carbs],
              [`${num(n.fat)} g`, dict.onboarding.fat],
            ].map(([v, l]) => (
              <div key={l} className="min-w-0">
                <p className="text-sm font-bold">{v}</p>
                <p className="truncate text-[11px] text-muted-foreground">{l}</p>
              </div>
            ))}
          </div>
        </div>

        <h3 className="mt-5 text-sm font-semibold">{d.ingredients}</h3>
        <ul className="mt-2 divide-y rounded-xl border bg-card px-3 text-sm">
          {r.ingredients.map((it, k) => (
            <li key={it.food} className="flex justify-between gap-3 py-2">
              <span>{r.ingredientNames[k][locale]}</span>
              <span className="text-right text-muted-foreground">{it.qty[locale]}</span>
            </li>
          ))}
          {r.extras && (
            <li className="py-2 text-muted-foreground">
              {d.extras}: {r.extras[locale]}
            </li>
          )}
        </ul>
        {r.allergens.length > 0 && (
          <p className="mt-2 text-xs text-muted-foreground">
            <span className="font-medium text-foreground">
              {d.allergens}: {r.allergens.map((a) => d.allergenNames[a]).join(", ")}.
            </span>{" "}
            {d.allergenNote}
          </p>
        )}

        <h3 className="mt-5 text-sm font-semibold">{d.steps}</h3>
        <ol className="mt-2 space-y-3 text-sm">
          {r.steps.map((st, k) => (
            <li key={k} className="flex gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">{k + 1}</span>
              <span>
                {st.text[locale]}
                {st.minutes && <span className="ml-1 whitespace-nowrap text-muted-foreground">({st.minutes} {d.minutes})</span>}
              </span>
            </li>
          ))}
        </ol>

        <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Button variant="outline" className="h-11" onClick={() => setShopping(true)}>
            <ShoppingBasket className="h-4 w-4" aria-hidden />
            {d.shopping}
          </Button>
          <Button variant="outline" className="h-11" disabled={save.isPending || save.isSuccess} onClick={() => save.mutate()}>
            {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : save.isSuccess ? <Check className="h-4 w-4" aria-hidden /> : <BookmarkPlus className="h-4 w-4" aria-hidden />}
            {save.isSuccess ? d.saved : d.save}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 border-t bg-background p-3">
        <Button variant="outline" className="h-12" onClick={() => setLogging(true)}>
          <Plus className="h-4 w-4" aria-hidden />
          {d.log}
        </Button>
        <Button className="h-12" onClick={() => setCooking(true)}>
          <ChefHat className="h-4 w-4" aria-hidden />
          {d.cook}
        </Button>
      </div>

      {cooking && (
        <CookMode
          recipe={r}
          onClose={() => setCooking(false)}
          onFinish={() => {
            setCooking(false);
            setLogging(true);
          }}
        />
      )}

      <ShoppingListDialog
        open={shopping}
        onClose={() => setShopping(false)}
        subtitle={d.shoppingSub.replace("{name}", name)}
        plans={{
          recipe: {
            meals: [{ items: r.ingredients.map((it, k) => ({ name: r.ingredientNames[k][locale], grams: it.grams })) }],
          },
        }}
      />

      <Dialog open={logging} onOpenChange={setLogging}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{d.portions}</DialogTitle>
            <DialogDescription>{name}</DialogDescription>
          </DialogHeader>
          <div className="flex items-center justify-center gap-5">
            <Button variant="outline" size="icon" className="h-12 w-12 rounded-full" disabled={portions <= 0.5} onClick={() => setPortions((p) => p - 0.5)} aria-label={d.fewer}>
              <Minus className="h-5 w-5" aria-hidden />
            </Button>
            <div className="w-28 text-center" aria-live="polite">
              <p className="text-3xl font-bold tabular-nums">{num(portions)}</p>
              <p className="text-sm tabular-nums text-muted-foreground">{num(Math.round(n.kcal * portions))} {dict.common.kcal}</p>
            </div>
            <Button variant="outline" size="icon" className="h-12 w-12 rounded-full" disabled={portions >= 6} onClick={() => setPortions((p) => p + 0.5)} aria-label={d.more}>
              <Plus className="h-5 w-5" aria-hidden />
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-1.5" role="group" aria-label={d.meal}>
            {DIARY_MEALS.map((m) => (
              <Chip key={m} on={meal === m} onClick={() => setMeal(m)}>{mealLabel(dict, mealNames, m)}</Chip>
            ))}
          </div>
          <Button className="h-12" disabled={log.isPending} onClick={() => log.mutate()}>
            {log.isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Plus className="h-4 w-4" aria-hidden />}
            {d.log}
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
