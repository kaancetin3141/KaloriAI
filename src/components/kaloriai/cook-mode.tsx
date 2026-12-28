"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, BellRing, Check, Timer, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useAppStore } from "@/stores/app-store";
import type { LibraryRecipeView } from "@/lib/recipe-library";
import { cn } from "@/lib/utils";

interface StepTimer {
  step: number;
  endsAt: number;
}

const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;

/**
 * Tam ekran pişirme: büyük yazı, adım başına zamanlayıcı, açık kalan ekran.
 * Zamanlayıcılar adım değişince de çalışır.
 */
export function CookMode({
  recipe,
  onClose,
  onFinish,
}: {
  recipe: LibraryRecipeView;
  onClose: () => void;
  onFinish: () => void;
}) {
  const { dict, locale } = useAppStore();
  const d = dict.recipeLibrary;
  const [step, setStep] = useState(0);
  const [timers, setTimers] = useState<StepTimer[]>([]);
  const [now, setNow] = useState(() => Date.now());
  const audio = useRef<AudioContext | null>(null);
  const rung = useRef(new Set<string>());

  // Ekran açık kalsın; sekmeye dönünce kilit yeniden alınır.
  useEffect(() => {
    type Sentinel = { release: () => Promise<void> };
    const nav = navigator as unknown as { wakeLock?: { request: (t: "screen") => Promise<Sentinel> } };
    let lock: Sentinel | null = null;
    let closed = false;
    const take = () => {
      if (document.visibilityState !== "visible") return;
      nav.wakeLock
        ?.request("screen")
        .then((l) => {
          if (closed) void l.release().catch(() => {});
          else lock = l;
        })
        .catch(() => {});
    };
    take();
    document.addEventListener("visibilitychange", take);
    return () => {
      closed = true;
      document.removeEventListener("visibilitychange", take);
      lock?.release().catch(() => {});
      void audio.current?.close().catch(() => {});
    };
  }, []);

  useEffect(() => {
    if (timers.length === 0) return;
    const ring = () => {
      const ctx = audio.current;
      try {
        navigator.vibrate?.([300, 150, 300]);
        if (!ctx) return;
        for (const [k, freq] of [880, 1100, 1320].entries()) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          const at = ctx.currentTime + k * 0.45;
          osc.frequency.value = freq;
          gain.gain.setValueAtTime(0.0001, at);
          gain.gain.exponentialRampToValueAtTime(0.4, at + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.35);
          osc.connect(gain).connect(ctx.destination);
          osc.start(at);
          osc.stop(at + 0.4);
        }
      } catch {
        /* ses kapalıysa görsel uyarı yeter */
      }
    };
    const iv = window.setInterval(() => {
      const t = Date.now();
      setNow(t);
      for (const x of timers) {
        const key = `${x.step}:${x.endsAt}`;
        if (t >= x.endsAt && !rung.current.has(key)) {
          rung.current.add(key);
          ring();
        }
      }
    }, 500);
    return () => window.clearInterval(iv);
  }, [timers]);

  const startTimer = (minutes: number) => {
    // iOS sesi yalnız dokunuş sırasında açılan bağlamla çalar.
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctx && !audio.current) audio.current = new Ctx();
      void audio.current?.resume();
    } catch {
      /* sessiz devam */
    }
    const t = Date.now();
    setNow(t);
    setTimers((prev) => [...prev.filter((x) => x.step !== step), { step, endsAt: t + minutes * 60_000 }]);
  };

  const cur = recipe.steps[step];
  const last = step === recipe.steps.length - 1;
  const running = timers.some((x) => x.step === step);

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="inset-0 flex h-dvh max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none border-0 p-0 sm:max-w-none"
        style={{ paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="flex items-center gap-3 px-4 py-3">
          <div className="min-w-0 flex-1">
            <DialogTitle className="truncate text-base">{recipe.name[locale]}</DialogTitle>
            <DialogDescription>
              {d.step.replace("{i}", String(step + 1)).replace("{n}", String(recipe.steps.length))}
            </DialogDescription>
          </div>
          <Button variant="ghost" size="icon" className="h-11 w-11 rounded-full" onClick={onClose} aria-label={d.close}>
            <X className="h-5 w-5" aria-hidden />
          </Button>
        </div>
        <div className="flex gap-1 px-4" aria-hidden>
          {recipe.steps.map((_, k) => (
            <span key={k} className={cn("h-1.5 flex-1 rounded-full", k <= step ? "bg-primary" : "bg-muted")} />
          ))}
        </div>

        <div className="kai-scroll flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-6 py-6">
          <div className="my-auto w-full max-w-xl">
            <p className="text-2xl font-semibold leading-snug sm:text-3xl" aria-live="polite">
              {cur.text[locale]}
            </p>
            {cur.minutes && !running && (
              <Button variant="secondary" className="mt-6 h-12 gap-2 px-5 text-base" onClick={() => startTimer(cur.minutes!)}>
                <Timer className="h-5 w-5" aria-hidden />
                {d.startTimer.replace("{n}", String(cur.minutes))}
              </Button>
            )}
            <details className="mt-8 rounded-xl border bg-card p-3 text-sm">
              <summary className="min-h-[28px] cursor-pointer font-medium">{d.ingredients}</summary>
              <ul className="mt-2 space-y-1 text-muted-foreground">
                {recipe.ingredients.map((it, k) => (
                  <li key={it.food}>
                    {recipe.ingredientNames[k][locale]}: {it.qty[locale]}
                  </li>
                ))}
                {recipe.extras && <li>{recipe.extras[locale]}</li>}
              </ul>
            </details>
          </div>
        </div>

        {timers.length > 0 && (
          <ul className="space-y-2 px-4 pb-2">
            {timers.map((x) => {
              const left = Math.max(0, Math.ceil((x.endsAt - now) / 1000));
              const over = left === 0;
              return (
                <li
                  key={x.step}
                  role={over ? "alert" : undefined}
                  className={cn(
                    "mx-auto flex w-full max-w-xl items-center gap-3 rounded-xl border px-3 py-1",
                    over ? "border-primary bg-primary/10" : "bg-card"
                  )}
                >
                  {over ? <BellRing className="h-5 w-5 text-primary" aria-hidden /> : <Timer className="h-5 w-5 text-muted-foreground" aria-hidden />}
                  <span className="flex-1 text-sm">{d.timerStep.replace("{i}", String(x.step + 1))}</span>
                  <span className="text-lg font-bold tabular-nums">{over ? d.timerDone : clock(left)}</span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-11 w-11"
                    aria-label={d.stopTimer}
                    onClick={() => setTimers((prev) => prev.filter((y) => y.step !== x.step))}
                  >
                    <X className="h-4 w-4" aria-hidden />
                  </Button>
                </li>
              );
            })}
          </ul>
        )}

        <div className="mx-auto flex w-full max-w-xl gap-3 px-4 pb-4 pt-2">
          <Button variant="outline" className="h-14 flex-1 text-base" disabled={step === 0} onClick={() => setStep((x) => x - 1)}>
            <ArrowLeft className="h-5 w-5" aria-hidden />
            {d.prev}
          </Button>
          {last ? (
            <Button className="h-14 flex-[2] text-base" onClick={onFinish}>
              <Check className="h-5 w-5" aria-hidden />
              {d.finish}
            </Button>
          ) : (
            <Button className="h-14 flex-[2] text-base" onClick={() => setStep((x) => x + 1)}>
              {d.next}
              <ArrowRight className="h-5 w-5" aria-hidden />
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
